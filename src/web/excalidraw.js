import { shadowMount, safeRaster } from './surface.js';

// The chunk is a sibling of the packaged assets directory.
const assets = new URL('../', import.meta.url).href;

export async function draw(node, scene, { signal, theme }) {
  window.EXCALIDRAW_ASSET_PATH = assets;
  const [{ exportToSvg, restore }, { offlineFonts }] = await Promise.all([
    import('@excalidraw/excalidraw'), import('mcp-excalidraw-fonts'),
  ]);
  const files = scene.files ?? {};
  for (const file of Object.values(files)) if (!safeRaster(file?.dataURL)) throw Error('Excalidraw images must be embedded raster data.');
  const restored = restore(scene, null, null);
  await offlineFonts.loadElementsFonts(restored.elements);
  signal.throwIfAborted();
  const dark = scene.appState?.exportWithDarkMode ?? theme.dark;
  const svg = await exportToSvg({
    elements: restored.elements.filter((element) => !['embeddable', 'iframe'].includes(element.type)),
    files,
    appState: { ...restored.appState, exportWithDarkMode: dark, exportBackground: false, exportEmbedScene: false },
    renderEmbeddables: false,
    skipInliningFonts: true,
  });
  signal.throwIfAborted();
  for (const link of svg.querySelectorAll('a')) link.replaceWith(...link.childNodes);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', node.getAttribute('aria-label') || 'Excalidraw illustration');
  svg.style.cssText += ';max-width:100%;height:auto';
  if (dark !== theme.dark) svg.style.backgroundColor = dark ? '#202630' : '#f8fafc';
  shadowMount(node, svg);
}
