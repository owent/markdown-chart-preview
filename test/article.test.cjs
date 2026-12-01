const assert = require('node:assert/strict');
const test = require('node:test');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const MarkdownIt = require('markdown-it');
const { installMarkup } = require('../src/markup.cjs');

const fixture = join(__dirname, 'fixtures', 'article-2602');
const files = readdirSync(fixture).filter((file) => file.startsWith('2602-test-'));
const text = readFileSync(join(fixture, '2602.md'), 'utf8');
const entries = ['image', 'fence', 'shortcode-src', 'shortcode-inline'];

test('the pinned 2602 article yields the complete 35 + 3 syntax matrix and resolves all 11 assets offline', () => {
  const md = installMarkup(new MarkdownIt(), {
    begin: () => ({}), end: () => {},
    resolve: (_, { ref, type }) => ['d2', 'plantuml'].includes(type.id) ? { svg: 'PHN2Zy8+' } : { source: readFileSync(join(fixture, ref), 'utf8') },
  });
  const tokens = md.parse(text, {});
  const matched = tokens.filter((token) => token.meta?.mcp);
  const counts = {};
  for (const { meta: { mcp }, map } of matched) {
    assert.ok(map[0] >= 0 && map[1] > map[0]);
    assert.equal(mcp.error, undefined, `Line ${map[0] + 1}`);
    const count = counts[mcp.type.id] ??= [0, 0, 0, 0];
    count[entries.indexOf(mcp.entry)]++;
  }
  assert.deepEqual(counts, {
    drawio: [1, 1, 1, 1], mermaid: [1, 1, 1, 1], excalidraw: [1, 1, 1, 1], chart: [1, 2, 1, 1],
    echarts: [1, 2, 1, 1], plotly: [1, 2, 1, 1], d2: [1, 1, 1, 1], plantuml: [1, 1, 1, 1], codeblock: [2, 0, 1, 0],
  });
  assert.deepEqual([...new Set(matched.map((token) => token.meta.mcp.ref).filter(Boolean))].sort(), files.sort());
  assert.equal(files.length, 11);

  const html = md.renderer.render(tokens, md.options, {});
  assert.equal((html.match(/data-mcp-chart=/g) ?? []).length, 5);
  assert.equal((html.match(/src="data:image\/svg\+xml;base64,/g) ?? []).length, 8);
  assert.equal((html.match(/class="mcp-block mcp-codeblock"/g) ?? []).length, 3);
  const selected = readFileSync(join(fixture, '2602-test-code.py'), 'utf8').split(/\r?\n/).slice(5, 8).join('\n');
  assert.equal(html.split(`<code class="language-python">${md.utils.escapeHtml(selected)}</code>`).length - 1, 2);
});
