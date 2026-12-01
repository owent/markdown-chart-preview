const { SaxesParser } = require('saxes');

const svgNamespace = 'http://www.w3.org/2000/svg';
const allowedTags = new Set(('svg g defs symbol use a image title desc style rect circle ellipse path polygon polyline line text tspan textPath ' +
  'marker clipPath mask pattern linearGradient radialGradient stop filter feGaussianBlur feOffset feMerge feMergeNode feColorMatrix ' +
  'feBlend feComposite feFlood feDropShadow feComponentTransfer feFuncR feFuncG feFuncB feFuncA').split(' '));
const iriAttributes = new Set(['fill', 'stroke', 'filter', 'clip-path', 'mask', 'marker', 'marker-start', 'marker-mid', 'marker-end', 'cursor']);
const raster = /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i;
const fragment = /^#[a-z_][a-z0-9_.:-]*$/i;
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function safeStyle(raw) {
  const css = raw.replace(/\/\*[\s\S]*?\*\//g, '');
  if (/\\|@import|@namespace|expression\s*\(|-moz-binding|(?:image-set|cross-fade|image|src)\s*\(|(?:https?|file|blob|javascript|vscode):/i.test(css)) return;
  const urls = css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^()\s]*))\s*\)/gi);
  let matches = 0;
  for (const url of urls) {
    matches++;
    const value = url[1] ?? url[2] ?? url[3];
    if (!fragment.test(value) && !raster.test(value) && !/^data:(?:font\/(?:woff2?|ttf)|application\/(?:font-woff|x-font-ttf|x-font-woff));base64,[a-z0-9+/=]+$/i.test(value)) return;
  }
  if ((css.match(/url\s*\(/gi) ?? []).length !== matches) return;
  return css;
}

function sanitizeSvg(svg) {
  if (Buffer.byteLength(svg) > 4 * 1024 * 1024) throw Error('SVG exceeds 4 MiB.');
  const pieces = [];
  const stack = [];
  const parser = new SaxesParser({ xmlns: true });
  let count = 0;
  let root = false;
  parser.on('doctype', () => { throw Error('SVG document types are unavailable.'); });
  parser.on('opentag', (node) => {
    if (++count > 100_000 || stack.length > 128) throw Error('SVG exceeds the element budget.');
    const { local: name, uri } = node;
    const parent = stack.at(-1);
    const blocked = parent?.blocked || parent?.css || uri !== svgNamespace || !allowedTags.has(name);
    const item = { name, blocked };
    stack.push(item);
    if (!parent) {
      if (name !== 'svg' || blocked) throw Error('Expected an SVG document.');
      root = true;
    }
    if (blocked) return;
    const attrs = new Map();
    if (!parent) attrs.set('xmlns', svgNamespace);
    for (const attr of Object.values(node.attributes)) {
      const property = attr.local;
      let value = attr.value;
      if (/^on|^xmlns|^target$|^rel$/i.test(property)) continue;
      if (attr.uri && !(attr.uri === 'http://www.w3.org/1999/xlink' && property === 'href') && !(attr.uri === 'http://www.w3.org/XML/1998/namespace' && property === 'space')) continue;
      if (property === 'href') {
        if (attrs.has('href')) continue;
        const safeLink = name === 'a' && /^(?:https?:\/\/|mailto:)[^\s\x00-\x1f]+$/i.test(value);
        if (!safeLink && !fragment.test(value) && !(name === 'image' && raster.test(value))) continue;
        if (safeLink) attrs.set('target', '_blank').set('rel', 'noopener noreferrer');
      }
      if (property === 'style' || iriAttributes.has(property)) {
        value = safeStyle(value);
        if (!value) continue;
      }
      const attributeName = property === 'space' && attr.prefix === 'xml' ? 'xml:space' : property;
      if (!attrs.has(attributeName)) attrs.set(attributeName, value);
    }
    const serialized = [...attrs].map(([key, value]) => `${key}="${escape(value)}"`);
    const opening = `<${name}${serialized.length ? ` ${serialized.join(' ')}` : ''}>`;
    if (name === 'style') Object.assign(item, { css: [], opening });
    else pieces.push(opening);
  });
  const text = (value) => {
    const item = stack.at(-1);
    if (!item || item.blocked) return;
    if (item.css) item.css.push(value);
    else pieces.push(escape(value));
  };
  parser.on('text', text);
  parser.on('cdata', text);
  parser.on('closetag', () => {
    const item = stack.pop();
    if (item.blocked) return;
    if (item.css) {
      const css = safeStyle(item.css.join(''));
      if (css) pieces.push(item.opening, escape(css), '</style>');
    } else pieces.push(`</${item.name}>`);
  });
  parser.write(svg).close();
  if (!root) throw Error('Expected an SVG document.');
  const safe = pieces.join('');
  if (Buffer.byteLength(safe) > 4 * 1024 * 1024) throw Error('Sanitized SVG exceeds 4 MiB.');
  return safe;
}

module.exports = { sanitizeSvg };
