const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path').posix;
const { prepareD2, preparePlantUml } = require('../src/compile-input.cjs');
const { sanitizeSvg } = require('../src/sanitize-svg.cjs');
const { SaxesParser } = require('saxes');

function files(sources) {
  return {
    resolve(file, reference) {
      if (/^\/|:/.test(reference)) throw Error('Expected a relative file reference.');
      return { name: path.join(path.dirname(file.name), reference) };
    },
    text({ name }) {
      if (!Object.hasOwn(sources, name)) throw Error('Referenced file was not found.');
      return sources[name];
    },
    image: () => ({ value: 'data:image/png;base64,AA==' }),
  };
}

test('D2 maps imports and image assets relative to the referring source', async () => {
  const input = await prepareD2({ name: 'a/index.d2' }, '...@../lib/part.d2\na: { icon: icon.png }', files({
    'lib/part.d2': '...@./nested\nimported: PART', 'lib/nested.d2': 'nested: LINK',
  }));
  assert.equal(input.inputPath, 'a/index.d2');
  assert.deepEqual(Object.keys(input.fs), ['lib/nested.d2', 'lib/part.d2', 'a/index.d2']);
  assert.match(input.fs['a/index.d2'], /icon: "data:image\/png;base64,AA=="/);
  await assert.rejects(prepareD2({ name: 'a.d2' }, '...@a.d2', files({})), /Circular/);
});

test('PlantUML expands nested relative includes, maps source lines and preserves an authored theme', async () => {
  const source = '@startuml\n!include "blocks/one.puml"\n@enduml';
  const input = await preparePlantUml({ name: 'main.puml' }, source, files({
    'blocks/one.puml': '!theme cerulean-outline\n!include ../nested.puml',
    'nested.puml': 'Alice -> Bob: 中文',
  }));
  assert.equal(input.source, '@startuml\n!theme cerulean-outline\nAlice -> Bob: 中文\n@enduml');
  assert.deepEqual(input.origins, ['main.puml:1', 'blocks/one.puml:1', 'nested.puml:1', 'main.puml:3']);
  await assert.rejects(preparePlantUml({ name: 'main.puml' }, source, files({ 'blocks/one.puml': '!include ../main.puml' })), /blocks\/one.puml:1: circular/);
  await assert.rejects(preparePlantUml({ name: 'main.puml' }, '@startuml\n!if true\n!include part.puml\n!endif\n@enduml', files({})), /control flow/);
});

test('compiled SVG keeps fragment references, tooltips, colors and links while removing active markup', () => {
  const svg = sanitizeSvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <style>@keyframes dash{from{stroke-dashoffset:0}to{stroke-dashoffset:1}}</style><style>@import 'x.css';</style>
  <defs><marker id="m"/></defs><path marker-start="url(#m)" onclick="bad()" style="fill: red"/>
  <a xlink:href="https://example.com/" href="https://example.com/"><title>中文</title><text>图</text></a>
  <image href="https://example.com/p.png"/><image href="data:image/png;base64,AA=="/>
  <script>alert(1)</script><foreignObject/><a href="javascript:bad()"/></svg>`);
  assert.match(svg, /@keyframes dash/);
  assert.match(svg, /marker-start="url\(#m\)"/);
  assert.match(svg, /target="_blank" rel="noopener noreferrer" href="https:\/\/example.com\/"/);
  assert.match(svg, /<title>中文<\/title>/);
  assert.match(svg, /href="data:image\/png;base64,AA=="/);
  assert.doesNotMatch(svg, /@import|script|onclick|foreignObject|p\.png|javascript/);
  assert.doesNotThrow(() => new SaxesParser({ xmlns: true }).write(svg).close());
});
