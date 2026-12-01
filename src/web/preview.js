const loaders = {
  chart: () => import('./chart.js'),
  echarts: () => import('./echarts.js'),
  plotly: () => import('./plotly.js'),
  excalidraw: () => import('./excalidraw.js'),
  drawio: () => import('./drawio.js'),
  svg: () => import('./svg.js'),
};
const modules = new Map();
const instances = new Map();
const pending = new Set();
const running = new Set();
const liveWebGL = new Set();
let renderTimer;
let maxRenders = 1;
let maxWebGL = 2;
let disposed = false;
let variants = { plotly: 'basic', echarts: [] };

const palettes = {
  light: {
    dark: false, foreground: '#24324a', muted: '#46566f', background: '#f8fafc',
    grid: '#dbe3ee', line: '#a2b3ca',
    series: ['#2563eb', '#087f70', '#b45309', '#7c3aed', '#be185d', '#3f6212'],
  },
  dark: {
    dark: true, foreground: '#edf2f8', muted: '#b7c5d8', background: '#202630',
    grid: '#3a465a', line: '#65758d',
    series: ['#73a9ff', '#46d4b8', '#fbba64', '#bf9bff', '#f68bb7', '#a3d56e'],
  },
};

function nativeTheme() {
  const body = document.body;
  const dark = body.classList.contains('vscode-dark') ||
    (body.classList.contains('vscode-high-contrast') && !body.classList.contains('vscode-high-contrast-light'));
  const palette = palettes[dark ? 'dark' : 'light'];
  const styles = getComputedStyle(body);
  const color = (name, fallback) => styles.getPropertyValue(`--vscode-${name}`).trim() || fallback;
  return {
    ...palette,
    foreground: color('charts-foreground', color('editor-foreground', palette.foreground)),
    muted: color('descriptionForeground', palette.muted),
    background: color('editor-background', palette.background),
    grid: color('charts-lines', palette.grid),
    line: color('contrastBorder', palette.line),
    font: color('font-family', 'system-ui, sans-serif'),
  };
}

function chartTheme(node, native) {
  const selected = node.dataset.mcpTheme;
  return selected === 'light' || selected === 'dark'
    ? { ...palettes[selected], font: native.font }
    : native;
}

const observer = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const state = instances.get(target);
    if (!state) continue;
    state.visible = isIntersecting;
    if (isIntersecting && !state.started) pending.add(target);
    if (!isIntersecting) {
      pending.delete(target);
      if (state.raster || running.has(target)) unmount(target, state, true);
    }
  }
  scheduleRender();
});

const initialContent = new MutationObserver(() => {
  if (!document.querySelector('.markdown-body')) return;
  initialContent.disconnect();
  scan();
});
const appearance = new MutationObserver(scan);

function previewLimit(value, fallback, max) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= max ? number : fallback;
}

function scan() {
  if (disposed) return;
  const current = new Set(document.querySelectorAll('[data-mcp-renderer]'));
  const limits = current.values().next().value?.dataset;
  maxRenders = previewLimit(limits?.mcpMaxRenders, 1, 3);
  maxWebGL = previewLimit(limits?.mcpMaxWebgl, 2, 2);
  const echarts = new Set();
  const plots = [...current].filter((node) => node.dataset.mcpRenderer === 'plotly');
  const declared = plots[0]?.dataset.mcpExtensions;
  const single = declared && !declared.includes(' ') && plots.every((node) => node.dataset.mcpExtensions === declared);
  const plotly = single ? declared : plots.some((node) => node.hasAttribute('data-mcp-strict')) ? 'strict' : 'basic';
  for (const node of current) if (node.dataset.mcpRenderer === 'echarts') {
    for (const extension of (node.dataset.mcpExtensions ?? '').split(/\s+/).filter(Boolean)) echarts.add(extension);
  }
  variants = { plotly, echarts: [...echarts] };
  const native = nativeTheme();
  for (const [node, state] of instances) {
    if (!current.has(node) || signature(node, chartTheme(node, native)) !== state.signature) {
      unmount(node, state);
      observer.unobserve(node);
      pending.delete(node);
      instances.delete(node);
    }
  }
  for (const node of current) {
    if (instances.has(node)) continue;
    const theme = chartTheme(node, native);
    const webgl = node.hasAttribute('data-mcp-webgl');
    instances.set(node, { signature: signature(node, theme), theme, webgl, raster: webgl || node.dataset.mcpRenderer === 'chart' });
    observer.observe(node);
  }
  for (const node of [...liveWebGL].slice(maxWebGL)) {
    const state = instances.get(node);
    if (!state) continue;
    unmount(node, state, true);
    if (state.visible) pending.add(node);
  }
  scheduleRender();
}

