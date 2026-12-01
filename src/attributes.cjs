function assignments(text) {
  const values = Object.create(null);
  const rule = /\s*([a-z][a-z0-9-]*)\s*=\s*(?:"((?:\\["\\]|[^"\\])*)"|'((?:\\['\\]|[^'\\])*)'|([^\s"'{}=]+))(?=\s|$)/iy;
  let index = 0;
  while (index < text.length) {
    rule.lastIndex = index;
    const match = rule.exec(text);
    if (!match) {
      if (!text.slice(index).trim()) break;
      throw Error('Expected an attribute in name=value form.');
    }
    const [, key, double, single, bare] = match;
    values[key.toLowerCase()] = bare ?? (double ?? single).replace(/\\(["'\\])/g, '$1');
    index = rule.lastIndex;
  }
  return values;
}

function imageTitle(title) {
  if (!title) return { attrs: {} };
  const match = /\{((?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^{}"'])*)\}\s*$/.exec(title);
  if (!match || !/\b[a-z][a-z0-9-]*\s*=/i.test(match[1])) return { attrs: { title } };
  const attrs = assignments(match[1]);
  const visible = title.slice(0, match.index).trimEnd();
  if (visible) attrs.title = visible;
  return { attrs };
}

const sizeNames = ['width', 'height', 'min-width', 'min-height', 'max-width', 'max-height'];
const overflowNames = ['overflow', 'overflow-x', 'overflow-y'];

function length(value, negative = false) {
  if (/^(?:auto|min-content|max-content|fit-content)$/i.test(value)) return value.toLowerCase();
  const match = /^(-?(?:\d+(?:\.\d+)?|\.\d+))(px|em|rem|ex|ch|vw|vh|vmin|vmax|%)?$/i.exec(value);
  if (!match || Math.abs(Number(match[1])) > 10_000 || (!negative && Number(match[1]) < 0)) return;
  return `${match[1]}${match[2] ?? 'px'}`;
}

function styleValue(name, value) {
  if (sizeNames.includes(name)) return length(value);
  if (name === 'aspect-ratio' && /^\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?$/.test(value) && value.split('/').every((part) => Number(part) > 0 && Number(part) <= 10_000)) return value;
  if (overflowNames.includes(name) && /^(?:auto|hidden|visible|scroll|clip)$/.test(value)) return value;
  if (/^margin(?:-(?:top|right|bottom|left))?$/.test(name)) {
    const parts = value.split(/\s+/).map((part) => length(part, true));
    if (parts.length <= (name === 'margin' ? 4 : 1) && parts.every(Boolean)) return parts.join(' ');
  }
}

function normalizeAttributes(type, values) {
  const normalized = { style: new Map() };
  const { id, alt, title } = values;
  if (id && /^[^\s\x00-\x1f<>"'&#]{1,128}$/.test(id)) normalized.id = id;
  if (alt !== undefined) normalized.alt = alt;
  if (title) normalized.title = title;
  if (values.class) {
    const classes = values.class.split(/\s+/).filter((name) => /^[a-z_\u0080-\uffff-][\w\u0080-\uffff-]*$/i.test(name));
    if (classes.length) normalized.className = [...new Set(classes)].join(' ');
  }
  for (const name of sizeNames) if (values[name]) {
    const value = styleValue(name, values[name]);
    if (value) normalized.style.set(name, value);
  }
  for (const declaration of values.style?.split(';') ?? []) {
    const separator = declaration.indexOf(':');
    if (separator === -1) continue;
    const name = declaration.slice(0, separator).trim().toLowerCase();
    const value = styleValue(name, declaration.slice(separator + 1).trim());
    if (value) normalized.style.set(name, value);
  }
  if (['echarts', 'plotly'].includes(type.id) && !normalized.style.has('height')) normalized.style.set('height', '400px');
  if (type.attrs?.includes('extensions')) normalized.extensions = [...new Set((values.extensions ?? '').trim().split(/\s+/).filter(Boolean))];
  if (type.attrs?.includes('page')) {
    const str = values.page ?? '0';
    if (!/^\d+$/.test(str) || !Number.isSafeInteger(Number(str))) throw Error('draw.io page must be a non-negative integer.');
    normalized.page = Number(str);
  }
  if (type.id === 'codeblock') {
    normalized.lang = values.lang || values.language;
    for (const name of ['from', 'to']) if (values[name] !== undefined) {
      const str = values[name];
      if (!/^\d+$/.test(str) || !Number.isSafeInteger(Number(str)) || Number(str) < 1) throw Error(`${name} must be a positive, 1-based line number.`);
      normalized[name] = Number(str);
    }
    if (normalized.from > normalized.to) throw Error('from must be less than or equal to to.');
  }
  return normalized;
}

module.exports = { assignments, imageTitle, normalizeAttributes };
