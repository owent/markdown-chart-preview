import * as echarts from 'echarts';
import { plotSurface, requireWebGL, safeRaster } from './surface.js';

const modules = new Map();
const loaders = {
  gl: () => import('echarts-gl'),
  wordcloud: () => import('echarts-wordcloud'),
  liquidfill: () => import('echarts-liquidfill'),
};

export async function draw(node, config, options) {
  const webgl = node.hasAttribute('data-mcp-webgl');
  if (webgl) requireWebGL();
  for (const extension of options.echarts) {
    if (!modules.has(extension)) modules.set(extension, loaders[extension]());
    await modules.get(extension);
  }
  options.signal.throwIfAborted();
  // ECharts accepts image:// symbols and textures. Use only embedded raster data.
  function validate(value) {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (typeof child === 'string') {
        if (child.startsWith('image://') && !safeRaster(child.slice(8))) throw Error('ECharts images must be embedded raster data.');
        if (['environment', 'texture', 'normalTexture', 'heightTexture', 'baseTexture', 'detailTexture', 'image', 'maskImage'].includes(key)
            && !['none', 'auto'].includes(child) && !/^#[0-9a-f]{3,8}$/i.test(child) && !safeRaster(child)) throw Error('ECharts textures must be embedded raster data.');
      } else validate(child);
    }
  }
  validate(config);
  const surface = plotSurface(node);
  const chart = echarts.init(surface, null, { renderer: webgl ? 'canvas' : 'svg', devicePixelRatio: Math.min(2, window.devicePixelRatio || 1) });
  const resize = new ResizeObserver(() => chart.resize());
  try {
    if (config.tooltip) for (const tooltip of [].concat(config.tooltip)) tooltip.renderMode = 'richText';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      config.animation = false;
      for (const grid of [].concat(config.grid3D ?? [])) if (grid.viewControl) grid.viewControl.autoRotate = false;
    }
    chart.setOption(config);
    resize.observe(surface);
  } catch (error) {
    chart.dispose();
    throw error;
  }
  return () => { resize.disconnect(); chart.dispose(); };
}
