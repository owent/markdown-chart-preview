import { build } from 'esbuild';
import { copyFile, cp, mkdir, readdir, readFile, rm, unlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';

await mkdir('dist/licenses', { recursive: true });
await mkdir('dist/host', { recursive: true });
const plantThemes = 'vendor/plantuml/themes.cjs';
const excalidrawFonts = resolve('node_modules/@excalidraw/excalidraw/dist/prod/chunk-K2UTITRG.js');
const originalFont = 'LiberationSans-Regular.woff2';
const replacementFont = 'Arimo.ttf';
const outputFontDir = 'dist/web/fonts/Liberation';
const hashes = JSON.parse(await readFile('vendor/sha256.json', 'utf8'));
await Promise.all(Object.entries(hashes).map(async ([file, digest]) => {
  if (createHash('sha256').update(await readFile(file)).digest('hex') !== digest) throw Error(`Vendored asset ${file} does not match its pinned SHA-256.`);
}));
const notices = {
  'chart.js.txt': 'node_modules/chart.js/LICENSE.md',
  'kurkle-color.txt': 'node_modules/@kurkle/color/LICENSE',
  'echarts.txt': 'node_modules/echarts/LICENSE',
  'echarts-notice.txt': 'node_modules/echarts/NOTICE',
  'zrender.txt': 'node_modules/zrender/LICENSE',
  'echarts-gl.txt': 'node_modules/echarts-gl/LICENSE',
  'echarts-gl-bundled.txt': 'node_modules/echarts-gl/dist/echarts-gl.min.js.LICENSE.txt',
  'claygl.txt': 'node_modules/claygl/LICENSE',
  'liquidfill.txt': 'node_modules/echarts-liquidfill/license.md',
  'wordcloud2.txt': 'vendor/licenses/wordcloud2.txt',
  'plotly.txt': 'node_modules/plotly.js-strict-dist-min/LICENSE',
  'maxgraph.txt': 'node_modules/@maxgraph/core/LICENSE',
  'fflate.txt': 'node_modules/fflate/LICENSE',
  'xmlchars.txt': 'node_modules/xmlchars/LICENSE',
  'saxes.txt': 'vendor/licenses/saxes.txt',
  'react.txt': 'node_modules/react/LICENSE',
  'react-dom.txt': 'node_modules/react-dom/LICENSE',
  'scheduler.txt': 'node_modules/scheduler/LICENSE',
  'plantuml.txt': 'node_modules/@plantuml/mcp-js/LICENSE',
  'plantuml-themes-bschwarz.txt': 'vendor/licenses/plantuml-themes-bschwarz.txt',
  'plantuml-themes-future-architect.txt': 'vendor/licenses/plantuml-themes-future-architect.txt',
  'plantuml-themes-reddress.txt': 'vendor/licenses/plantuml-themes-reddress.txt',
  'viz.txt': 'vendor/viz/LICENSE',
  'graphviz.txt': 'vendor/viz/graphviz-license.txt',
  'expat.txt': 'vendor/licenses/expat.txt',
  'viz-wasm-provenance.json': 'node_modules/@viz-js/viz/lib/provenance.json',
  'drawio-stencils.txt': 'vendor/drawio/LICENSE',
  'excalidraw.txt': 'vendor/excalidraw/LICENSE',
  'excalidraw-fonts.txt': 'vendor/excalidraw/font-notices.txt',
  'OFL-1.1.txt': 'vendor/licenses/OFL-1.1.txt',
  'arimo.txt': 'vendor/excalidraw/arimo/OFL.txt',
};
await rm(`${outputFontDir}/${originalFont}`, { force: true });
const [bundle] = await Promise.all([
  build({
    entryPoints: ['src/web/preview.js'],
    outdir: 'dist/web',
    chunkNames: 'chunks/[name]-[hash]',
    bundle: true,
    minify: true,
    splitting: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    loader: { '.xml': 'text' },
    mainFields: ['browser', 'module', 'main'],
    plugins: [{
      name: 'offline-renderer-compatibility',
      setup(bundle) {
        bundle.onResolve({ filter: /^(echarts|zrender)\/lib\// }, (args) => {
          if (args.path.endsWith('.js')) return;
          return bundle.resolve(`${args.path}.js`, { resolveDir: args.resolveDir, kind: args.kind });
        });
        bundle.onLoad({ filter: /claygl[\\/]src[\\/]createCompositor\.js$/ }, async (args) => {
          const source = await readFile(args.path, 'utf8');
          const runtimeEval = /function tryConvertExpr\(string\) \{[\s\S]*?\r?\n\}(?=\s*export default)/;
          if (!runtimeEval.test(source)) throw Error('Review ClayGL compositor compatibility for this version.');
          const interpreter = JSON.stringify(resolve('src/web/compositor-expression.js'));
          return {
            contents: `import { compositorExpression as tryConvertExpr } from ${interpreter};\n${source.replace(runtimeEval, '')}`,
            resolveDir: dirname(args.path),
          };
        });
        bundle.onResolve({ filter: /^mcp-excalidraw-fonts$/ }, () => ({ path: excalidrawFonts }));
        bundle.onLoad({ filter: /@excalidraw[\\/]excalidraw[\\/]dist[\\/]prod[\\/]chunk-K2UTITRG\.js$/ }, async (args) => {
          const source = await readFile(args.path, 'utf8');
          const fontClass = /skipInliningFonts\?\[\]:await ([\w$]+)\.generateFontFaceDeclarations/.exec(source)?.[1];
          const cdnFallback = /return ([\w$]+)\.push\(new URL\([\w$]+,[\w$]+\.ASSETS_FALLBACK_URL\)\),\1/;
          const cssFontFormat = /format\('\$\{([\w$]+)\.pop\(\)\}'\)/;
          if (!fontClass || !cdnFallback.test(source) || !source.includes(originalFont) || !cssFontFormat.test(source)) {
            throw Error('Review Excalidraw offline font integration for this version.');
          }
          const offlineSource = source.replace(cdnFallback, 'return $1').replaceAll(originalFont, replacementFont)
            .replace(cssFontFormat, (_, parts) => "format('${" + parts + ".at(-1)==='ttf'?'truetype':" + parts + ".at(-1)}')");
          return {
            contents: `${offlineSource}\nexport { ${fontClass} as offlineFonts };`,
            resolveDir: dirname(args.path),
          };
        });
      },
    }],
    legalComments: 'eof',
    metafile: true,
  }),
  ...Object.entries(notices).map(([name, file]) => copyFile(file, `dist/licenses/${name}`)),
  copyFile('node_modules/@plantuml/mcp-js/engine.js', 'dist/host/plantuml-engine.mjs'),
  copyFile(plantThemes, 'dist/host/plantuml-themes.cjs'),
  cp('node_modules/@excalidraw/excalidraw/dist/prod/fonts', 'dist/web/fonts', {
    recursive: true, filter: (path) => !path.endsWith(originalFont),
  }),
]);
await copyFile(`vendor/excalidraw/arimo/${replacementFont}`, `${outputFontDir}/${replacementFont}`);

const chunkDirectory = resolve('dist/web/chunks');
const outputs = new Set(Object.keys(bundle.metafile.outputs).map((name) => resolve(name)));
for (const entry of await readdir(chunkDirectory, { withFileTypes: true })) {
  if (!entry.isFile() || !/^.+-[A-Z0-9]{8}\.js$/.test(entry.name)) continue;
  const path = resolve(chunkDirectory, entry.name);
  if (!outputs.has(path)) await unlink(path);
}
