import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { openSync, closeSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium } from 'playwright-core';
import { runAdvanced } from './advanced-preview.mjs';
import { runPressure } from './pressure-preview.mjs';

const [appArg, cliArg, ...flags] = process.argv.slice(2);
if (!appArg || !cliArg || flags.some((flag) => !['--no-workspace', '--no-webgl', '--development', '--pressure', '--advanced-only', '--pressure-only', '--remote-wsl', '--screenshots'].includes(flag))) {
  throw Error('Usage: node test/vsix-smoke.mjs <Code executable> <VS Code out/cli.js> [--no-workspace] [--no-webgl] [--development] [--pressure] [--advanced-only] [--pressure-only] [--remote-wsl] [--screenshots]');
}
const noWorkspace = flags.includes('--no-workspace');
const noWebgl = flags.includes('--no-webgl');
const development = flags.includes('--development');
const pressureOnly = flags.includes('--pressure-only');
const screenshots = flags.includes('--screenshots');
const remote = flags.includes('--remote-wsl');
const remoteDistro = process.env.MARKDOWN_CHART_TEST_WSL_DISTRO;
const remoteServer = process.env.MARKDOWN_CHART_TEST_WSL_SERVER;
const remoteResolver = process.env.MARKDOWN_CHART_TEST_WSL_RESOLVER_VSIX;
if (remote && (process.platform !== 'win32' || noWorkspace || development || !remoteDistro || !remoteServer || !remoteResolver)) {
  throw Error('Remote/WSL mode requires Windows, a prepared isolated WSL server and resolver VSIX, and a workspace.');
}
const app = resolve(appArg);
const cli = resolve(cliArg);
const vsix = resolve('dist/markdown-chart-preview.vsix');
function callWsl(args) {
  const child = spawnSync('wsl.exe', ['-d', remoteDistro, '--', ...args], { timeout: 45_000, encoding: 'utf8', windowsHide: true });
  assert.equal(child.status, 0, `${child.error ?? ''} ${child.stdout} ${child.stderr}`);
  return child.stdout.trim();
}
const workDir = resolve(process.env.MARKDOWN_CHART_TEST_TMP ?? '.local');
await fs.mkdir(workDir, { recursive: true });
const root = await fs.mkdtemp(join(workDir, 'vsix-'));
const profile = join(root, 'user-data');
const extensions = join(root, 'extensions');
const wslRoot = remote ? callWsl(['mktemp', '-d', '/tmp/markdown-chart-preview-fixture.XXXXXX']) : undefined;
const wslUnc = (file) => `\\\\wsl.localhost\\${remoteDistro}${file.replaceAll('/', '\\')}`;
const fixtureRoot = remote ? wslUnc(wslRoot) : root;
const workspace = join(fixtureRoot, 'markdown');
const bridge = join(fixtureRoot, 'driver');
const remotePath = (file) => remote ? `${wslRoot}${file.slice(fixtureRoot.length).replaceAll('\\', '/')}` : file;
const remoteLogs = remote ? wslUnc(`${remoteServer}/data/logs`) : undefined;
const fixtureA = join(workspace, 'a', 'sample.md');
const fixtureB = join(workspace, 'b', 'sample.md');
const plain = join(workspace, 'plain.md');
const d2A = join(workspace, 'a', 'flow.d2');
const nd = basename(fixtureA);
const sameFile = (a, b) => process.platform === 'win32' ? a?.toLowerCase() === b.toLowerCase() : a === b;
await Promise.all([join(workspace, 'a'), join(workspace, 'b'), join(profile, 'User'), bridge].map((p) => fs.mkdir(p, { recursive: true })));
const heading = 'P0 workspace A';
const chart = '```chart\n{"type":"bar","data":{"labels":["甲","乙"],"datasets":[{"label":"数量","data":[2,5],"backgroundColor":"#ff6347"}]},"options":{"animation":false}}\n```';
const fixture = [`# ${heading}`, '', 'Original paragraph.', '', chart, '', ...Array.from({ length: 16 }, (_, i) => `Paragraph ${i}.\n`)].join('\n');
const imageLine = fixture.split('\n').length;
await fs.writeFile(fixtureA, `${fixture}\n![甲流程](./flow.d2?rev=1#test)\n\n${'Tail A\n\n'.repeat(20)}`);
await fs.writeFile(fixtureB, '# P0 workspace B\n\n![乙流程](./flow.d2)\n');
await fs.writeFile(plain, '# P0 plain Markdown\n\nNo charts.\n');
await fs.writeFile(d2A, 'a: ALPHA_D2\na -> b\n');
await fs.writeFile(join(workspace, 'b', 'flow.d2'), 'vars: { d2-config: { layout-engine: elk } }\na: BETA_D2\na -> b\n');
await fs.writeFile(join(profile, 'User', 'settings.json'), JSON.stringify({
  'update.mode': 'none', 'extensions.autoCheckUpdates': false, 'extensions.autoUpdate': false,
  'telemetry.telemetryLevel': 'off', 'workbench.startupEditor': 'none', 'window.restoreWindows': 'none',
  'markdown.preview.doubleClickToSwitchToEditor': true, 'security.workspace.trust.enabled': false,
}));

