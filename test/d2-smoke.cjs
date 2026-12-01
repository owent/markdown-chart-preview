const assert = require('node:assert/strict');
const { Compiler } = require('../src/compiler.cjs');

(async () => {
  const compiler = new Compiler();
  const signal = new AbortController().signal;
  try {
    for (const label of ['第一份流程', '第二份流程']) {
      const result = await compiler.run(`vars: { d2-config: { layout-engine: elk } }\na: ${label}\na -> b`, signal);
      assert.ok(result.svg, result.error);
      const svg = Buffer.from(result.svg, 'base64').toString();
      assert.match(svg, /<svg[\s>]/);
      assert.ok(svg.includes(label));
    }
    const invalid = await compiler.run('a: {', signal);
    assert.match(invalid.error, /^D2:/);
    console.log(`PASS D2 WASM ELK, Chinese labels, worker reuse and local diagnostic (${JSON.stringify(process.versions)})`);
  } finally { await compiler.dispose(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
