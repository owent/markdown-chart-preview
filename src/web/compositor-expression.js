export function compositorExpression(text) {
  const expression = /^expr\((.*)\)$/.exec(text)?.[1].trim();
  if (expression === undefined) return;
  const vector = expression.startsWith('[') && expression.endsWith(']');
  const tokens = vector ? expression.slice(1, -1).split(',') : [expression];
  if (vector && tokens.length !== 2) throw Error('Invalid GL compositor vector.');
  const terms = tokens.map((token) => {
    const match = /^\s*(width|height)(?:\s*\*\s*(dpr|1\.0))?(?:\s*\/\s*(2|4|8|16|32))?\s*$/.exec(token);
    if (!match) throw Error('Invalid GL compositor expression.');
    return { dimension: match[1], ratio: match[2] === 'dpr', divide: Number(match[3] ?? 1) };
  });
  return (width, height, dpr) => {
    const values = terms.map(({ dimension, ratio, divide }) => (dimension === 'width' ? width : height) * (ratio ? dpr : 1) / divide);
    return vector ? values : values[0];
  };
}