let browser;
let processHandle;
let diagnostics;
const previewConsole = [];
const findWorkbench = () => browser?.contexts().flatMap((context) => context.pages()).find((item) => item.url().includes('workbench'));
const baseArgs = ['--user-data-dir', profile, '--extensions-dir', extensions, '--shared-data-dir', join(root, 'shared-data')];
async function until(fn, label, timeout = 22_000) {
  const deadline = performance.now() + timeout;
  let lastError;
  while (performance.now() < deadline) {
    try { const value = await fn(); if (value) return value; }
    catch (error) { lastError = error; }
    await wait(150);
  }
  throw Error(`${label}${lastError ? ` (${lastError.message})` : ''}`);
}

async function driver(method, ...args) {
  if (remote && ['open', 'openStatic', 'rapidEdit', 'saveText'].includes(method)) args[0] = remotePath(args[0]);
  await fs.writeFile(join(bridge, 'request.tmp'), JSON.stringify({ method, args }));
  await fs.rename(join(bridge, 'request.tmp'), join(bridge, 'request.json'));
  const response = await until(async () => JSON.parse(await fs.readFile(join(bridge, 'response.json'), 'utf8')), `${method}: no response`);
  await fs.unlink(join(bridge, 'response.json'));
  if (response.error) throw Error(response.error);
  return response.value;
}

async function collectLogs(dir = join(profile, 'logs')) {
  const contents = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const logs = await Promise.all(contents.map(async (item) => {
    const full = join(dir, item.name);
    if (item.isDirectory()) return collectLogs(full);
    if (item.name.includes('Markdown Chart Preview') && item.name.endsWith('.log')) return fs.readFile(full, 'utf8');
    return '';
  }));
  return logs.join('\n');
}

async function readLogs() {
  if (!remote) return collectLogs();
  const sessions = (await fs.readdir(remoteLogs).catch(() => [])).filter((name) => /^\d{8}T\d{6}$/.test(name)).sort().reverse();
  for (const session of sessions) {
    const dir = join(remoteLogs, session);
    if (!await fs.stat(join(dir, 'remoteagent.log')).catch(() => undefined)) continue;
    const hosts = (await fs.readdir(dir)).filter((name) => /^exthost\d+$/.test(name));
    const host = hosts.sort((a, b) => Number(a.slice(7)) - Number(b.slice(7))).at(-1);
    return host ? collectLogs(join(dir, host)) : '';
  }
  return '';
}

