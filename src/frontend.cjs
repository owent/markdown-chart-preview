const { MAX_SOURCE } = require('./files.cjs');
const echartsExtensions = new Set(['gl', 'wordcloud', 'liquidfill']);
const plotlyExtensions = new Set(['cartesian', 'geo', 'gl3d', 'gl2d', 'finance']);
const basicTraces = new Set(['bar', 'pie', 'scatter']);
const glTraces = new Set(['scattergl', 'scatter3d', 'surface', 'mesh3d', 'cone', 'streamtube', 'volume', 'isosurface', 'splom', 'parcoords']);

function parseOptions(kind, source, attrs) {
  if (Buffer.byteLength(source) > MAX_SOURCE) throw Error('Chart source exceeds 1 MiB.');
  if (kind === 'drawio') return { payload: source };
  let values = 0;
  const config = JSON.parse(source, (key, value) => {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw Error('Configuration contains a reserved property.');
    if (++values > 500_000) throw Error('Configuration exceeds the total value budget.');
    return value;
  });
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw Error('Expected a JSON object.');
  if (kind === 'excalidraw') {
    if (!Array.isArray(config.elements) || config.elements.length > 5000) throw Error('Excalidraw requires an elements array with at most 5,000 entries.');
    return { payload: JSON.stringify(config) };
  }
  const extensions = new Set(attrs.extensions);
  const known = kind === 'echarts' ? echartsExtensions : plotlyExtensions;
  for (const extension of extensions) if (!known.has(extension)) throw Error(`Unsupported offline extension: ${extension}.`);
  const series = kind === 'echarts' ? [].concat(config.series ?? []) : config.data;
  if (!Array.isArray(series)) throw Error('Plotly requires a data array.');
  if (series.length > 1000 || series.some((entry) => !entry || typeof entry !== 'object' || Array.isArray(entry))) throw Error('Expected at most 1,000 series objects.');
  let webgl = extensions.has('gl') || extensions.has('gl3d') || extensions.has('gl2d');
  let strict = Boolean(extensions.size);
  let points = 0;
  for (const entry of series) {
    const type = entry.type ?? (kind === 'plotly' ? 'scatter' : '');
    if (kind === 'echarts') {
      if (['surface', 'globe', 'flowGL', 'linesGL', 'scatterGL', 'graphGL', 'bar3D', 'line3D', 'lines3D', 'map3D', 'scatter3D'].includes(type)) extensions.add('gl');
      if (type === 'wordCloud') extensions.add('wordcloud');
      if (type === 'liquidFill') extensions.add('liquidfill');
      points += Array.isArray(entry.data) ? entry.data.length : 0;
    } else {
      if (/map(?:box|libre)?$/i.test(type) || ['scattermap', 'choroplethmap', 'densitymap'].includes(type)) throw Error('Tile-based Plotly maps require an online map renderer.');
      if (!basicTraces.has(type)) strict = true;
      if (glTraces.has(type)) webgl = true;
      for (const key of ['x', 'y', 'z', 'lat', 'lon', 'values', 'locations']) if (Array.isArray(entry[key])) {
        points += entry[key].reduce((size, value) => size + (Array.isArray(value) ? value.length : 1), 0);
      }
    }
  }
  if (points > 100_000) throw Error('Chart exceeds the 100,000 point budget.');
  if (kind === 'echarts' && extensions.has('gl')) webgl = true;
  return { payload: JSON.stringify(config), webgl, strict, extensions: [...extensions] };
}

module.exports = { parseOptions };
