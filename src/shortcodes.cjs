const { shortcodeTypes } = require('./diagram-types.cjs');

const hugoDelimiters = [{ open: '{{<', close: '>}}' }, { open: '{{%', close: '%}}' }];
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const validDelimiter = (text) => typeof text === 'string' && /^[!#%&()*+,./:;<=>?@[\]^_`{|}~$-]{1,24}$/.test(text);

function shortcodeSyntax(config = {}) {
  const types = new Map(shortcodeTypes);
  for (const [name, target] of Object.entries(config.aliases ?? {})) {
    const type = shortcodeTypes.get(typeof target === 'string' ? target.toLowerCase() : '');
    if (type && /^[a-z][a-z0-9_-]{0,47}$/i.test(name)) types.set(name.toLowerCase(), type);
  }
  const configured = Array.isArray(config.delimiters) ? config.delimiters : hugoDelimiters;
  const delimiters = configured.slice(0, 8).flatMap((item) => {
    if (!validDelimiter(item?.open) || !validDelimiter(item?.close)) return [];
    const { open, close } = item;
    const endPrefix = item.endPrefix ?? '/';
    if (typeof endPrefix !== 'string' || !/^[a-z0-9!#%&()*+,./:;<=>?@[\]^_`{|}~$-]{1,24}$/i.test(endPrefix)) return [];
    const opening = new RegExp(`^${escapeRegExp(open)}\\s*([a-z][a-z0-9_-]*)(?=\\s|/|${escapeRegExp(close)}|$)`, 'i');
    return [{ open, close, endPrefix, opening }];
  }).sort((left, right) => right.open.length - left.open.length);
  function start(line) {
    if (config.enabled === false) return;
    for (const delimiter of delimiters) {
      const match = delimiter.opening.exec(line);
      const name = match?.[1].toLowerCase();
      if (types.has(name)) return { type: types.get(name), name, length: match[0].length, delimiter };
    }
  }
  return { start };
}

function closingExpression({ name, delimiter }) {
  return `${escapeRegExp(delimiter.open)}\\s*${escapeRegExp(delimiter.endPrefix)}${name}\\s*${escapeRegExp(delimiter.close)}`;
}

module.exports = { shortcodeSyntax, closingExpression };