try {
  console.log(`Isolation and logs: ${root}`);
  const nodeMode = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
  const engine = spawnSync(app, [resolve('test/d2-smoke.cjs')], { env: nodeMode, windowsHide: true, timeout: 25_000, encoding: 'utf8' });
  assert.equal(engine.status, 0, `${engine.error ?? ''} ${engine.stderr}`);
  assert.match(engine.stdout, /PASS D2 WASM/);
  console.log(engine.stdout.trim());
  if (!development) {
    const install = spawnSync(app, [cli, ...baseArgs, '--install-extension', remote ? remoteResolver : vsix], { env: nodeMode, windowsHide: true, timeout: 30_000, encoding: 'utf8' });
    await fs.writeFile(join(root, 'install.log'), `${install.stdout}\n${install.stderr}`);
    assert.equal(install.status, 0, `${install.error ?? ''} ${install.stderr}`);
    assert.match(install.stdout, /successfully installed/i);
  }
  const helper = join(root, 'test-driver-extension');
  await fs.mkdir(helper);
  await fs.writeFile(join(helper, 'package.json'), JSON.stringify({
    name: 'preview-test-driver', publisher: 'local', version: '0.0.1', engines: { vscode: '^1.148.0' }, main: './driver.cjs', extensionKind: ['workspace'], activationEvents: ['onStartupFinished'],
  }));
  if (remote) {
    const source = await fs.readFile(resolve('test/vscode-driver.cjs'), 'utf8');
    await fs.writeFile(join(helper, 'driver.cjs'), `process.env.MARKDOWN_CHART_TEST_DRIVER = ${JSON.stringify(remotePath(bridge))};\n${source}`);
  } else await fs.copyFile(resolve('test/vscode-driver.cjs'), join(helper, 'driver.cjs'));
  await fs.writeFile(join(helper, 'README.md'), '# Isolated preview test driver\n');
  const helperVsix = join(root, 'test-driver.vsix');
  const pack = spawnSync(process.execPath, [resolve('node_modules/@vscode/vsce/vsce'), 'package', '--no-dependencies', '--skip-license', '-o', helperVsix], { cwd: helper, windowsHide: true, timeout: 15_000, encoding: 'utf8' });
  assert.equal(pack.status, 0, `${pack.error ?? ''} ${pack.stdout} ${pack.stderr}`);
  if (remote) {
    const server = `${remoteServer}/bin/661626d0e72f97806550790a98fb87116c9db825/bin/code-server`;
    const installArgs = ['env', `VSCODE_AGENT_FOLDER=${remoteServer}`, server, '--server-data-dir', remoteServer, '--extensions-dir', `${remoteServer}/extensions`];
    const productVsix = callWsl(['wslpath', '-a', vsix.replaceAll('\\', '/')]);
    const driverVsix = callWsl(['wslpath', '-a', helperVsix.replaceAll('\\', '/')]);
    const log = [productVsix, driverVsix].map((pkg) => callWsl([...installArgs, '--install-extension', pkg, '--force']));
    assert.ok(log.every((entry) => /successfully installed/i.test(entry)), log.join('\n'));
    await fs.writeFile(join(root, 'remote-install.log'), log.join('\n'));
  } else {
    const installHelper = spawnSync(app, [cli, ...baseArgs, '--install-extension', helperVsix], { env: nodeMode, windowsHide: true, timeout: 22_000, encoding: 'utf8' });
    assert.equal(installHelper.status, 0, `${installHelper.error ?? ''} ${installHelper.stderr}`);
    assert.match(installHelper.stdout, /test-driver\.vsix.*successfully installed/i);
  }
  const output = openSync(join(root, 'electron.log'), 'a');
  const env = { ...process.env, MARKDOWN_CHART_TEST_DRIVER: bridge };
  delete env.ELECTRON_RUN_AS_NODE;
  try {
    const target = noWorkspace ? [] : remote ? ['--folder-uri', `vscode-remote://wsl+${remoteDistro}${remotePath(workspace)}`] : [workspace];
    if (development) target.unshift(`--extensionDevelopmentPath=${resolve('.')}`);
    const dnsIsolation = remote ? [] : ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'];
    processHandle = spawn(app, [...baseArgs, '--new-window', '--skip-welcome', '--skip-release-notes', '--remote-debugging-port=0', ...dnsIsolation, ...target], {
      env, windowsHide: true, stdio: ['ignore', output, output],
    });
    processHandle.on('error', (error) => { diagnostics = error; });
  } finally { closeSync(output); }
  const endpoint = await until(async () => {
    if (diagnostics || processHandle.exitCode !== null) throw diagnostics ?? Error(`GUI exited with ${processHandle.exitCode}`);
    const [port] = (await fs.readFile(join(profile, 'DevToolsActivePort'), 'utf8')).trim().split(/\r?\n/);
    return `http://127.0.0.1:${port}`;
  }, 'VS Code did not expose its isolated DevTools endpoint');
  browser = await chromium.connectOverCDP(endpoint, { timeout: 15_000 });
  const page = await until(findWorkbench, 'no workbench page');
  const context = page.context();
  const externalRequests = [];
  await context.route(/^https?:\/\//, async (route) => {
    try {
      const request = route.request();
      const url = new URL(request.url());
      if (request.frame().url().startsWith('vscode-webview:') && !url.hostname.endsWith('.vscode-resource.vscode-cdn.net')) {
        externalRequests.push(`${request.resourceType()} ${url.origin}`);
        return route.abort('blockedbyclient');
      }
    } catch { /* Service-worker requests may not own a frame. */ }
    return route.continue();
  });
  page.on('console', (item) => {
    if (item.type() !== 'error') return;
    const source = item.location().url;
    if (source.startsWith('vscode-webview:') || source.includes('/dist/web/') || /content security policy/i.test(item.text())) previewConsole.push(item.text());
  });
  async function frameFor(text) {
    return until(async () => {
      for (const frame of page.frames()) {
        if (await frame.getByRole('heading', { name: text, exact: true }).count().catch(() => 0)) return frame;
      }
    }, `preview missing ${text}`);
  }
  const chartBlock = '[data-mcp-chart]';
  const d2Block = '.mcp-d2';
  async function svgHas(text, label, frameHeading) {
    return until(async () => {
      const frame = await frameFor(frameHeading);
      return frame.locator(`${d2Block} img`).first().evaluate((img, value) => img.complete && img.naturalWidth > 0 && atob(img.src.split(',')[1]).includes(value), text, { timeout: 1100 });
    }, label);
  }
  const count = async (text) => (await readLogs()).split(text).length - 1;

  const versions = await driver('versions');
  assert.equal(versions.vscode, '1.148.0');
  assert.equal(versions.workspaceFolders, noWorkspace ? 0 : 1);
  if (remote) {
    assert.equal(versions.remoteName, 'wsl');
    assert.equal(versions.hostPlatform, 'linux');
    assert.ok(versions.installed.startsWith(`${remoteServer}/extensions/`), JSON.stringify(versions));
  } else assert.ok(development ? sameFile(versions.installed, resolve('.')) : versions.installed.toLowerCase().startsWith(extensions.toLowerCase()), JSON.stringify(versions));
  console.log(`PASS ${remote ? 'Remote/WSL workspace host' : development ? 'Extension Development Host' : 'installed VSIX'} (${JSON.stringify(versions)})`);

  if (!flags.includes('--advanced-only') && !pressureOnly && !screenshots) {

  await driver('open', plain);
  await driver('command', 'markdown.showPreviewToSide');
  const plainFrame = await frameFor('P0 plain Markdown');
  assert.match(await plainFrame.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content'), /default-src 'none'.*script-src 'nonce-/);
  assert.equal(await plainFrame.locator('script[type="module"][src*="/dist/web/preview.js"]').count(), 1);
  await wait(450);
  assert.equal(await plainFrame.evaluate(() => performance.getEntriesByType('resource').filter(({ name }) => name.includes('/dist/web/chunks/')).length), 0);
  assert.equal(await count('D2 compile'), 0);
  console.log('PASS Strict CSP and no engine load for plain Markdown');

  assert.equal(await driver('closePreviews'), 1);
  await driver('open', fixtureA);
  await driver('command', 'markdown.showLockedPreviewToSide');
  await svgHas('ALPHA_D2', 'first D2 SVG', heading);
  let frame = await frameFor(heading);
  assert.equal(await count('Preview batch refresh'), 1);
  assert.equal(await count('D2 compile'), 1);
  await frame.locator(chartBlock).scrollIntoViewIfNeeded();
  await frame.locator(`${chartBlock} canvas`).waitFor({ state: 'visible', timeout: 12_000 });
  assert.ok(await frame.locator(`${chartBlock} canvas`).evaluate((canvas) => {
    window.p0Canvas = canvas;
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i] === 255 && pixels[i + 1] === 99 && pixels[i + 2] === 71 && pixels[i + 3] > 0) return true;
    return false;
  }));
  assert.ok(await frame.evaluate(() => performance.getEntriesByType('resource').some(({ name }) => /\/dist\/web\/chunks\/chart-[A-Z0-9]+\.js/.test(name))));
  await driver('edit', 2, 'Updated paragraph without touching the chart.');
  await frame.getByText('Updated paragraph without touching the chart.').waitFor();
  assert.equal(await frame.locator(`${chartBlock} canvas`).evaluate((canvas) => canvas === window.p0Canvas), true);
  assert.equal(await count('Preview batch refresh'), 1);
  assert.equal(await count('D2 compile'), 1);
  console.log('PASS Chart.js pixels, packaged module path, canvas identity after morphdom, one cold refresh and no hot refresh');

  const sourceMap = frame.locator(`${d2Block}.code-line[data-line="${imageLine}"]`);
  assert.equal(await sourceMap.count(), 1);
  assert.ok((await sourceMap.boundingBox()).height > 0);
  await driver('reveal', imageLine - 2);
  await until(() => sourceMap.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return rect.top >= 0 && rect.top < window.innerHeight;
  }), 'source → preview scroll did not reach D2 block');
  await sourceMap.dblclick({ position: { x: 12, y: 12 } });
  await until(async () => {
    const active = await driver('active');
    assert.ok(sameFile(active?.file, remotePath(fixtureA)), `expected ${remotePath(fixtureA)}, got ${active?.file}`);
    assert.equal(active.line, imageLine);
    return true;
  }, 'preview double-click did not move source selection to D2');
  console.log('PASS D2 source-map block height, source scroll and preview double-click');

  assert.equal(basename(fixtureB), nd);
  await driver('open', fixtureB);
  assert.ok(sameFile((await driver('active')).file, remotePath(fixtureB)));
  assert.equal(await frameFor(heading), frame);
  await svgHas('ALPHA_D2', 'locked preview changed with active editor', heading);
  await fs.writeFile(d2A, 'a: ALPHA_UPDATED_D2\na -> b\n');
  await svgHas('ALPHA_UPDATED_D2', 'locked preview did not update from external edit', heading);
  await wait(650);
  assert.equal(await count('D2 compile'), 2);
  assert.equal(await count('Preview batch refresh'), 2);
  assert.deepEqual((await fs.readdir(join(workspace, 'a'))).sort(), ['flow.d2', 'sample.md']);
  await driver('command', 'markdown.showPreview');
  await svgHas('BETA_D2', 'second directory used the wrong D2 file', 'P0 workspace B');
  assert.equal(await count('D2 compile'), 3);
  assert.equal(await count('Preview batch refresh'), 3);
  assert.deepEqual(previewConsole, []);
  console.log('PASS locked/non-active document, external change, no SVG file, second directory and no preview CSP errors');
  assert.equal(await driver('closePreviews'), 2);

  const snippetDir = join(workspace, 'snippets');
  const languageSource = join(snippetDir, 'sample.py');
  const lifecycleDoc = join(workspace, 'lifecycle.md');
  await fs.mkdir(snippetDir);
  await fs.writeFile(languageSource, 'first = 1\nsecond = "<safe>"\nthird = 3\n');
  await fs.writeFile(join(snippetDir, 'payload.unlisted'), new Uint8Array([0, 0xff, 1]));
  await fs.writeFile(lifecycleDoc, '# P1 file lifecycle\n\n{{< codeblock src="snippets/sample.py" from="2" to="3" >}}\n\n![Binary](snippets/payload.unlisted)\n');
  await driver('open', lifecycleDoc);
  await driver('command', 'markdown.showLockedPreviewToSide');
  async function codeHas(expected) {
    return until(async () => {
      const code = (await frameFor('P1 file lifecycle')).locator('.mcp-codeblock pre > code');
      return await code.textContent({ timeout: 1200 }) === expected;
    }, `external code was not ${JSON.stringify(expected)}`);
  }
  await codeHas('second = "<safe>"\nthird = 3');
  frame = await frameFor('P1 file lifecycle');
  assert.ok(await frame.locator('.mcp-codeblock pre > code [class^="hljs-"]').count());
  assert.equal(await frame.locator('p > img[data-src="snippets/payload.unlisted"]').count(), 1);
  await driver('open', languageSource);
  assert.equal(await driver('edit', 1, 'second = "UNSAVED"'), true);
  await codeHas('second = "UNSAVED"\nthird = 3');
  assert.match(await fs.readFile(languageSource, 'utf8'), /<safe>/);
  assert.equal(await driver('saveActive'), true);
  await driver('command', 'workbench.action.closeActiveEditor');
  await fs.unlink(languageSource);
  await until(async () => (await frameFor('P1 file lifecycle')).getByText('Referenced file was not found.').count(), 'deleted source not reported');
  await fs.writeFile(languageSource, 'first = 1\nsecond = "RECREATED"\nthird = 3\n');
  await codeHas('second = "RECREATED"\nthird = 3');
  assert.equal(await driver('closePreviews'), 1);
  console.log(`PASS nested source, native highlighting, binary fallback, unsaved edits, deletion and recreation (${noWorkspace ? 'empty window' : 'workspace folder'})`);

  const shortcodeDoc = join(workspace, 'shortcodes.md');
  const chartJson = '{"type":"bar","data":{"labels":["one"],"datasets":[{"data":[1]}]}}';
  await fs.writeFile(shortcodeDoc, `# Configurable shortcodes\n\n{{% chart %}}${chartJson}{{% /chart %}}\n\n[[ my_chart ]]${chartJson}[[ !my_chart ]]\n`);
  await driver('open', shortcodeDoc);
  await driver('command', 'markdown.showLockedPreviewToSide');
  await until(async () => (await frameFor('Configurable shortcodes')).locator(chartBlock).count().then((count) => count === 1), 'default Hugo percent shortcode missing');
  await driver('configureShortcodes', { delimiters: [{ open: '[[', close: ']]', endPrefix: '!' }], aliases: { my_chart: 'chart' } });
  await until(async () => {
    const charts = (await frameFor('Configurable shortcodes')).locator(chartBlock);
    return await charts.count() === 1 && await charts.first().getAttribute('data-line') === '4';
  }, 'custom shortcode configuration did not refresh existing preview');
  await driver('configureShortcodes', undefined);
  assert.equal(await driver('closePreviews'), 1);
  console.log('PASS Hugo percent tags and live custom delimiter, alias and closing marker configuration');

  if (!noWorkspace) {
    const articleDir = join(workspace, 'article');
    await fs.cp(resolve('test/fixtures/article-2602'), articleDir, { recursive: true });
    await driver('open', join(articleDir, '2602.md'));
    await driver('command', 'markdown.showLockedPreviewToSide');
    const article = await until(async () => {
      const preview = await frameFor('背景');
      const compiled = await preview.locator('.mcp-d2 > img, .mcp-plantuml > img').count();
      const errors = await preview.getByRole('alert').allTextContents();
      assert.equal(compiled, 8, JSON.stringify(errors));
      return (await preview.locator('.mcp-codeblock pre > code').count() === 3) ? preview : undefined;
    }, 'compiled diagrams and code blocks missing from the article');
    if (noWebgl) assert.equal(await article.evaluate(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
        return /webgl/i.test(kind) ? null : original.call(this, kind, ...options);
      };
      return document.createElement('canvas').getContext('webgl2') === null;
    }), true);
    assert.equal(await article.locator(chartBlock).count(), 5);
    const source = await fs.readFile(join(articleDir, '2602-test-code.py'), 'utf8');
    const blocks = await article.locator('.mcp-codeblock pre > code').allTextContents();
    assert.equal(blocks[0], source.replace(/\r\n?/g, '\n'));
    assert.deepEqual(blocks.slice(1), [source, source].map((text) => text.split(/\r?\n/).slice(5, 8).join('\n')));
    await until(() => article.locator('.mermaid > svg').count().then((count) => count === 4), 'native Mermaid did not draw all four instances');
    for (const diagram of await article.locator('.mcp-d2, .mcp-plantuml').all()) {
      await diagram.scrollIntoViewIfNeeded();
      await diagram.locator('svg').first().waitFor({ state: 'visible', timeout: 5000 });
      assert.equal(await diagram.getByRole('alert').count(), 0);
    }
    const frontendErrors = [];
    let observedWebgl = 0;
    for (const [kind, total, target] of [
      ['chart', 5, 'canvas'], ['drawio', 4, 'svg text'], ['excalidraw', 4, 'svg'], ['echarts', 5, 'svg, canvas'], ['plotly', 5, '.main-svg'],
    ]) {
      const figures = await article.locator(`[data-mcp-renderer="${kind}"]`).all();
      assert.equal(figures.length, total, `missing ${kind} entries`);
      for (const [index, chart] of figures.entries()) {
        try {
          await chart.scrollIntoViewIfNeeded();
          const gl = await chart.getAttribute('data-mcp-webgl') !== null;
          if (gl && noWebgl) {
            await chart.getByText('WebGL is unavailable in this preview.', { exact: false }).waitFor({ timeout: 4500 });
            continue;
          }
          const output = gl ? 'canvas' : target;
          await chart.locator(output).first().waitFor({ state: 'visible', timeout: 4500 });
          observedWebgl = Math.max(observedWebgl, await article.evaluate(() => [...document.querySelectorAll('[data-mcp-webgl]')].filter((node) => node.shadowRoot?.querySelector('canvas')).length));
          assert.equal(await chart.getByRole('alert').count(), 0);
        } catch (error) {
          frontendErrors.push(`${kind} #${index + 1}: ${await chart.getByRole('alert').allTextContents()} ${String(error.message).slice(0, 120)}`);
        }
      }
      console.log(`Checked ${total} ${kind} entries`);
    }
    assert.deepEqual(frontendErrors, []);
    assert.ok(observedWebgl <= 2 && (noWebgl ? observedWebgl === 0 : observedWebgl >= 1));
    console.log(`Observed concurrent WebGL figures in a webview: ${observedWebgl}`);
    assert.deepEqual(previewConsole, []);
    assert.equal(await driver('closePreviews'), 1);
    console.log(`PASS pinned article: ${noWebgl ? 'local WebGL diagnostics with all remaining charts and code blocks' : '35 chart instances and 3 external code blocks'}`);
  }
  }
  if (!noWorkspace && !noWebgl && !pressureOnly && !screenshots) {
    await runAdvanced({ workspace, driver, until, frameFor, count, noWebgl });
    await driver('openThemeSettings');
    const themeSelect = page.locator('.settings-editor .setting-item-control select').filter({ has: page.locator('option', { hasText: 'Follow VS Code' }) });
    await until(async () => {
      const options = await themeSelect.locator('option').allTextContents();
      return options.some((label) => label.startsWith('Follow VS Code')) && options.includes('Light') && options.includes('Dark');
    }, 'Theme dropdown options were unavailable in Settings');
    console.log('PASS theme dropdown in VS Code Settings');
  }
  if (pressureOnly || flags.includes('--pressure')) await runPressure({ workspace, driver, until, frameFor, count, browser });
  if (screenshots) {
    const { captureGallery } = await import('./gallery-preview.mjs');
    await captureGallery({ workspace, driver, frameFor, until });
  }
  console.log(`Preview external HTTP(S) requests: ${JSON.stringify(externalRequests)}`);
  assert.deepEqual(externalRequests, []);
  await fs.writeFile(join(root, 'chart-preview.log'), await readLogs());
  await page.close();
} catch (error) {
  await fs.writeFile(join(root, 'chart-preview.log'), await readLogs());
  const workbench = findWorkbench();
  if (browser && !workbench) {
    const session = await browser.newBrowserCDPSession().catch(() => undefined);
    if (session) {
      const targets = await session.send('Target.getTargets').catch(() => undefined);
      console.error('CDP targets:', targets?.targetInfos.map(({ type, url }) => ({ type, url: url.split(/[?#]/, 1)[0] })));
      await session.detach().catch(() => {});
    }
  }
  if (!workbench) {
    const startupLog = await fs.readFile(join(root, 'electron.log'), 'utf8').catch(() => '');
    if (startupLog) console.error('Electron startup log:', startupLog.slice(-4000));
  }
  if (workbench) {
    await workbench.screenshot({ path: join(root, 'failure.png'), timeout: 3000 }).catch(() => {});
    console.error('Frames:', workbench.frames().map((frame) => frame.url()));
    console.error('Preview console:', previewConsole);
    for (const frame of workbench.frames()) {
      if (await frame.locator('[data-mcp-chart]').count().catch(() => 0)) {
        console.error('Chart diagnostic:', await frame.locator('[data-mcp-chart]').first().evaluate((node) => ({
          html: node.outerHTML, shadow: node.shadowRoot?.innerHTML, hidden: document.hidden,
          resources: performance.getEntriesByType('resource').map(({ name }) => name).filter((name) => name.includes('/dist/web/')),
        })).catch(() => {}));
      }
    }
  }
  throw error;
} finally {
  await browser?.close().catch(() => {});
  if (processHandle && processHandle.exitCode === null && !processHandle.killed) processHandle.kill();
}
