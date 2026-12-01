import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

async function rendererStats(browser) {
  const session = await browser.newBrowserCDPSession();
  try {
    const { processInfo } = await session.send('SystemInfo.getProcessInfo');
    const renderers = processInfo.filter((item) => item.type === 'renderer' && Number.isSafeInteger(item.id));
    const stats = { processes: renderers.length, cpuSeconds: renderers.reduce((total, item) => total + item.cpuTime, 0) };
    if (process.platform === 'win32' && renderers.length) {
      const ids = renderers.map((item) => item.id).join(',');
      const command = `Get-Process -Id ${ids} -ErrorAction SilentlyContinue | Select-Object -ExpandProperty WorkingSet64 | ConvertTo-Json -Compress`;
      const result = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', command], { timeout: 5000, windowsHide: true, encoding: 'utf8' });
      if (result.status === 0 && result.stdout.trim()) stats.aggregateRss = [].concat(JSON.parse(result.stdout)).reduce((total, bytes) => total + Number(bytes), 0);
    }
    return stats;
  } finally { await session.detach(); }
}

export async function runPressure({ workspace, driver, until, frameFor, count, browser }) {
  const dir = join(workspace, 'pressure');
  await fs.mkdir(dir);
  const duplicates = join(dir, 'duplicates.md');
  const many = join(dir, 'many.md');
  const edits = join(dir, 'edits.md');
  await fs.writeFile(join(dir, 'shared.d2'), 'a: Shared source\na -> b\n');
  await fs.writeFile(join(dir, 'large.chart.json'), ' '.repeat(1024 * 1024 + 1));
  const duplicateBlock = '![Repeated](shared.d2)\n\n';
  await fs.writeFile(duplicates, `# Pressure duplicates\n\n${duplicateBlock.repeat(100)}`);
  await fs.writeFile(many, `# Pressure distinct\n\n${Array.from({ length: 100 }, (_, n) => {
    const chain = Array.from({ length: 14 }, (_, k) => `n${n}x${k}`).join(' -> ');
    return `\`\`\`d2\n${chain}\n\`\`\`\n\n`;
  }).join('')}`);
  await fs.writeFile(edits, `# Pressure edits\n\nVERSION 0\n\n${duplicateBlock}![Oversize](large.chart.json)\n`);

  const baseline = await driver('diagnostics');
  const baselineRenderers = await rendererStats(browser);
  const started = performance.now();
  const before = await count('D2 compile');
  await driver('openStatic', duplicates, 1);
  await until(async () => {
    const current = await frameFor('Pressure duplicates');
    return await current.locator('.mcp-d2 > img').count() === 100 ? current : undefined;
  }, '100 duplicate blocks never completed');
  assert.equal(await count('D2 compile'), before + 1);
  const firstBatchMs = Math.round(performance.now() - started);

  await driver('openStatic', edits, 2);
  const editsFrame = await frameFor('Pressure edits');
  assert.equal(await editsFrame.locator('.mcp-d2 > img').count(), 1);
  assert.equal(await count('D2 compile'), before + 1);
  await driver('openStatic', many, 3);
  await driver('rapidEdit', edits, 2, 'VERSION', 20);
  await until(async () => {
    const frame = await frameFor('Pressure distinct');
    return (await frame.getByText('Preview work was deferred.', { exact: false }).count()) >= 68;
  }, '100 distinct jobs did not settle at the queue cap', 35_000);
  const finished = await frameFor('Pressure edits');
  await finished.getByText('VERSION 20', { exact: true }).waitFor({ timeout: 8000 });
  await finished.getByText('Source exceeds 1 MiB.', { exact: true }).waitFor({ timeout: 8000 });
  const allFrames = await Promise.all(['Pressure duplicates', 'Pressure distinct', 'Pressure edits'].map(frameFor));
  assert.equal(new Set(allFrames.map((frame) => frame.url())).size, 3);
  const peak = await driver('diagnostics');
  assert.ok(peak.peakActive <= 2 && peak.peakPending <= 32 && peak.peakCacheBytes <= 64 * 1024 * 1024);
  const previewHeap = await Promise.all(allFrames.map((frame) => frame.evaluate(() => performance.memory?.usedJSHeapSize ?? null)));
  const busyRenderers = await rendererStats(browser);
  console.log(`Pressure sample ${JSON.stringify({ baseline, peak, baselineRenderers, busyRenderers, previewHeap, firstBatchMs, d2Jobs: await count('D2 compile') - before })}`);
  for (const total of [64, 96, 100]) {
    await driver('command', 'markdownChartPreview.retry');
    await until(async () => {
      const frame = await frameFor('Pressure distinct');
      return await frame.locator('.mcp-d2 > img').count() >= total;
    }, `retry did not complete ${total} distinct diagrams`, 25_000);
  }
  assert.equal(await count('D2 compile'), before + 101);
  assert.equal(await driver('saveText', edits), true);
  assert.equal(await driver('closePreviews'), 3);

  for (let index = 0; index < 10; index++) {
    await driver('openStatic', duplicates, 1);
    await frameFor('Pressure duplicates');
    assert.equal(await driver('closePreviews'), 1);
    const afterClose = await driver('diagnostics');
    assert.equal(afterClose.fileWatchers, 0);
  }
  const idle = await until(async () => {
    const stats = await driver('diagnostics');
    return stats.worker === 0 && stats.pending === 0 && stats.active === 0 && stats.fileWatchers === 0 ? stats : undefined;
  }, 'worker and file watchers did not return to idle', 35_000);
  console.log(`PASS pressure: 100 repeated/100 different diagrams, 20 edits, 3 previews, oversize, 10 close cycles and idle cleanup ${JSON.stringify({ idle, renderers: await rendererStats(browser) })}`);
}
