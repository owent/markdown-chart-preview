export function shadowMount(node, child) {
  const root = node.shadowRoot ?? node.attachShadow({ mode: 'open' });
  root.replaceChildren(child);
  return root;
}

export function plotSurface(node) {
  const surface = document.createElement('div');
  surface.style.cssText = 'width:100%;height:100%;min-height:inherit;position:relative';
  if (node.hasAttribute('data-mcp-webgl')) {
    surface.style.maxWidth = '1400px';
    surface.style.maxHeight = '700px';
    surface.style.minHeight = '1px';
  }
  surface.setAttribute('aria-label', node.getAttribute('aria-label') || node.dataset.mcpRenderer);
  shadowMount(node, surface);
  return surface;
}

export function requireWebGL() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if (!gl) throw Error('WebGL is unavailable in this preview.');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
}

export function safeRaster(value) {
  return typeof value === 'string' && /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(value);
}