function signature(node, theme) {
  const { mcpRenderer, mcpChart, mcpOptions, mcpExtensions, mcpPage } = node.dataset;
  const image = mcpRenderer === 'svg' ? node.querySelector('img') : undefined;
  const appearance = mcpRenderer === 'svg' || mcpRenderer === 'drawio' ? null : theme;
  return JSON.stringify([mcpRenderer, mcpChart, mcpOptions, mcpExtensions, mcpPage, node.getAttribute('aria-label'), image?.getAttribute('src'), image?.alt, mcpRenderer === 'plotly' ? variants.plotly : null, appearance]);
}

function clearSurface(node, height) {
  if (!node.shadowRoot) return;
  node.shadowRoot.replaceChildren();
  if (height > 0) {
    const placeholder = document.createElement('div');
    placeholder.style.height = `${height}px`;
    placeholder.setAttribute('aria-hidden', 'true');
    node.shadowRoot.append(placeholder);
  }
}

function unmount(node, state, keepHeight = false) {
  if (keepHeight && !state.started) return;
  state.placeholderHeight = keepHeight ? node.clientHeight : 0;
  state.controller?.abort();
  state.dispose?.();
  state.dispose = undefined;
  state.started = false;
  if (!running.has(node)) liveWebGL.delete(node);
  clearSurface(node, state.placeholderHeight);
}

function scheduleRender() {
  if (renderTimer !== undefined || disposed || document.hidden || !pending.size || running.size >= maxRenders) return;
  renderTimer = setTimeout(startNext, 0);
}

function startNext() {
  renderTimer = undefined;
  if (disposed || document.hidden || running.size >= maxRenders) return;
  for (const node of pending) {
    const state = instances.get(node);
    if (!state?.visible || state.started || !node.isConnected) {
      pending.delete(node);
      continue;
    }
    if (running.has(node) || (state.webgl && liveWebGL.size >= maxWebGL)) continue;
    pending.delete(node);
    running.add(node);
    if (state.webgl) liveWebGL.add(node);
    void render(node, state);
    // Start at most one draw per event-loop turn, even with a larger limit.
    scheduleRender();
    return;
  }
}

async function render(node, state) {
  const kind = node.dataset.mcpRenderer;
  const controller = new AbortController();
  state.controller = controller;
  state.started = true;
  node.setAttribute('aria-busy', 'true');
  const stillCurrent = () => !controller.signal.aborted && instances.get(node) === state && node.isConnected;
  let mounted = false;
  try {
    if (!modules.has(kind)) modules.set(kind, loaders[kind]());
    const { draw } = await modules.get(kind);
    if (!stillCurrent()) return;
    const source = kind === 'svg' ? node.querySelector('img')?.getAttribute('src')?.split(',', 2)[1] : node.dataset.mcpChart ?? node.dataset.mcpOptions;
    const config = ['drawio', 'svg'].includes(kind) ? source : JSON.parse(source);
    const release = await draw(node, config, { ...variants, theme: state.theme, signal: controller.signal });
    mounted = stillCurrent();
    if (mounted) state.dispose = release;
    else {
      release?.();
      clearSurface(node, state.placeholderHeight);
    }
  } catch (failure) {
    if (!stillCurrent()) return;
    const root = node.shadowRoot ?? node.attachShadow({ mode: 'open' });
    const error = document.createElement('span');
    error.setAttribute('role', 'alert');
    error.style.cssText = 'display:block;padding:0.5em;color:var(--mcp-foreground);overflow-wrap:anywhere';
    error.textContent = `${kind}: ${String(failure.message ?? failure).slice(0, 300)}`;
    root.replaceChildren(error);
  } finally {
    running.delete(node);
    state.controller = undefined;
    node.removeAttribute('aria-busy');
    if (!mounted) liveWebGL.delete(node);
    scheduleRender();
  }
}

function visibility() {
  for (const [node, state] of instances) {
    if (document.hidden && (state.raster || running.has(node))) unmount(node, state, true);
    if (!document.hidden && state.visible && !state.started) pending.add(node);
  }
  scheduleRender();
}

window.addEventListener('vscode.markdown.updateContent', scan);
document.addEventListener('visibilitychange', visibility);
window.addEventListener('pagehide', () => {
  disposed = true;
  clearTimeout(renderTimer);
  observer.disconnect();
  initialContent.disconnect();
  appearance.disconnect();
  for (const [node, state] of instances) unmount(node, state);
  instances.clear();
  pending.clear();
  liveWebGL.clear();
  window.removeEventListener('vscode.markdown.updateContent', scan);
  document.removeEventListener('visibilitychange', visibility);
}, { once: true });
if (!document.querySelector('.markdown-body')) initialContent.observe(document.body, { childList: true });
appearance.observe(document.body, { attributes: true, attributeFilter: ['class', 'style', 'data-vscode-theme-id'] });
scan();
