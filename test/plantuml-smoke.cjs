const assert = require('node:assert/strict');
const { Compiler } = require('../src/compiler.cjs');
const { preparePlantUml } = require('../src/compile-input.cjs');

(async () => {
  const compiler = new Compiler();
  try {
    const signal = new AbortController().signal;
    const diagram = 'state "工作中" as Working\n[*] --> Working';
    const resolver = { resolve: () => ({ name: 'fragment.puml' }), text: () => diagram };
    const plain = await preparePlantUml({ name: 'state.puml' }, '@startuml\n!include fragment.puml\n@enduml', resolver);
    const themed = { ...plain, source: plain.source.replace('!theme plain', '!theme cerulean-outline') };
    const images = [];
    for (const input of [plain, themed]) {
      const result = await compiler.run(input, signal);
      assert.ok(result.svg, result.error);
      const svg = Buffer.from(result.svg, 'base64').toString();
      assert.match(svg, /工作中/);
      images.push(svg);
    }
    assert.doesNotMatch(images[0], /#2FA4E7/i);
    assert.match(images[1], /#2FA4E7/i);
    const unsupported = { ...plain, source: plain.source.replace('!theme plain', '!theme sunlust') };
    const unavailable = await compiler.run(unsupported, signal);
    assert.equal(unavailable.svg, undefined);
    assert.match(unavailable.error, /theme.*sunlust/i);
    console.log(`PASS PlantUML WASM/Viz, local include, Chinese label and theme override (Node ${process.versions.node})`);
  } finally { await compiler.dispose(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
