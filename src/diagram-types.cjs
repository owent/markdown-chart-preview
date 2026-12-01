const diagrams = [
  { id: 'drawio', name: 'draw.io', fences: ['drawio'], suffixes: ['.drawio', '.dio'], attrs: ['page'] },
  { id: 'mermaid', name: 'Mermaid', fences: ['mermaid'], suffixes: ['.mermaid'] },
  { id: 'excalidraw', name: 'Excalidraw', fences: ['excalidraw'], suffixes: ['.excalidraw'] },
  { id: 'chart', name: 'Chart.js', fences: ['chart', 'chartjs'], suffixes: ['.chart.json'] },
  { id: 'echarts', name: 'ECharts', fences: ['echarts'], suffixes: ['.echarts.json'], attrs: ['extensions'] },
  { id: 'plotly', name: 'Plotly', fences: ['plotly'], suffixes: ['.plotly.json'], attrs: ['extensions'] },
  { id: 'd2', name: 'D2', fences: ['d2'], suffixes: ['.d2'] },
  { id: 'plantuml', name: 'PlantUML', fences: ['plantuml'], suffixes: ['.puml', '.plantuml'] },
];
const code = { id: 'codeblock', name: 'External code', attrs: ['lang', 'language', 'from', 'to'] };
const shortcodeTypes = new Map([...diagrams, code].map((type) => [type.id, type]));
const fenceTypes = new Map(diagrams.flatMap((type) => type.fences.map((fence) => [fence, type])));

const mediaExtensions = new Set(('apng avif bmp gif heic heif ico jfif jpeg jpg jxl png svg tif tiff webp ' +
  'aac aif aiff flac m4a mid midi mp3 oga ogg opus wav wma avi m4v mkv mov mp4 mpeg mpg ogv webm wmv ' +
  '7z a bin bz2 class dll dmg doc docx eot exe gz iso jar lib msi o odb odp ods odt otf pdf ppt pptx ' +
  'rar so tar tgz ttf wasm woff woff2 xls xlsx xz zip zst').split(' '));

function relativeReference(href) {
  const pathname = href.split(/[?#]/, 1)[0];
  try {
    const value = decodeURIComponent(pathname);
    if (value && !value.startsWith('/') && !/[\\:\x00-\x1f]/.test(value)) return value;
  } catch { /* Leave malformed Markdown image URLs to the original renderer. */ }
}

function imageType(reference) {
  const lower = reference.toLowerCase();
  const diagram = diagrams.find((type) => type.suffixes.some((suffix) => lower.endsWith(suffix)));
  if (diagram) return diagram;
  if (lower.endsWith('/') || lower === '.' || lower === '..') return;
  const extension = /\.([^./]+)$/.exec(lower)?.[1];
  if (!mediaExtensions.has(extension)) return code;
}

module.exports = { imageType, relativeReference, fenceTypes, shortcodeTypes };
