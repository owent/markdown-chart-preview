const fs = require('node:fs/promises');
const { join } = require('node:path');
const { monitorEventLoopDelay } = require('node:perf_hooks');
const vscode = require('vscode');

function activate(context) {
  const root = process.env.MARKDOWN_CHART_TEST_DRIVER;
  if (!root) return;
  const delay = monitorEventLoopDelay({ resolution: 10 });
  delay.enable();
  const handlers = {
    async open(file, column = 1) {
      await vscode.window.showTextDocument(vscode.Uri.file(file), { viewColumn: column, preview: false });
    },
    async openStatic(file, column) {
      await vscode.commands.executeCommand('vscode.openWith', vscode.Uri.file(file), 'vscode.markdown.preview.editor', { viewColumn: column, preview: false });
    },
    async rapidEdit(file, line, prefix, count) {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
      for (let index = 1; index <= count; index++) {
        const edit = new vscode.WorkspaceEdit();
        edit.replace(doc.uri, doc.lineAt(line).range, `${prefix} ${index}`);
        if (!await vscode.workspace.applyEdit(edit)) throw Error(`Failed to apply edit ${index}`);
      }
    },
    configureShortcodes: (value) => vscode.workspace.getConfiguration('markdownChartPreview').update('shortcodes', value ?? undefined, vscode.ConfigurationTarget.Global),
    configureTheme: (value) => vscode.workspace.getConfiguration('markdownChartPreview').update('theme', value ?? undefined, vscode.ConfigurationTarget.Global),
    async configureConcurrency(values = {}) {
      const config = vscode.workspace.getConfiguration('markdownChartPreview');
      for (const key of ['maxConcurrentHostJobs', 'maxQueuedHostJobs', 'maxConcurrentPreviewRenders', 'maxLiveWebGLCharts']) {
        await config.update(key, values[key], vscode.ConfigurationTarget.Global);
      }
    },
    openThemeSettings: () => vscode.commands.executeCommand('workbench.action.openSettings', '@id:markdownChartPreview.theme'),
    theme: (value) => vscode.workspace.getConfiguration('workbench').update('colorTheme', value ?? undefined, vscode.ConfigurationTarget.Global),
    async diagnostics() {
      const extension = vscode.extensions.getExtension('owent.markdown-chart-preview');
      const product = await extension.activate();
      return {
        ...product.diagnostics(), rss: process.memoryUsage.rss(), cpu: process.cpuUsage(),
        eventLoopP99Ms: Math.round(delay.percentile(99) / 1e4) / 100,
      };
    },
    async edit(line, text, column = 1) {
      const editor = vscode.window.visibleTextEditors.find((item) => item.viewColumn === column);
      if (!editor) throw Error(`No editor in group ${column}`);
      return editor.edit((builder) => builder.replace(editor.document.lineAt(line).range, text));
    },
    saveActive: () => vscode.window.activeTextEditor.document.save(),
    saveText: async (file) => (await vscode.workspace.openTextDocument(vscode.Uri.file(file))).save(),
    async reveal(line, column = 1) {
      const editor = vscode.window.visibleTextEditors.find((item) => item.viewColumn === column);
      const point = new vscode.Position(line, 0);
      editor.selection = new vscode.Selection(point, point);
      editor.revealRange(new vscode.Range(point, point), vscode.TextEditorRevealType.AtTop);
    },
    command: (id) => vscode.commands.executeCommand(id),
    active: () => {
      const editor = vscode.window.activeTextEditor;
      return editor && { file: editor.document.uri.fsPath, line: editor.selection.active.line };
    },
    closePreviews: async () => {
      const tabs = vscode.window.tabGroups.all.flatMap((group) => group.tabs);
      const previews = tabs.filter((tab) => ['markdown.preview', 'mainThreadWebview-markdown.preview', 'vscode.markdown.preview.editor'].includes(tab.input?.viewType));
      if (previews.length) await vscode.window.tabGroups.close(previews);
      return previews.length;
    },
    async versions() {
      return {
        vscode: vscode.version,
        node: process.versions.node,
        electron: process.versions.electron,
        remoteName: vscode.env.remoteName,
        hostPlatform: process.platform,
        workspaceFolders: vscode.workspace.workspaceFolders?.length ?? 0,
        installed: vscode.extensions.getExtension('owent.markdown-chart-preview')?.extensionPath,
      };
    },
  };
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      let request;
      const inbox = join(root, 'request.json');
      try { request = JSON.parse(await fs.readFile(inbox, 'utf8')); }
      catch (error) { if (error.code === 'ENOENT') return; throw error; }
      await fs.unlink(inbox);
      let result;
      try { result = { value: await handlers[request.method](...request.args) }; }
      catch (error) { result = { error: String(error.stack ?? error) }; }
      await fs.writeFile(join(root, 'response.tmp'), JSON.stringify(result));
      await fs.rename(join(root, 'response.tmp'), join(root, 'response.json'));
    } finally { busy = false; }
  }, 70);
  context.subscriptions.push({ dispose: () => { clearInterval(timer); delay.disable(); } });
}

module.exports = { activate };
