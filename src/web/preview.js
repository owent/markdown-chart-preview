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
let rendering = false;
let disposed = false;
let variants = { plotly: 'basic', echarts: [] };

const observer = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const state = instances.get(target);
    if (!state) continue;
    state.visible = isIntersecting;
    if (isIntersecting && !state.started) pending.add(target);
    if (!isIntersecting) {
      pending.delete(target);
      if (state.webgl) unmount(target, state);
    }
  }
  void drain();
});

const initialContent = new MutationObserver(() => {
  if (!document.querySelector('.markdown-body')) return;
  initialContent.disconnect();
  scan();
});

function scan() {
  if (disposed) return;
  const current = new Set(document.querySelectorAll('[data-mcp-renderer]'));
  const echarts = new Set();
  const plots = [...current].filter((node) => node.dataset.mcpRenderer === 'plotly');
  const declared = plots[0]?.dataset.mcpExtensions;
  const single = declared && !declared.includes(' ') && plots.every((node) => node.dataset.mcpExtensions === declared);
  const plotly = single ? declared : plots.some((node) => node.hasAttribute('data-mcp-strict')) ? 'strict' : 'basic';
  for (const node of current) if (node.dataset.mcpRenderer === 'echarts') {
    for (const extension of (node.dataset.mcpExtensions ?? '').split(/\s+/).filter(Boolean)) echarts.add(extension);
  }
  variants = { plotly, echarts: [...echarts] };
  for (const [node, state] of instances) {
    if (!current.has(node) || signature(node) !== state.signature) {
      unmount(node, state);
      observer.unobserve(node);
      pending.delete(node);
      instances.delete(node);
    }
  }
  for (const node of current) {
    if (instances.has(node)) continue;
    instances.set(node, { signature: signature(node), webgl: node.hasAttribute('data-mcp-webgl') });
    observer.observe(node);
  }
}

function signature(node) {
  const { mcpRenderer, mcpChart, mcpOptions, mcpExtensions, mcpPage } = node.dataset;
  const image = mcpRenderer === 'svg' ? node.querySelector('img') : undefined;
  return JSON.stringify([mcpRenderer, mcpChart, mcpOptions, mcpExtensions, mcpPage, node.getAttribute('aria-label'), image?.getAttribute('src'), image?.alt, mcpRenderer === 'plotly' ? variants.plotly : null]);
}

function unmount(node, state) {
  state.controller?.abort();
  state.dispose?.();
  state.dispose = undefined;
  state.started = false;
  node.shadowRoot?.replaceChildren();
}

async function drain() {
  if (rendering || disposed || document.hidden) return;
  rendering = true;
  try {
    while (pending.size && !document.hidden && !disposed) {
      const activeGL = [...instances.values()].filter((state) => state.webgl && state.started).length;
      const node = [...pending].find((item) => !instances.get(item)?.webgl || activeGL < 2);
      if (!node) break;
      pending.delete(node);
      const state = instances.get(node);
      if (!state || !state.visible || !node.isConnected) continue;
      const kind = node.dataset.mcpRenderer;
      const controller = new AbortController();
      state.controller = controller;
      state.started = true;
      const stillCurrent = () => !controller.signal.aborted && instances.get(node) === state && node.isConnected;
      try {
        if (!modules.has(kind)) modules.set(kind, loaders[kind]());
        const { draw } = await modules.get(kind);
        if (!stillCurrent()) continue;
        const source = kind === 'svg' ? node.querySelector('img')?.getAttribute('src')?.split(',', 2)[1] : node.dataset.mcpChart ?? node.dataset.mcpOptions;
        const config = ['drawio', 'svg'].includes(kind) ? source : JSON.parse(source);
        const release = await draw(node, config, { ...variants, signal: controller.signal });
        if (stillCurrent()) state.dispose = release;
        else {
          release?.();
          node.shadowRoot?.replaceChildren();
        }
      } catch (failure) {
        if (!stillCurrent()) continue;
        const root = node.shadowRoot ?? node.attachShadow({ mode: 'open' });
        const error = document.createElement('span');
        error.setAttribute('role', 'alert');
        error.style.cssText = 'display:block;padding:0.5em;color:#334155;overflow-wrap:anywhere';
        error.textContent = `${kind}: ${String(failure.message ?? failure).slice(0, 300)}`;
        root.replaceChildren(error);
      }
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  } finally { rendering = false; }
}

function visibility() {
  for (const [node, state] of instances) if (state.webgl && state.visible) {
    if (document.hidden) unmount(node, state);
    else if (!state.started) pending.add(node);
  }
  void drain();
}

window.addEventListener('vscode.markdown.updateContent', scan);
document.addEventListener('visibilitychange', visibility);
window.addEventListener('pagehide', () => {
  disposed = true;
  observer.disconnect();
  initialContent.disconnect();
  for (const [node, state] of instances) unmount(node, state);
  instances.clear();
  pending.clear();
  window.removeEventListener('vscode.markdown.updateContent', scan);
  document.removeEventListener('visibilitychange', visibility);
}, { once: true });
if (!document.querySelector('.markdown-body')) initialContent.observe(document.body, { childList: true });
scan();
