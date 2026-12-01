const vscode = require('vscode');
const { createHash } = require('node:crypto');
const path = require('node:path');
const { Compiler } = require('./compiler.cjs');
const { Jobs } = require('./jobs.cjs');
const { inputFor, readSource, readImage, uriKey, MAX_SOURCE } = require('./files.cjs');
const { prepareD2, preparePlantUml, virtualName } = require('./compile-input.cjs');
const { installMarkup } = require('./markup.cjs');
const { shortcodeSyntax } = require('./shortcodes.cjs');
const settings = require('../package.json').contributes.configuration.properties;

function limit(config, name) {
  const { minimum, maximum, default: fallback } = settings[`markdownChartPreview.${name}`];
  const value = config.get(name);
  return Number.isInteger(value) && value >= minimum && value <= maximum ? value : fallback;
}

function activate(context) {
  const config = () => vscode.workspace.getConfiguration('markdownChartPreview');
  const configuredShortcodes = () => shortcodeSyntax(config().get('shortcodes') ?? {});
  const configuredTheme = () => {
    const value = config().get('theme');
    return value === 'light' || value === 'dark' ? value : 'vscode';
  };
  const configuredConcurrency = () => {
    const current = config();
    return {
      maxActive: limit(current, 'maxConcurrentHostJobs'),
      maxPending: limit(current, 'maxQueuedHostJobs'),
      renders: limit(current, 'maxConcurrentPreviewRenders'),
      webgl: limit(current, 'maxLiveWebGLCharts'),
    };
  };
  const colorThemeIsDark = ({ kind }) => kind === vscode.ColorThemeKind.Dark || kind === vscode.ColorThemeKind.HighContrast;
  let shortcodes = configuredShortcodes();
  let theme = configuredTheme();
  let concurrency = configuredConcurrency();
  let editorDark = colorThemeIsDark(vscode.window.activeColorTheme);
  const output = vscode.window.createOutputChannel('Markdown Chart Preview', { log: true });
  const compiler = new Compiler();
  const dependencies = new Map();
  const subscriptions = new Map();
  const providers = new WeakMap();
  const previewsByDocument = new Map();
  // VS Code 1.148 exposes dynamic webview tab types with the workbench prefix.
  const previewViewTypes = new Set(['markdown.preview', 'mainThreadWebview-markdown.preview', 'vscode.markdown.preview.editor']);
  const hash = (source) => createHash('sha256').update(source).digest('hex');
  function subscribe(uri, onChange) {
    const key = uriKey(uri);
    let dependency = dependencies.get(key);
    if (!dependency) {
      const parent = uri.with({ path: path.posix.dirname(uri.path) });
      const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(parent, '*'));
      const callbacks = new Set();
      const notify = (change) => {
        if (uriKey(change) === key) for (const callback of callbacks) callback();
      };
      const disposables = [watcher.onDidCreate(notify), watcher.onDidChange(notify), watcher.onDidDelete(notify), watcher];
      dependency = { callbacks, notify, dispose: () => disposables.forEach((item) => item.dispose()) };
      dependencies.set(key, dependency);
    }
    dependency.callbacks.add(onChange);
    return () => {
      dependency.callbacks.delete(onChange);
      if (!dependency.callbacks.size) {
        dependency.dispose();
        dependencies.delete(key);
      }
    };
  }

  function replaceDependencies(record, used) {
    for (const [key, unregister] of record.uris) if (!used.has(key)) {
      unregister();
      record.uris.delete(key);
    }
    for (const [key, uri] of used) if (!record.uris.has(key)) record.uris.set(key, subscribe(uri, record.invalidate));
  }

  const jobs = new Jobs({
    maxActive: concurrency.maxActive,
    maxPending: concurrency.maxPending,
    run: async (input, signal, previous) => {
      const subscription = subscriptions.get(input.key);
      const used = new Map();
      if (input.uri) used.set(uriKey(input.uri), input.uri);
      try {
        const result = input.uri ? await readSource(vscode, input, signal) : { source: input.source };
        signal.throwIfAborted();
        if (result.binary) return previous?.binary ? previous : result;
        const { source } = result;
        if (input.mode === 'text') {
          const sourceHash = hash(source);
          return previous?.sourceHash === sourceHash ? previous : { ...result, sourceHash };
        }
        const localBase = input.uri ?? input.inlineUri;
        const entry = { name: virtualName(input.root, localBase), uri: localBase };
        const resolver = {
          resolve(file, ref) {
            signal.throwIfAborted();
            if (!file.uri) throw Error('Diagram dependencies require a saved local Markdown file.');
            const target = inputFor(vscode, file.uri, ref, input.root);
            used.set(uriKey(target.uri), target.uri);
            if (subscription && subscriptions.get(input.key) === subscription) replaceDependencies(subscription, used);
            return { ...target, name: virtualName(input.root, target.uri) };
          },
          async text(target) {
            const file = await readSource(vscode, target, signal);
            if (file.binary) throw Error(`Expected a UTF-8 dependency (${target.name}).`);
            return file.source;
          },
          image: (target) => readImage(vscode, target, signal),
        };
        const request = input.mode === 'd2'
          ? { ...await prepareD2(entry, source, resolver), dark: input.dark }
          : await preparePlantUml(entry, source, resolver, input.dark ? 'modern-dark' : 'modern-light');
        const sourceHash = hash(JSON.stringify(request));
        if (previous?.sourceHash === sourceHash) return previous;
        output.info(input.mode === 'd2' ? 'D2 compile' : 'PlantUML compile');
        return { ...await compiler.run(request, signal), sourceHash };
      } finally {
        if (!signal.aborted && subscription && subscriptions.get(input.key) === subscription) replaceDependencies(subscription, used);
      }
    },
    refresh: () => vscode.commands.executeCommand('markdown.preview.refresh'),
    log: (message) => output.info(message),
    watch({ uri, key }, invalidate) {
      const subscription = { invalidate, uris: new Map() };
      subscriptions.set(key, subscription);
      if (uri) replaceDependencies(subscription, new Map([[uriKey(uri), uri]]));
      return () => { subscriptions.delete(key); replaceDependencies(subscription, new Map()); };
    },
  });

  function hasMarkdownPreview() {
    return vscode.window.tabGroups.all.some((group) => group.tabs.some((tab) => previewViewTypes.has(tab.input?.viewType)));
  }

  function sweepPreviews() {
    for (const [document, refs] of previewsByDocument) {
      for (const ref of refs) {
        const provider = ref.deref();
        // 1.148 passes its MarkdownPreview instance as the provider. A later
        // host can omit this getter and still use the tab and weak-ref fallbacks.
        if (!provider || provider.isDisposed === true) refs.delete(ref);
      }
      if (!refs.size) {
        previewsByDocument.delete(document);
        jobs.forget(document);
      }
    }
  }
  const sweep = setInterval(sweepPreviews, 30_000);
  sweep.unref();
  let tabSweep;

  context.subscriptions.push(
    output,
    { dispose: () => { clearInterval(sweep); clearTimeout(tabSweep); jobs.dispose(); void compiler.dispose(); } },
    vscode.commands.registerCommand('markdownChartPreview.retry', () => jobs.retry()),
    vscode.workspace.onDidChangeTextDocument(({ document, contentChanges }) => {
      if (!contentChanges.length) return;
      const key = uriKey(document.uri);
      jobs.suspend(key);
      dependencies.get(key)?.notify(document.uri);
    }),
    vscode.workspace.onDidCloseTextDocument((document) => {
      const key = uriKey(document.uri);
      jobs.forget(key);
      dependencies.get(key)?.notify(document.uri);
    }),
    vscode.window.tabGroups.onDidChangeTabs(({ closed }) => {
      if (!closed.some((tab) => previewViewTypes.has(tab.input?.viewType))) return;
      if (!hasMarkdownPreview()) {
        previewsByDocument.clear();
        jobs.clear();
      } else {
        clearTimeout(tabSweep);
        tabSweep = setTimeout(sweepPreviews, 150);
        tabSweep.unref();
      }
    }),
    vscode.workspace.onDidGrantWorkspaceTrust(() => vscode.commands.executeCommand('markdown.preview.refresh')),
    vscode.workspace.onDidChangeConfiguration((event) => {
      const updateShortcodes = event.affectsConfiguration('markdownChartPreview.shortcodes');
      const nextTheme = configuredTheme();
      const nextConcurrency = configuredConcurrency();
      const refresh = updateShortcodes || theme !== nextTheme ||
        concurrency.renders !== nextConcurrency.renders || concurrency.webgl !== nextConcurrency.webgl;
      if (concurrency.maxActive !== nextConcurrency.maxActive || concurrency.maxPending !== nextConcurrency.maxPending) {
        jobs.setLimits(nextConcurrency);
      }
      concurrency = nextConcurrency;
      if (updateShortcodes) shortcodes = configuredShortcodes();
      theme = nextTheme;
      if (refresh) return vscode.commands.executeCommand('markdown.preview.refresh');
    }),
    vscode.window.onDidChangeActiveColorTheme((active) => {
      const dark = colorThemeIsDark(active);
      if (dark === editorDark) return;
      editorDark = dark;
      if (theme === 'vscode') return vscode.commands.executeCommand('markdown.preview.refresh');
    }),
  );

  const mdInstances = new WeakSet();
  const host = {
    shortcodes: () => shortcodes,
    theme: () => theme,
    previewLimits: () => concurrency,
    begin(env) {
      if (!env?.currentDocument || !env.resourceProvider || env.resourceProvider.isDisposed === true) return;
      const uri = env.currentDocument;
      const key = uriKey(uri);
      const provider = env.resourceProvider;
      if (!providers.has(provider)) providers.set(provider, new WeakRef(provider));
      if (!previewsByDocument.has(key)) previewsByDocument.set(key, new Set());
      previewsByDocument.get(key).add(providers.get(provider));
      const doc = vscode.workspace.textDocuments.find((item) => uriKey(item.uri) === key);
      return Object.assign(jobs.begin(key, doc?.version), { uri });
    },
    end: (batch) => jobs.end(batch),
    mermaidAvailable: () => Boolean(vscode.extensions.getExtension('vscode.mermaid-markdown-features')),
    resolve(batch, { ref, source, type }) {
      if (!batch) return { error: 'Open the built-in Markdown preview to render this block.' };
      if (!vscode.workspace.isTrusted) return { error: 'This source is unavailable in Restricted Mode.' };
      try {
        const compiled = type.id === 'd2' || type.id === 'plantuml';
        const mode = compiled ? type.id : 'text';
        const dark = compiled && (theme === 'dark' || (theme === 'vscode' && editorDark));
        if (ref) {
          const input = inputFor(vscode, batch.uri, ref);
          return jobs.request(batch, { ...input, key: JSON.stringify([mode, input.key, dark]), mode, dark });
        }
        if (Buffer.byteLength(source) > MAX_SOURCE) return { error: 'Source exceeds 1 MiB.' };
        const sourceHash = hash(source);
        const inline = batch.uri.scheme === 'file' ? inputFor(vscode, batch.uri, `_mcp_inline.${mode === 'd2' ? 'd2' : 'puml'}`) : {};
        return jobs.request(batch, { key: JSON.stringify([mode, batch.document, sourceHash, dark]), mode, dark, source, inlineUri: inline.uri, root: inline.root });
      }
      catch (error) { return { error: error.message }; }
    },
  };
  return {
    diagnostics() {
      return { ...jobs.diagnostics(), fileWatchers: dependencies.size, worker: compiler.worker ? 1 : 0 };
    },
    extendMarkdownIt(md) {
      if (!mdInstances.has(md)) {
        mdInstances.add(md);
        installMarkup(md, host);
      }
      return md;
    },
  };
}

module.exports = { activate };
