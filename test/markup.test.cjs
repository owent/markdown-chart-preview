const assert = require('node:assert/strict');
const test = require('node:test');
const MarkdownIt = require('markdown-it');
const { installMarkup, chartConfig } = require('../src/markup.cjs');
const { imageType, relativeReference } = require('../src/diagram-types.cjs');
const { shortcodeSyntax } = require('../src/shortcodes.cjs');
const { isInside } = require('../src/files.cjs');
const { resolve } = require('node:path');

const validChart = '{"type":"bar","data":{"datasets":[{"data":[2,4]}]}}';

function preview(resolve = () => ({ svg: 'PHN2Zy8+' })) {
  const requests = [];
  const md = installMarkup(new MarkdownIt(), {
    begin: (env) => env.resourceProvider && {},
    end: () => {},
    resolve: (batch, data) => {
      if (!batch) return { error: 'No preview' };
      requests.push(data.ref);
      return resolve(data);
    },
  });
  md.core.ruler.push('source_map_data_attribute', ({ tokens }) => {
    for (const token of tokens) if (token.map && token.type !== 'inline') {
      token.attrSet('data-line', `${token.map[0]}`);
      token.attrJoin('class', 'code-line');
    }
  });
  return { md, requests };
}

test('standalone D2 image inherits line map and is replaced before the image renderer', () => {
  const { md, requests } = preview();
  const src = '# 图\n\n![替代](./%E5%9B%BE.d2?rev=2#page "标题")\n';
  const tokens = md.parse(src, {});
  assert.equal(tokens.filter((token) => token.meta?.mcp?.type.id === 'd2').length, 1);
  const first = md.renderer.render(tokens, md.options, { resourceProvider: {} });
  assert.match(first, /<div data-line="2" class="code-line mcp-block mcp-d2" title="标题" data-mcp-renderer="svg"><img alt="替代" src="data:image\/svg\+xml;base64,/);
  assert.equal(md.renderer.render(tokens, md.options, { resourceProvider: {} }), first);
  assert.deepEqual(requests, ['./图.d2', './图.d2']);
  assert.match(md.render(src), /No preview/);
  assert.equal(requests.length, 2);
});

test('normal images, ordinary fences and inline images keep the upstream markup', () => {
  const { md, requests } = preview();
  const src = '![image](x.drawio.svg?q=1#gh-dark-mode-only)\n\n![remote](https://example.com/x.d2)\n\ntext ![inline](x.d2)\n\n```markdown\n![example](x.d2)\n```\n';
  const plain = new MarkdownIt().render(src);
  assert.equal(md.render(src).replaceAll(/ data-line="\d+"/g, '').replaceAll(' class="code-line"', '').replaceAll('class="code-line ', 'class="'), plain);
  assert.deepEqual(requests, []);
});

test('Chart.js uses an escaped payload, skips extra info and contains parse errors', () => {
  const { md } = preview();
  const payload = validChart.replace('[2,4]', '["\\\" ><&"]');
  const html = md.render(`\`\`\`chartjs\n${payload}\n\`\`\`\n\n\`\`\`chart\n{broken\n\`\`\`\n\nAfter\n`);
  assert.match(html, /data-line="0" class="code-line mcp-block mcp-chart"/);
  assert.match(html, /&gt;&lt;&amp;/);
  assert.match(html, /role="alert">Chart.js source is not valid JSON\./);
  assert.match(html, /After/);
  assert.match(md.render('```chart extra\n{}\n```'), /<pre>/);
});

test('configuration rejects reserved properties and excessive data', () => {
  assert.throws(() => chartConfig(validChart.replace('{"type"', '{"__proto__":{},"type"')), /reserved/);
  assert.throws(() => chartConfig(validChart.replace('[2,4]', `[${'0,'.repeat(100_000)}0]`)), /100,000/);
  assert.throws(() => chartConfig(validChart.replace('[2,4]', '[1]').padEnd(1024 * 1024 + 1)), /1 MiB/);
});

test('D2 URL and filesystem boundaries do not widen to other schemes or sibling roots', () => {
  assert.equal(relativeReference('./图.d2?x#y'), './图.d2');
  assert.equal(relativeReference('./a%23b.d2#y'), './a#b.d2');
  for (const src of ['https://example.test/a.d2', '//host/a.d2', '/a.d2', './a%5Cb.d2', 'x%zz.d2']) assert.equal(relativeReference(src), undefined);
  assert.equal(imageType('x.d2.svg'), undefined);
  assert.ok(isInside(resolve('fixture-root'), resolve('fixture-root/figures/a.d2')));
  assert.ok(!isInside(resolve('fixture-root'), resolve('fixture-root-sibling/a.d2')));
});

test('known binary and fragment images stay native and an unknown binary falls back to the native renderer', () => {
  const { md, requests } = preview(() => ({ binary: true }));
  const text = '![binary](a.unlisted "Original")\n\n![archive](a.zip)\n\n![diagram](a.drawio.png#gh-dark-mode-only)';
  const html = md.render(text, { resourceProvider: {} });
  assert.match(html, /<p data-line="0" class="code-line"><img src="a.unlisted" alt="binary" title="Original"><\/p>/);
  assert.match(html, /src="a.zip"/);
  assert.match(html, /src="a.drawio.png#gh-dark-mode-only"/);
  assert.deepEqual(requests, ['a.unlisted']);
});

test('attribute groups keep empty alt, title and sizing while making explicit IDs unique', () => {
  const { md } = preview(() => ({ source: '{"data":[]}' }));
  const text = [
    `![](a.echarts.json '{id=foo height=auto style="aspect-ratio: 4 / 3; background-image: url(https://example.com); overflow: auto" class="宽图 valid bad@"}')`,
    '![图](a.plotly.json "Title {id=foo extensions=gl3d}")',
    '![图](b.echarts.json "{id=foo-2}")',
    '![页](a.dio "{page=3}")',
  ].join('\n\n');
  const html = md.render(text, { resourceProvider: {} });
  assert.match(html, /class="code-line 宽图 valid mcp-block mcp-echarts" id="foo" style="height: auto; aspect-ratio: 4 \/ 3; overflow: auto" aria-label=""/);
  assert.match(html, /id="foo-3" title="Title" style="height: 400px" data-mcp-extensions="gl3d" aria-label="图"/);
  assert.match(html, /id="foo-2"/);
  assert.match(html, /data-mcp-page="3"/);
  assert.doesNotMatch(html, /title=""|background-image|bad@|example.com/);
});

test('shortcode variants diagnose only their own input and preserve the next Markdown block', () => {
  const { md, requests } = preview(() => ({ source: '  first\r\n  <second>\r\nthird\r\n' }));
  const text = [
    '{{< codeblock src="a.py" lang=nohighlight from=2 to=3 >}}',
    'After standalone',
    '{{< codeblock src="b.py" />}}',
    '{{< codeblock src="c.py" >}}{{< /codeblock >}}',
    '{{< codeblock src="d.py" >}}should not be passed through{{< /codeblock >}}',
    '{{< d2 >}}',
    'After unclosed',
    '{{< chart src="bad >}}',
    'After malformed',
    '{{</* chart src="example" */>}}',
    '{{< unrelated src=a >}}',
    '```markdown\n{{< codeblock src="example.py" >}}\n```',
  ].join('\n\n');
  const html = md.render(text, { resourceProvider: {} });
  assert.match(html, /language-nohighlight">  &lt;second&gt;\nthird<\/code>/);
  assert.match(html, /Use either src or an inline body/);
  assert.match(html, /Provide src or a matching closing shortcode/);
  assert.match(html, /Shortcode opening tag must end/);
  assert.equal((html.match(/<p[^>]*>After /g) ?? []).length, 3);
  assert.match(html, /unrelated src=a/);
  assert.deepEqual(requests, ['a.py', 'b.py', 'c.py']);
});

test('reference-style syntax, list nesting and alternate Mermaid inputs share block line maps', () => {
  const { md } = preview(() => ({ source: 'flowchart TD\nA --> B' }));
  const text = '- ![flow][ref]\n\n[ref]: ./x.mermaid "{width=300}"\n\n> {{< mermaid >}}\n> flowchart TD\n> A --> B\n> {{< /mermaid >}}\n\n```mermaid\nflowchart TD\n```\n';
  const tokens = md.parse(text, {});
  const custom = tokens.filter((item) => item.type === 'mcp_block');
  assert.deepEqual(custom.map((item) => item.map), [[0, 1], [4, 8]]);
  assert.equal(tokens.filter((item) => item.type === 'fence').length, 1);
  const html = md.renderer.render(tokens, md.options, { resourceProvider: {} });
  assert.equal((html.match(/<pre class="mermaid">flowchart TD\nA --&gt; B<\/pre>/g) ?? []).length, 2);
});

test('Hugo percent tags, configurable literal delimiters, closing prefixes and aliases', () => {
  let syntax = shortcodeSyntax();
  const md = installMarkup(new MarkdownIt(), { begin: () => null, shortcodes: () => syntax });
  const hugo = `{{% chart %}}${validChart}{{% /chart %}}`;
  assert.match(md.render(hugo), /data-mcp-chart=/);
  assert.doesNotMatch(md.render('{{%/* chart */%}}example{{%/* /chart */%}}'), /data-mcp-chart=/);
  syntax = shortcodeSyntax({ delimiters: [{ open: '[[', close: ']]', endPrefix: '!' }], aliases: { my_chart: 'chart' } });
  assert.match(md.render(`[[ my_chart title="close ]] stays inside quotes" ]]${validChart}[[ !my_chart ]]`), /data-mcp-chart=/);
  assert.doesNotMatch(md.render(hugo), /data-mcp-chart=/);
  syntax = shortcodeSyntax({ delimiters: [{ open: '{%', close: '%}', endPrefix: 'end' }] });
  assert.match(md.render(`{% chart %}${validChart}{% endchart %}`), /data-mcp-chart=/);
  syntax = shortcodeSyntax({ enabled: false });
  assert.doesNotMatch(md.render(hugo), /data-mcp-chart=/);
  assert.match(md.render(`\`\`\`chart\n${validChart}\n\`\`\``), /data-mcp-chart=/);
});
