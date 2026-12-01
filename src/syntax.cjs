const { assignments, imageTitle, normalizeAttributes } = require('./attributes.cjs');
const { imageType, relativeReference, fenceTypes } = require('./diagram-types.cjs');
const { shortcodeSyntax, closingExpression } = require('./shortcodes.cjs');

function blockData(type, entry, values, input = {}) {
  try {
    const { src, ...other } = values;
    const ref = input.ref ?? (src === undefined ? undefined : relativeReference(src));
    if (src !== undefined && !ref) throw Error('src must be a local path relative to the Markdown file.');
    if (ref && input.source?.trim()) throw Error('Use either src or an inline body.');
    if (type.id === 'codeblock' && !ref) throw Error('codeblock requires a src attribute and an empty body.');
    if (!ref && input.source === undefined) throw Error('Provide src or a matching closing shortcode.');
    return { type, entry, attrs: normalizeAttributes(type, other), ref, source: input.source };
  } catch (error) {
    return { type, entry, error: error.message };
  }
}

function tagEnd(text, start, close) {
  let quote;
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = undefined;
    } else if (text.startsWith(close, i)) return i;
    else if (char === '"' || char === "'") quote = char;
  }
  return -1;
}

function shortcodeBody(state, start, end, syntax, opening, tail) {
  const closeTag = closingExpression(opening);
  const inlineClose = new RegExp(`${closeTag}\\s*$`, 'i').exec(tail);
  if (inlineClose) return { source: tail.slice(0, inlineClose.index), next: start + 1 };

  const closingLine = new RegExp(`^${closeTag}\\s*$`, 'i');
  let fence;
  for (let line = start + 1; line < end; line++) {
    const text = atLine(state, line);
    if (text && state.sCount[line] < state.blkIndent) break;
    const delimiter = /^(`{3,}|~{3,})(.*)$/.exec(text);
    if (fence) {
      if (delimiter && delimiter[1][0] === fence[0] && delimiter[1].length >= fence.length && !delimiter[2].trim()) fence = undefined;
      continue;
    }
    if (state.sCount[line] - state.blkIndent >= 4) continue;
    if (closingLine.test(text)) {
      const body = state.getLines(start + 1, line, state.blkIndent, false);
      return { source: tail.trim() ? `${tail}\n${body}` : body, next: line + 1 };
    }
    if (syntax.start(text)) break;
    if (delimiter) fence = delimiter[1];
  }
  return { next: start + 1 };
}

function atLine(state, line) {
  return state.src.slice(state.bMarks[line] + state.tShift[line], state.eMarks[line]);
}

function shortcodeRule(syntax, state, start, end, silent) {
  if (state.sCount[start] - state.blkIndent >= 4) return false;
  const line = atLine(state, start);
  const opening = syntax.start(line);
  if (!opening) return false;
  if (silent) return true;

  const { type, length, delimiter: { close } } = opening;
  let next = start + 1;
  let data;
  try {
    const delimiter = tagEnd(line, length, close);
    if (delimiter === -1) throw Error(`Shortcode opening tag must end with ${close}.`);
    const argumentsText = line.slice(length, delimiter).trimEnd();
    const selfClosing = argumentsText.endsWith('/');
    const attrs = assignments(selfClosing ? argumentsText.slice(0, -1) : argumentsText);
    const entry = attrs.src === undefined ? 'shortcode-inline' : 'shortcode-src';
    const tail = line.slice(delimiter + close.length);
    const body = selfClosing ? { next } : shortcodeBody(state, start, end, syntax, opening, tail);
    next = body.next;
    if (body.source === undefined && tail.trim()) throw Error('Unexpected content after the shortcode opening tag.');
    data = blockData(type, entry, attrs, body);
  } catch (error) {
    data = { type, entry: 'shortcode-inline', error: error.message };
  }
  const token = state.push('mcp_block', 'div', 0);
  token.map = [start, next];
  token.meta = { mcp: data };
  state.line = next;
  return true;
}

function standaloneImage(state, tokens, i) {
  const [open, inline, close] = [tokens[i], tokens[i + 1], tokens[i + 2]];
  if (open.type !== 'paragraph_open' || inline?.type !== 'inline' || close?.type !== 'paragraph_close') return;
  if (inline.children?.length !== 1 || inline.children[0].type !== 'image') return;
  const [image] = inline.children;
  const ref = relativeReference(image.attrGet('src') ?? '');
  const type = ref && imageType(ref);
  if (!type) return;
  let data;
  try { data = blockData(type, 'image', imageTitle(image.attrGet('title')).attrs, { ref }); }
  catch (error) { data = { type, entry: 'image', error: error.message }; }
  const block = new state.Token('mcp_block', 'div', 0);
  block.block = true;
  block.level = open.level;
  block.map = open.map;
  block.meta = { mcp: data, image, original: [open, inline, close] };
  return block;
}

function fence(state, token) {
  const [info, language, tail] = /^([^\s{]+)\s*(.*)$/.exec(state.md.utils.unescapeAll(token.info).trim()) ?? [];
  if (!info) return;
  const type = fenceTypes.get(language.toLowerCase());
  if (!type || (tail && !tail.startsWith('{'))) return;
  let data;
  try {
    if (tail && !tail.endsWith('}')) throw Error('Close the fence attribute group with }.');
    data = blockData(type, 'fence', tail ? assignments(tail.slice(1, -1)) : {}, { source: token.content });
  } catch (error) {
    data = { type, entry: 'fence', error: error.message };
  }
  token.meta = { ...token.meta, mcp: data };
  if (type.id !== 'mermaid' || tail) {
    token.type = 'mcp_block';
    token.tag = 'div';
  }
}

function installSyntax(md, getShortcodes = () => defaults) {
  md.block.ruler.before('paragraph', 'markdown_chart_preview_shortcode', (...args) => shortcodeRule(getShortcodes(), ...args), { alt: ['paragraph', 'reference', 'blockquote', 'list'] });
  md.core.ruler.after('inline', 'markdown_chart_preview_blocks', (state) => {
    const { tokens } = state;
    // Compact in one pass so a document with many image blocks stays linear.
    let out = 0;
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const image = standaloneImage(state, tokens, i);
      if (image) {
        tokens[out++] = image;
        i += 2;
      } else {
        if (token.type === 'fence') fence(state, token);
        tokens[out++] = token;
      }
    }
    tokens.length = out;
  });
}

const defaults = shortcodeSyntax();
module.exports = { installSyntax };
