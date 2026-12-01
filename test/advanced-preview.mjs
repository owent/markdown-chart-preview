import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { checkThemes } from './theme-preview.mjs';

const pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jV08AAAAASUVORK5CYII=';

export async function runAdvanced({ workspace, driver, until, frameFor, count, noWebgl }) {
  const open = async (name, heading, body) => {
    const path = join(workspace, name);
    await fs.writeFile(path, `# ${heading}\n\n${body}\n`);
    await driver('open', path);
    await driver('command', 'markdown.showLockedPreviewToSide');
    return frameFor(heading);
  };
  const compiled = async (label, selector) => until(async () => {
    const frame = await frameFor('Local diagram dependencies');
    return frame.locator(selector).first().evaluate((img, fragment) => {
      const svg = new TextDecoder().decode(Uint8Array.from(atob(img.src.split(',')[1]), (char) => char.charCodeAt(0)));
      return svg.includes(fragment) ? svg : null;
    }, label, { timeout: 1200 });
  }, `Missing compiled label ${label}`);

  const diagrams = join(workspace, 'engine', 'diagrams');
  const fragments = join(workspace, 'engine', 'fragments');
  await fs.mkdir(diagrams, { recursive: true });
  await fs.mkdir(fragments, { recursive: true });
  await fs.writeFile(join(fragments, 'pixel.png'), Buffer.from(pixel, 'base64'));
  await fs.writeFile(join(fragments, 'label.d2'), 'localNode: LOCAL_D2_FIRST\n');
  await fs.writeFile(join(diagrams, 'main.d2'), '...@../fragments/label.d2\niconNode: { shape: image; icon: ../fragments/pixel.png }\nlocalNode.link: https://example.com/diagram\n');
  await fs.writeFile(join(fragments, 'link.puml'), 'Alice -> Bob: LOCAL_PLANT_FIRST\n');
  await fs.writeFile(join(diagrams, 'main.puml'), '@startuml\n!theme cerulean-outline\n!include ../fragments/link.puml\n@enduml\n');
  await open('dependencies.md', 'Local diagram dependencies', '![D2](engine/diagrams/main.d2)\n\n![D2 duplicate](engine/diagrams/main.d2)\n\n![PlantUML](engine/diagrams/main.puml)');
  const d2 = await compiled('LOCAL_D2_FIRST', '.mcp-d2 > img');
  assert.match(d2, /href="data:image\/png;base64,/);
  assert.match(d2, /href="https:\/\/example.com\/diagram"/);
  const plant = await compiled('LOCAL_PLANT_FIRST', '.mcp-plantuml > img');
  assert.match(plant, /#(?:2FA4E7|1B6BAE|D9EDF7|2E9DF7|187BB2)/i, 'Cerulean palette missing');
  const first = (await frameFor('Local diagram dependencies')).locator('.mcp-d2').first();
  await first.scrollIntoViewIfNeeded();
  await until(async () => {
    const link = first.locator('svg a[href="https://example.com/diagram"]');
    assert.ok(await link.count(), JSON.stringify(await first.getByRole('alert').allTextContents()));
    return true;
  }, 'D2 SVG link was not mounted');
  await Promise.all([
    fs.writeFile(join(fragments, 'label.d2'), 'localNode: LOCAL_D2_SECOND\n'),
    fs.writeFile(join(fragments, 'link.puml'), 'Alice -> Bob: LOCAL_PLANT_SECOND\n'),
  ]);
  await compiled('LOCAL_D2_SECOND', '.mcp-d2 > img');
  await compiled('LOCAL_PLANT_SECOND', '.mcp-plantuml > img');
  assert.equal(await driver('closePreviews'), 1);
  console.log('PASS D2 imports, local raster icon and safe link, PlantUML include/theme, and live dependency updates');

  const standalone = await fs.readFile('test/fixtures/article-2602/2602-test-diagram.drawio', 'utf8');
  const model = standalone.match(/<mxGraphModel\b[\s\S]*<\/mxGraphModel>/)[0];
  const compressed = deflateRawSync(encodeURIComponent(model.replace('Draw.io 测试', '压缩页面'))).toString('base64');
  const drawio = `<mxfile><diagram name="plain">${model}</diagram><diagram name="compressed">${compressed}</diagram></mxfile>`;
  const diagram = await open('drawio-pages.md', 'Compressed draw.io', `\`\`\`drawio {page=1}\n${drawio}\n\`\`\``);
  const drawing = diagram.locator('.mcp-drawio');
  await drawing.getByText('压缩页面', { exact: true }).waitFor({ timeout: 5000 });
  await drawing.getByRole('combobox', { name: 'Draw.io page' }).selectOption('0');
  await drawing.getByText('Draw.io 测试', { exact: true }).waitFor({ timeout: 5000 });
  const zoomLabel = drawing.getByText('Draw.io 测试', { exact: true });
  const labelWidth = () => zoomLabel.evaluate((node) => node.getBoundingClientRect().width);
  const before = await labelWidth();
  await drawing.getByRole('button', { name: 'Zoom in' }).click();
  await until(async () => (await labelWidth()) > before * 1.05, 'draw.io zoom did not scale rendered labels');
  await driver('configureTheme', 'dark');
  await until(async () => {
    const frame = await frameFor('Compressed draw.io');
    const button = frame.locator('.mcp-drawio[data-mcp-theme="dark"]').getByRole('button', { name: 'Zoom in' });
    return await button.evaluate((element) => getComputedStyle(element).color, undefined, { timeout: 1500 }) === 'rgb(237, 242, 248)';
  }, 'draw.io controls did not get the dark palette');
  await driver('configureTheme', undefined);
  assert.equal(await driver('closePreviews'), 1);
  console.log('PASS compressed draw.io page, initial selection, page switch and zoom');

  const advanced = await open('variants.md', 'Offline renderer extensions', [
    '```echarts {extensions="wordcloud liquidfill"}',
    '{"series":[{"type":"wordCloud","left":"0%","width":"45%","sizeRange":[12,18],"rotationRange":[0,0],"data":[{"name":"WordCloud","value":30}]},{"type":"liquidFill","center":["75%","50%"],"radius":"35%","data":[0.6]}]}',
    '```', '',
    '```plotly {extensions="geo"}',
    '{"data":[{"type":"scattergeo","lat":[35,45],"lon":[110,120],"mode":"markers"}],"layout":{"geo":{"scope":"asia","showland":true}}}',
    '```',
  ].join('\n'));
  const echarts = advanced.locator('.mcp-echarts');
  await echarts.locator('svg').first().waitFor({ state: 'visible', timeout: 7000 });
  await echarts.getByText('WordCloud', { exact: true }).waitFor({ timeout: 5000 });
  assert.ok(await echarts.locator('svg path').count() > 1);
  const geo = advanced.locator('.mcp-plotly');
  await geo.scrollIntoViewIfNeeded();
  await geo.locator('.geo .land, .geolayer .land').first().waitFor({ timeout: 8000 });
  assert.equal(await geo.getByRole('alert').count(), 0);
  assert.equal(await driver('closePreviews'), 1);
  console.log('PASS stacked ECharts wordcloud/liquidfill and single-package Plotly geo with local topology');

  const scene = JSON.parse(await fs.readFile('test/fixtures/article-2602/2602-test-diagram.excalidraw', 'utf8'));
  const label = scene.elements.find((element) => element.type === 'text');
  scene.elements.push({
    ...label, id: 'legacy-font', y: label.y + 450, fontFamily: 9, containerId: null,
    text: 'Legacy font', originalText: 'Legacy font',
  });
  scene.elements.push({
    ...scene.elements.find((element) => element.type === 'rectangle'), type: 'image', id: 'embedded-pixel',
    x: 20, y: 20, width: 55, height: 55, boundElements: [], fileId: 'pixel', scale: [1, 1], status: 'saved',
  });
  scene.files = { pixel: { id: 'pixel', mimeType: 'image/png', dataURL: `data:image/png;base64,${pixel}`, created: 1 } };
  await driver('theme', 'Light Modern');
  await open('fonts.md', 'Offline Excalidraw fonts', `\`\`\`excalidraw\n${JSON.stringify(scene)}\n\`\`\``);
  async function checkScene(theme) {
    return until(async () => {
      const frame = await frameFor('Offline Excalidraw fonts');
      if (!await frame.locator(`body.vscode-${theme}`).count()) return false;
      const svg = frame.locator('.mcp-excalidraw svg').first();
      await svg.waitFor({ state: 'visible', timeout: 2500 });
      const image = svg.locator('image').first();
      const url = await image.getAttribute('href') ?? await image.getAttribute('xlink:href');
      assert.match(url, /^data:image\/png;base64,/);
      assert.ok(await svg.locator('text').count());
      assert.equal(Boolean(await svg.getAttribute('filter')), theme === 'dark');
      assert.ok(await svg.getByText('Legacy font').count());
      assert.ok(await frame.evaluate(() => performance.getEntriesByType('resource').some(({ name }) => /\/dist\/web\/fonts\/[^?]+\.woff2/.test(name))));
      assert.ok(await frame.evaluate(() => performance.getEntriesByType('resource').some(({ name }) =>
        name.endsWith('/fonts/Liberation/Arimo.ttf'))));
      return true;
    }, `Excalidraw raster scene and local fonts did not draw in ${theme} mode`);
  }
  await checkScene('light');
  await driver('theme', 'Dark Modern');
  await checkScene('dark');
  await driver('theme', undefined);
  assert.equal(await driver('closePreviews'), 1);
  console.log('PASS Excalidraw embedded raster, packaged fonts and both VS Code theme modes');

  await checkThemes({ open, driver, until, frameFor });

  if (noWebgl) return;
  const plotly = await open('plotly-switch.md', 'Plotly bundle switch', '```plotly\n{"data":[{"type":"scatter","x":[1,2],"y":[1,3]}]}\n```\n\nPLACEHOLDER');
  const firstPlot = plotly.locator('.mcp-plotly').first();
  await firstPlot.locator('.main-svg').first().waitFor({ timeout: 6000 });
  assert.ok(await plotly.evaluate(() => performance.getEntriesByType('resource').some(({ name }) => /plotly-basic-/.test(name))));
  await driver('edit', 2, '```plotly {extensions="gl3d"}');
  await driver('edit', 3, '{"data":[{"type":"surface","z":[[1,2],[3,4]]}]}');
  await firstPlot.locator('canvas').first().waitFor({ timeout: 9000 });
  assert.ok(await plotly.evaluate(() => performance.getEntriesByType('resource').some(({ name }) => /plotly-gl3d/.test(name))));
  await driver('edit', 6, '```plotly\n{"data":[{"type":"scatter","x":[1,2],"y":[1,3]}]}\n```');
  await until(async () => (await plotly.locator('.mcp-plotly').count()) === 2, 'mixed document did not render both plot blocks');
  await firstPlot.scrollIntoViewIfNeeded();
  await firstPlot.locator('canvas').first().waitFor({ timeout: 9000 });
  assert.ok(await plotly.evaluate(() => performance.getEntriesByType('resource').some(({ name }) => /plotly-strict-/.test(name))));
  assert.equal(await driver('closePreviews'), 1);
  console.log('PASS Plotly basic, single GL3D and mixed strict bundles on one changing document');

  await driver('configureConcurrency', {
    maxConcurrentHostJobs: 1, maxQueuedHostJobs: 4, maxConcurrentPreviewRenders: 2, maxLiveWebGLCharts: 1,
  });
  const webgl = '```plotly {extensions=gl2d height=200}\n{"data":[{"type":"scattergl","x":[1,2],"y":[1,2],"mode":"markers"}]}\n```';
  const bar = '```chart {height=160}\n{"type":"bar","data":{"labels":["A","B"],"datasets":[{"data":[2,5]}]}}\n```';
  const limited = await open('concurrency.md', 'Configured render limits', [bar, webgl, webgl, 'Scroll gap.\n\n'.repeat(40), webgl].join('\n\n'));
  const charts = limited.locator('.mcp-plotly');
  const firstWebGL = charts.nth(0);
  const secondWebGL = charts.nth(1);
  const lastWebGL = charts.nth(2);
  await firstWebGL.locator('canvas').first().waitFor({ timeout: 9000 });
  await limited.locator('.mcp-chart canvas').waitFor({ timeout: 3500 });
  assert.equal(await firstWebGL.getAttribute('data-mcp-max-renders'), '2');
  assert.equal(await firstWebGL.getAttribute('data-mcp-max-webgl'), '1');
  assert.equal(await secondWebGL.locator('canvas').count(), 0);
  const host = await driver('diagnostics');
  assert.equal(host.maxActive, 1);
  assert.equal(host.maxPending, 4);
  await lastWebGL.scrollIntoViewIfNeeded();
  await lastWebGL.locator('canvas').first().waitFor({ timeout: 9000 });
  assert.equal(await firstWebGL.locator('canvas').count(), 0);
  assert.equal(await limited.locator('.mcp-chart canvas').count(), 0);
  await limited.locator('.mcp-chart').scrollIntoViewIfNeeded();
  await limited.locator('.mcp-chart canvas').waitFor({ timeout: 3500 });
  await driver('configureConcurrency');
  await until(async () => {
    const frame = await frameFor('Configured render limits');
    const node = frame.locator('.mcp-plotly').first();
    return await node.getAttribute('data-mcp-max-renders', { timeout: 1000 }) === '1' &&
      await node.getAttribute('data-mcp-max-webgl', { timeout: 1000 }) === '2';
  }, 'setting changes did not reach the open preview');
  assert.equal(await driver('closePreviews'), 1);
  console.log('PASS configured host and preview limits, one live WebGL chart, and canvas cleanup on scrolling');
}
