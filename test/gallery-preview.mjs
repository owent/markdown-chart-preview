import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { join, resolve } from 'node:path';

function fence(language, source) {
  return `\`\`\`${language}\n${typeof source === 'string' ? source : JSON.stringify(source)}\n\`\`\``;
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const series = [
  { name: 'API', color: '#3878d6', values: [31, 38, 35, 51, 58, 67] },
  { name: 'Worker', color: '#0c9485', values: [21, 25, 29, 28, 36, 42] },
];
const drawio = `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>
  <mxCell id="ingest" value="Ingest" vertex="1" parent="1" style="rounded=1;fillColor=#E4EEFF;strokeColor=#5582C6;fontColor=#1A3458;fontSize=19;arcSize=18;"><mxGeometry x="36" y="24" width="132" height="62" as="geometry"/></mxCell>
  <mxCell id="queue" value="Queue" vertex="1" parent="1" style="rounded=1;fillColor=#DDF7F1;strokeColor=#369884;fontColor=#164B40;fontSize=19;arcSize=18;"><mxGeometry x="254" y="24" width="132" height="62" as="geometry"/></mxCell>
  <mxCell id="store" value="Store" vertex="1" parent="1" style="rounded=1;fillColor=#FCEFD7;strokeColor=#C89039;fontColor=#654619;fontSize=19;arcSize=18;"><mxGeometry x="472" y="24" width="132" height="62" as="geometry"/></mxCell>
  <mxCell id="e1" edge="1" parent="1" source="ingest" target="queue" style="strokeColor=#526681;strokeWidth=2;endArrow=block;"><mxGeometry relative="1" as="geometry"/></mxCell>
  <mxCell id="e2" edge="1" parent="1" source="queue" target="store" style="strokeColor=#526681;strokeWidth=2;endArrow=block;"><mxGeometry relative="1" as="geometry"/></mxCell>
</root></mxGraphModel>`;

function sketch() {
  const elements = [];
  const add = (element) => elements.push({ id: `element-${elements.length}`, seed: 100 + elements.length, roughness: 1, ...element });
  for (const [index, label] of ['Draft', 'Review', 'Ship'].entries()) {
    const x = 230 * index;
    add({ type: 'rectangle', x, y: 0, width: 156, height: 82, strokeColor: '#37536e',
      backgroundColor: ['#dbeafe', '#d9f4ef', '#fdebd1'][index], fillStyle: 'solid', strokeWidth: 2 });
    add({ type: 'text', x: x + 30, y: 25, width: 100, height: 31, text: label,
      fontFamily: 1, fontSize: 24, strokeColor: '#26354b', backgroundColor: 'transparent' });
    if (index < 2) add({ type: 'arrow', x: x + 166, y: 42, width: 54, height: 0,
      points: [[0, 0], [54, 0]], strokeColor: '#526681', strokeWidth: 2, endArrowhead: 'arrow' });
  }
  return { type: 'excalidraw', version: 2, elements, appState: {}, files: {} };
}

const terrain = Array.from({ length: 23 }, (_, y) => Array.from({ length: 23 }, (_, x) =>
  Number((4 * Math.exp(-((x - 8) ** 2 + (y - 8) ** 2) / 42) + 3 * Math.exp(-((x - 17) ** 2 + (y - 14) ** 2) / 23)).toFixed(2))));

const examples = [
  ['chartjs', 'Chart.js', 'canvas', fence('chart {width=820 height=300}', {
    type: 'bar', data: { labels: months, datasets: series.map(({ name, color, values }) => ({
      label: name, data: values, backgroundColor: color, borderRadius: 5, maxBarThickness: 34,
    })) },
    options: { animation: false, layout: { padding: 15 }, scales: { y: { beginAtZero: true, title: { display: true, text: 'Requests (thousands)' } } } },
  })],
  ['echarts', 'ECharts', 'svg', fence('echarts {width=820 height=310}', {
    animation: false, tooltip: { trigger: 'axis' }, legend: { top: 12 },
    grid: { top: 55, left: 64, right: 30, bottom: 38 },
    xAxis: { type: 'category', boundaryGap: false, data: months },
    yAxis: { type: 'value', name: 'Requests (thousands)' },
    series: series.map(({ name, color, values }) => ({ name, type: 'line', data: values,
      smooth: true, symbolSize: 7, lineStyle: { width: 3, color }, itemStyle: { color }, areaStyle: { opacity: 0.13, color } })),
  })],
  ['plotly', 'Plotly.js', 'canvas', fence('plotly {extensions=gl3d width=820 height=365}', {
    data: [{ type: 'surface', z: terrain, colorscale: 'Viridis', colorbar: { title: { text: 'Height' }, len: 0.73 } }],
    layout: { margin: { l: 6, r: 14, t: 8, b: 12 }, scene: {
      camera: { eye: { x: 1.62, y: 1.55, z: 1.0 } },
      xaxis: { title: { text: 'East' } }, yaxis: { title: { text: 'North' } }, zaxis: { title: { text: 'Height' } },
    } }, config: { displayModeBar: false },
  })],
  ['mermaid', 'Mermaid', 'svg', fence('mermaid {width=620}', `flowchart LR
    request([Request]) --> validation{Valid?}
    validation -- Yes --> delivery([Deliver])
    validation -- No --> retry([Revise])`), true],
  ['drawio', 'draw.io', 'svg', fence('drawio {width=670}', drawio)],
  ['excalidraw', 'Excalidraw', 'svg', fence('excalidraw', sketch()), true],
  ['d2', 'D2', 'svg', fence('d2', `vars: { d2-config: { layout-engine: elk; pad: 20 } }
direction: right
client: Client { style.fill: "#dbeafe" }
api: Gateway { style.fill: "#ccfbf1" }
cache: Cache { shape: cylinder; style.fill: "#fef3c7" }
db: Database { shape: cylinder; style.fill: "#e0e7ff" }
client -> api: TLS
api -> cache: Read
api -> db: SQL`), true],
  ['plantuml', 'PlantUML', 'svg', fence('plantuml', `@startuml
participant Buyer
participant "Checkout API" as API
participant "Payment Service" as Payment
Buyer -> API: Confirm order
API -> Payment: Authorize payment
Payment --> API: Approved
API --> Buyer: Order confirmation
@enduml`), true],
];

export async function captureGallery({ workspace, driver, frameFor, until }) {
  const directory = resolve('.local/gallery-preview');
  await fs.mkdir(directory, { recursive: true });
  await driver('theme', 'Light Modern');
  await driver('command', 'workbench.action.closeSidebar');
  for (const [name, heading, visual, source, cropToOutput] of examples) {
    const file = join(workspace, `gallery-${name}.md`);
    await fs.writeFile(file, `# ${heading}\n\n${source}\n`);
    await driver('openStatic', file, 1);
    const path = join(directory, `${name}.png`);
    await until(async () => {
      const frame = await frameFor(heading);
      const block = frame.locator('.mcp-block').first();
      if (!await block.count()) return;
      await block.scrollIntoViewIfNeeded({ timeout: 1200 });
      const rendered = block.locator(visual).first();
      await rendered.waitFor({ state: 'visible', timeout: 1800 });
      assert.equal(await block.getByRole('alert').count(), 0);
      await frame.evaluate(() => document.fonts.ready.then(() => undefined));
      await (cropToOutput ? rendered : block).screenshot({ path, animations: 'disabled', scale: 'css', timeout: 4500 });
      return true;
    }, `Could not capture the ${heading} preview`, 28_000);
    assert.equal(await driver('closePreviews'), 1);
    console.log(`Captured ${heading}: ${path}`);
  }
}
