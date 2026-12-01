import { plotSurface, requireWebGL, safeRaster } from './surface.js';

const loaders = {
  basic: () => import('./plotly-basic.js'),
  strict: () => import('./plotly-strict.js'),
  cartesian: () => import('plotly.js-cartesian-dist-min'),
  geo: () => import('plotly.js-geo-dist-min'),
  gl3d: () => import('plotly.js-gl3d-dist-min'),
  gl2d: () => import('plotly.js-gl2d-dist-min'),
  finance: () => import('plotly.js-finance-dist-min'),
};
const traceTypes = new WeakMap();

function shareStyles(root) {
  const cssRules = [...document.querySelectorAll('style[id^="plotly.js-style-"]')]
    .flatMap((style) => [...(style.sheet?.cssRules ?? [])].map((rule) => rule.cssText));
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(cssRules.join('\n'));
  root.adoptedStyleSheets = [sheet];
}

export async function draw(node, config, options) {
  if (node.hasAttribute('data-mcp-webgl')) requireWebGL();
  const traces = config.data;
  const geo = traces.some((trace) => /geo$|^choropleth$/.test(trace.type ?? ''));
  for (const trace of traces) if (typeof trace.geojson === 'string') throw Error('Plotly GeoJSON must be embedded as an object.');
  const images = [...(config.layout?.images ?? []), ...(config.layout?.template?.layout?.images ?? [])];
  for (const image of images) if (!safeRaster(image.source)) throw Error('Plotly images must be embedded raster data.');
  const plotly = (await loaders[options.plotly]()).default;
  if (!traceTypes.has(plotly)) traceTypes.set(plotly, new Set(Object.keys(plotly.PlotSchema.get().traces)));
  for (const trace of traces) if (!traceTypes.get(plotly).has(trace.type ?? 'scatter')) throw Error(`Plotly trace ${trace.type} is unavailable in the ${options.plotly} bundle.`);
  if (geo) await (await import('./plotly-geo.js')).installGeo(config.layout);
  options.signal.throwIfAborted();
  const surface = plotSurface(node);
  const { theme } = options;
  const axis = { gridcolor: theme.grid, zerolinecolor: theme.line, linecolor: theme.line };
  const layout = {
    template: { layout: {
      colorway: theme.series, font: { color: theme.foreground, family: theme.font },
      paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
      xaxis: axis, yaxis: axis,
      scene: { xaxis: axis, yaxis: axis, zaxis: axis, bgcolor: theme.background },
      geo: { bgcolor: theme.background, landcolor: theme.grid, oceancolor: theme.background, coastlinecolor: theme.muted },
    } },
    ...config.layout, autosize: true,
  };
  delete layout.width;
  delete layout.height;
  const dispose = () => { resize.disconnect(); plotly.purge(surface); };
  const resize = new ResizeObserver(() => { void Promise.resolve(plotly.Plots.resize(surface)).catch(() => {}); });
  try {
    await plotly.newPlot(surface, traces, layout, { ...config.config, responsive: false, showLink: false, sendData: false, plotGlPixelRatio: Math.min(2, window.devicePixelRatio || 1) });
    shareStyles(node.shadowRoot);
    resize.observe(surface);
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  }
}
