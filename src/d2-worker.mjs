import { parentPort } from 'node:worker_threads';
import { sanitizeSvg } from './sanitize-svg.cjs';

let d2;
let plantuml;

async function startPlantUml() {
  const { instance } = await import('@viz-js/viz');
  let viz;
  globalThis.Viz = { instance: () => (viz ??= instance()) };
  await import('../dist/host/plantuml-themes.cjs');
  return import('../dist/host/plantuml-engine.mjs');
}

async function render(input) {
  if (input.kind === 'plantuml') {
    const engine = await (plantuml ??= startPlantUml());
    const json = await new Promise((resolve) => engine.renderSvg(input.source, resolve));
    const result = JSON.parse(json);
    if (!result.valid || !result.svg) {
      const origin = input.origins?.[result.errorLineNumber - 1];
      throw Error(`${origin ? `${origin}: ` : ''}${result.errorMessage ?? 'Could not render PlantUML.'}`);
    }
    return result.svg;
  }
  if (!d2) {
    const { D2 } = await import('@d2lang/d2');
    d2 = new D2();
  }
  const request = typeof input === 'string' ? { fs: { 'index.d2': input }, inputPath: 'index.d2' } : { fs: input.fs, inputPath: input.inputPath };
  return d2.renderSVG(request);
}

parentPort.on('message', async (input) => {
  try {
    const svg = sanitizeSvg(await render(input));
    parentPort.postMessage({ svg: Buffer.from(svg, 'utf8').toString('base64') });
  } catch (error) {
    const kind = input?.kind === 'plantuml' ? 'PlantUML' : 'D2';
    parentPort.postMessage({ error: `${kind}: ${String(error.message ?? error).slice(0, 2000)}` });
  }
});
