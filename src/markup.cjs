const { installSyntax } = require('./syntax.cjs');
const { renderCode } = require('./code.cjs');
const { MAX_SOURCE } = require('./files.cjs');
const { parseOptions } = require('./frontend.cjs');
const chartTypes = new Set(['bar', 'bubble', 'doughnut', 'line', 'pie', 'polarArea', 'radar', 'scatter']);

function chartConfig(source) {
  if (Buffer.byteLength(source) > MAX_SOURCE) throw Error('Chart.js source exceeds 1 MiB.');
  const config = JSON.parse(source);
  if (!chartTypes.has(config?.type) || !Array.isArray(config?.data?.datasets)) {
    throw Error('Chart.js requires a supported type and data.datasets array.');
  }
  if (config.plugins !== undefined) throw Error('Use options.plugins to configure built-in Chart.js plugins.');
  let points = 0;
  for (const dataset of config.data.datasets) {
    if (!Array.isArray(dataset?.data) || (dataset.type !== undefined && !chartTypes.has(dataset.type))) {
      throw Error('Each Chart.js dataset requires a data array and a supported type.');
    }
    points += dataset.data.length;
  }
  if (points > 100_000) throw Error('Chart.js exceeds 100,000 data points.');
  let fields = 0;
  function check(value, depth) {
    if (++fields > 500_000 || depth > 32) throw Error('Chart.js configuration is too complex.');
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        if (['__proto__', 'constructor', 'prototype'].includes(key)) throw Error('Chart.js contains a reserved property.');
        check(child, depth + 1);
      }
    }
  }
  check(config, 0);
  return JSON.stringify(config);
}

function cloneToken(token) {
  return Object.assign(Object.create(Object.getPrototypeOf(token)), token, { attrs: token.attrs?.map((attr) => [...attr]) ?? null });
}

function uniqueId({ reserved, used, nextIds }, id) {
  let candidate = id;
  if (used.has(id)) {
    let number = nextIds.get(id) ?? 2;
    do { candidate = `${id}-${number++}`; } while (used.has(candidate) || reserved.has(candidate));
    nextIds.set(id, number);
  }
  used.add(candidate);
  return candidate;
}

function installMarkup(md, host) {
  const escape = md.utils.escapeHtml;
  installSyntax(md, host.shortcodes);
  const originalRender = md.renderer.render;
  const renders = new WeakMap();
  md.renderer.render = function (tokens, options, env) {
    const batch = host.begin(env);
    const reserved = new Set(tokens.map((token) => token.meta?.mcp?.attrs?.id).filter(Boolean));
    const frame = { batch, theme: host.theme?.() ?? 'vscode', limits: host.previewLimits?.(), reserved, used: new Set(), nextIds: new Map() };
    renders.set(env, frame);
    try { return originalRender.call(this, tokens, options, env); }
    finally {
      renders.delete(env);
      if (batch) host.end(batch);
    }
  };

  function renderBlock(token, renderer, kind, content) {
    token.attrJoin('class', `mcp-block mcp-${kind}`);
    return `<div${renderer.renderAttrs(token)}>${content}</div>\n`;
  }

  function setRenderer(block, renderer, limits) {
    block.attrSet('data-mcp-renderer', renderer);
    if (limits) {
      block.attrSet('data-mcp-max-renders', String(limits.renders));
      block.attrSet('data-mcp-max-webgl', String(limits.webgl));
    }
  }

  const message = (text, error = true) => `<span class="mcp-message" role="${error ? 'alert' : 'status'}">${escape(text)}</span>`;
  md.renderer.rules.mcp_block = (tokens, i, options, env, renderer) => {
    const token = tokens[i];
    const block = cloneToken(token);
    const { image, original, mcp: data } = token.meta;
    const { type, attrs, ref, source, error } = data;
    const kind = type.id;
    const render = (content, suffix = '') => renderBlock(block, renderer, `${kind}${suffix}`, content);
    if (error) return render(message(error), '-error');

    const frame = renders.get(env);
    const compiled = kind === 'd2' || kind === 'plantuml';
    if (frame && frame.theme !== 'vscode' && kind !== 'codeblock' && kind !== 'mermaid') {
      block.attrSet('data-mcp-theme', frame.theme);
    }
    const result = (ref || compiled) ? host.resolve(frame?.batch, data) : { source };
    if (result.binary && kind === 'codeblock' && original) {
      const paragraph = cloneToken(original[0]);
      paragraph.attrs = block.attrs;
      return originalRender.call(renderer, [paragraph, ...original.slice(1)], options, env);
    }

    const alt = attrs.alt ?? (image ? renderer.renderInlineAsText(image.children ?? [], options, env) : undefined);
    if (attrs.id) block.attrSet('id', frame ? uniqueId(frame, attrs.id) : attrs.id);
    if (attrs.title) block.attrSet('title', attrs.title);
    if (attrs.className) block.attrJoin('class', attrs.className);
    if (attrs.style.size) block.attrSet('style', [...attrs.style].map(([name, value]) => `${name}: ${value}`).join('; '));
    if (attrs.extensions?.length) block.attrSet('data-mcp-extensions', attrs.extensions.join(' '));
    if (attrs.page !== undefined) block.attrSet('data-mcp-page', String(attrs.page));
    if (alt !== undefined && !compiled) block.attrSet('aria-label', alt);
    if (result.error) return render(message(result.error), '-error');
    if (result.binary) return render(message('Referenced file is not UTF-8 text.'), '-error');

    if (compiled) {
      if (!result.svg) return render(message(`Rendering ${type.name} diagram…`, false));
      setRenderer(block, 'svg', frame?.limits);
      return render(`<img alt="${escape(alt ?? `${type.name} diagram`)}" src="data:image/svg+xml;base64,${result.svg}">`);
    }
    if (result.source === undefined) return render(message(`Reading ${type.name} source…`, false), '-pending');
    try {
      if (kind === 'chart') {
        const payload = chartConfig(result.source);
        setRenderer(block, 'chart', frame?.limits);
        block.attrSet('data-mcp-chart', payload);
        return render('');
      }
      if (kind === 'codeblock') return render(renderCode({ source: result.source, ref, attrs, highlight: options.highlight, escape }));
      if (kind === 'mermaid') {
        const content = escape(result.source.trim());
        if (host.mermaidAvailable?.() === false) return render(message('Enable the built-in Mermaid extension to draw this diagram.') + `<pre><code>${content}</code></pre>`);
        return render(`<pre class="mermaid">${content}</pre>`);
      }
      const frontend = parseOptions(kind, result.source, attrs);
      setRenderer(block, kind, frame?.limits);
      block.attrSet('data-mcp-options', frontend.payload);
      if (frontend.extensions?.length) block.attrSet('data-mcp-extensions', frontend.extensions.join(' '));
      if (frontend.webgl) block.attrSet('data-mcp-webgl', '');
      if (frontend.strict) block.attrSet('data-mcp-strict', '');
      return render('');
    } catch (error) {
      return render(message(error instanceof SyntaxError ? `${type.name} source is not valid JSON.` : error.message), '-error');
    }
  };
  return md;
}

module.exports = { installMarkup, chartConfig };
