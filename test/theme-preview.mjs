import assert from 'node:assert/strict';

export async function checkThemes({ open, driver, until, frameFor }) {
  await driver('theme', 'Light Modern');
  await open('chart-themes.md', 'Chart themes', [
    '```chart\n{"type":"bar","data":{"labels":["A","B"],"datasets":[{"data":[2,5],"backgroundColor":"#ff6347"}]},"options":{"animation":false}}\n```',
    '```echarts\n{"xAxis":{"type":"category","data":["North","South"]},"yAxis":{},"series":[{"type":"line","data":[2,5]}]}\n```',
    '```plotly\n{"data":[{"type":"scatter","x":[1,2],"y":[2,5]}],"layout":{"title":{"text":"Plotly theme"}}}\n```',
    '```d2\na -> b\n```',
    '```plantuml\n@startuml\nAlice -> Bob: Hello\n@enduml\n```',
    '```plantuml\n@startuml\n!theme plain\nAlice -> Bob: Plain\n@enduml\n```',
  ].join('\n\n'));

  const compiled = (frame, selector, index = 0) => frame.locator(selector).nth(index)
    .evaluate((img) => atob(img.src.split(',')[1]), undefined, { timeout: 1500 });
  const fillFor = async (frame, host, selector) => {
    const chart = frame.locator(host);
    await chart.scrollIntoViewIfNeeded();
    return chart.locator(selector).first().evaluate((el) => getComputedStyle(el).fill, undefined, { timeout: 1800 });
  };
  const plotlyFill = (frame) => fillFor(frame, '.mcp-plotly', '.gtitle');
  const echartsFill = (frame) => fillFor(frame, '.mcp-echarts', 'svg text');
  const canvasPaint = async (frame, background) => {
    const chart = frame.locator('.mcp-chart');
    await chart.scrollIntoViewIfNeeded();
    return chart.locator('canvas').evaluate((canvas, expected) => {
      if (getComputedStyle(canvas.getRootNode().host).backgroundColor !== expected) return false;
      const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === 255 && data[i + 1] === 99 && data[i + 2] === 71 && data[i + 3] === 255) return true;
      }
      return false;
    }, background, { timeout: 1500 });
  };

  const light = await until(async () => {
    const frame = await frameFor('Chart themes');
    assert.match(await compiled(frame, '.mcp-d2 > img'), /#F7F8FE/i);
    assert.match(await compiled(frame, '.mcp-plantuml > img'), /#F8FAFC/i);
    return { plotly: await plotlyFill(frame), echarts: await echartsFill(frame) };
  }, 'native light chart themes did not draw');

  await driver('theme', 'Dark Modern');
  await until(async () => {
    const frame = await frameFor('Chart themes');
    assert.match(await compiled(frame, '.mcp-d2 > img'), /#1E1E2E/i);
    assert.match(await compiled(frame, '.mcp-plantuml > img'), /#202630/i);
    const plain = await compiled(frame, '.mcp-plantuml > img', 1);
    assert.match(plain, /Plain/);
    assert.doesNotMatch(plain, /#202630/i);
    assert.notEqual(await plotlyFill(frame), light.plotly);
    assert.notEqual(await echartsFill(frame), light.echarts);
    return true;
  }, 'native dark chart themes did not draw');

  await driver('configureTheme', 'light');
  await until(async () => {
    const frame = await frameFor('Chart themes');
    assert.match(await compiled(frame, '.mcp-d2 > img'), /#F7F8FE/i);
    return canvasPaint(frame, 'rgb(248, 250, 252)');
  }, 'forced light colors or authored canvas fill did not survive the switch');

  await driver('theme', 'Light Modern');
  await driver('configureTheme', 'dark');
  await until(async () => {
    const frame = await frameFor('Chart themes');
    assert.equal(await plotlyFill(frame), 'rgb(237, 242, 248)');
    return canvasPaint(frame, 'rgb(32, 38, 48)');
  }, 'forced dark colors did not apply over a light VS Code theme');

  assert.equal(await driver('closePreviews'), 1);
  await driver('configureTheme', undefined);
  await driver('theme', undefined);
  console.log('PASS automatic and fixed chart palettes, SVG themes, and authored colors');
}
