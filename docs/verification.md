# Verification record

[简体中文](verification.zh-CN.md)

On 2026-12-01, the native Markdown preview was tested on Windows x64 in VS Code 1.148.0 (`661626d0`, Electron 43.8.10 / Node 24.22.1) with isolated user data, shared data, and extensions directories. The test machine used a Ryzen 7 9700X with 16 logical processors. Standalone Node was 26.13.1 on Windows and 20.19.2 in Debian WSL.

## Features and release artifact

- All 35 charts and 3 external code blocks in the pinned `2602.md` passed. The test brought each chart into view and verified its output. It also checked that the two `from=6 to=8` examples show the expected text with native highlighting. The fixtures cover image references, fences, and both shortcode forms. Native preview checks include same-named files, locked previews, incremental updates, and double-click navigation.
- Additional checks cover both Hugo delimiters, live updates to the shortcode configuration, D2 imports and local icons, SVG links, changes to PlantUML includes and theme colors, page switching and zoom in compressed draw.io diagrams, Excalidraw embedded images and local fonts, light and dark themes, combined ECharts extensions, and switching among three Plotly bundle modes. Plotly geographic charts read their base maps from a bundled module.
- Cold startup passed on Windows under Strict CSP. The isolated Chromium instance rejected external DNS lookups and the preview request filter blocked external HTTP(S). The test recorded zero external preview requests. A separate test forced the WebGL API to return null in the actual preview frame. Other charts still rendered and affected charts displayed a local diagnostic.
- The VSIX archive was checked for the D2 WASM and worker, the MIT build of PlantUML and its filtered theme table, Viz.js, geographic data chunks, 233 WOFF2 fonts, and the OFL-1.1 Arimo font. It also includes a 256×256 PNG Marketplace icon, the MIT License, and third-party notices. The build and non-GUI checks can be reproduced with `npm ci`, `npm test`, `npm run package:vsix`, and `npm run test:engines`. [Build instructions](../README.md) · [Third-party notices](../THIRD_PARTY_NOTICES.md)
- The release candidate passed the full article and advanced scenarios on Windows. PlantUML rendered with `plain` and `cerulean-outline` and showed a local diagnostic for `sunlust`. Excalidraw loaded Arimo from the VSIX in its legacy font slot and rendered in both light and dark modes. The preview made zero external HTTP(S) requests.
- The first public release, 0.1.0, installed from Marketplace into isolated user data, shared data, and extension directories. Its English manifest description accompanied the original Chinese README. The public 0.2.0 package downloaded on 2026-12-01 contains an English README and both usage guides. [Marketplace listing](https://marketplace.visualstudio.com/items?itemName=owent.markdown-chart-preview)
- The extension's Markdown parser checked 17 example snippets with 53 blocks in each usage guide. The check resolved the fixture files, validated code ranges and renderer source formats, and compiled all five distinct inline D2 and PlantUML examples to SVG. The Windows installed-VSIX run with the updated smoke test passed the article and the advanced cases again, with zero external preview HTTP(S) requests. [Usage guide](usage.md)
- The Windows installed-VSIX smoke test checked the theme dropdown in VS Code Settings and switched between Light Modern, Dark Modern, and opposite fixed palettes in open previews. It checked Chart.js pixels with an authored series color, ECharts and Plotly label fills, D2 and PlantUML SVG colors, the explicit PlantUML `plain` theme, Excalidraw's light and dark SVG export, and the draw.io control colors. No chart engine loaded in plain Markdown. [Theme usage](usage.md#preview-theme)

## Screenshot capture

The gallery uses the installed VSIX in native Windows VS Code 1.148.0 with the Light Modern workbench theme. To reproduce the captures, run `node test/vsix-smoke.mjs <Code executable> <out/cli.js> --screenshots`. The test opens each example in an isolated preview, waits for the chart, and writes PNG files to `.local/gallery-preview`. [Rendering gallery](../README.md#rendering-gallery)

## Stress test

Three native previews were open at once. The first run compiled 100 identical chart blocks once. For 100 distinct blocks, it completed 32 in the first batch and processed the rest in batches with the retry command. The preview showed the final revision after 20 consecutive edits and reported the 1 MiB limit within the affected block. After ten open-and-close cycles and the worker idle period, active tasks, pending tasks, file watchers, and active workers all returned to zero. A single webview held at most two WebGL figures at once. A regression test with a stalled worker covers the per-task timeout.

| Metric | Start | Three previews open and first batch of distinct figures ready | After ten close cycles and the idle period |
| --- | ---: | ---: | ---: |
| Extension host RSS | 222 MiB | 344 MiB | 237 MiB |
| Extension host cumulative CPU time (user and system) | 1.31 s | 2.78 s | 4.11 s |
| Extension host cumulative event loop delay P99 (including cold start) | 362 ms | 268 ms | 21 ms |
| Combined RSS of isolated Electron renderers (including the workbench) | 573 MiB | 855 MiB | 609 MiB |
| Cumulative CPU time of the same renderer processes | 3.81 s | 7.10 s | 13.15 s |

The queue peaked at 32 items and the result cache at 1.60 MiB. The first batch of results for 100 identical figures arrived in about 1.69 s. The RSS figures are process-level samples at each point and include memory retained by the OS.

After adding configurable limits, the Windows VS Code 1.148.0 installed-VSIX run with `--pressure` passed the article, advanced cases, and all three previews. It reached 2 active host jobs, 32 queued jobs, and 1.60 MiB in the result cache. It rendered the 100 repeated diagrams with one compilation in 1.04 s, then processed all 100 distinct diagrams with retries. After 20 edits, the final revision was visible. Ten close cycles and the idle period reduced active and queued jobs, file watchers, and workers to zero. The preview made zero external HTTP(S) requests.

In the same run the isolated extension host sampled 392 MiB RSS before the pressure cases, 413 MiB when the first distinct batch completed, and 271 MiB after cleanup. Combined Electron renderer RSS, including the workbench, sampled 1,265 MiB, 1,632 MiB, and 1,167 MiB respectively. The initial sample followed the article and advanced cases. The configured WebGL cap of one was exercised while scrolling, including releasing and recreating canvases. The 22 unit tests and both offline engines passed on Windows Node 26.13.1 and on Debian WSL Node 20.19.2.

The concurrency build also passed all 35 article charts, three code blocks, and the live-limit and canvas cleanup cases on Linux desktop in the loopback-only namespace and on a Windows client connected to an isolated Debian WSL extension host. Both previews made zero external HTTP(S) requests.

## Platforms and test coverage

| Platform | Verification |
| --- | --- |
| Windows x64 | Standalone Node, Electron in Node mode, Extension Development Host, and installed VSIX. VS Code 1.148.0 is the declared minimum and the version tested locally. |
| Windows VS Code Remote/WSL | VS Code 1.148.0, WSL extension 1.104.7, and a Debian x64 workspace extension host (Node 24.22.1). The installed VSIX loaded from an isolated Linux extensions directory. All 35 charts, 3 external code blocks, advanced cases, and external file updates passed. The preview made zero external HTTP(S) requests. |
| Linux desktop (Debian WSLg x64) | The unit tests and both WASM engines passed on native Linux Node. The VSIX installed in Linux VS Code 1.148.0 passed the article's 35 charts and 3 code blocks, the advanced cases, and the file lifecycle checks with only loopback enabled. WebGL used SwiftShader. The preview made zero external HTTP(S) requests. |
| macOS | The `v0.3.0` job passed installation, unit tests, VSIX packaging, and both engine checks. Electron started DevTools, but VS Code reported that `1.14-main.sock` exceeded the 103-character IPC path limit and failed to listen with `EINVAL`. The workbench never opened. CI now passes a dedicated short temporary path as `MARKDOWN_CHART_TEST_TMP` for the test profile. [Tag CI log](https://github.com/owent/markdown-chart-preview/actions/runs/46618700759/job/142542438204#step:8:31) |
| VS Code for the Web | The current manifest requires a desktop or remote Node extension host. |

The Linux offline test used `unshare -Urn` to isolate networking for the desktop application and its extension host. The namespace enabled only `lo`, had no default IPv4 or IPv6 route, and could not connect to a public IP. The default graphics backend could not create a WebGL context in that environment, so six WebGL figures showed a local diagnostic. The follow-up used `--use-gl=angle --use-angle=swiftshader` for software WebGL. The launcher passed `--no-sandbox` because Electron ran as mapped UID 0 in the test user namespace. [Chromium SwiftShader documentation](https://chromium.googlesource.com/chromium/src/+/main/docs/gpu/swiftshader.md)

The locked preview timed out waiting for an external file change when the WSL workspace was on the Windows drive mounted at `/mnt/d`. A standalone Node `fs.watch` probe missed the same change on the mounted drive in both regular WSL and the offline namespace. The same operation on the Linux filesystem raised an event immediately. Linux desktop and Remote/WSL file refresh passed on the Linux filesystem.

Run `node test/vsix-smoke.mjs <Code executable> <out/cli.js>` for the GUI acceptance test. To set the isolated test location, use `MARKDOWN_CHART_TEST_TMP`. For Remote/WSL, pass `--remote-wsl` and set `MARKDOWN_CHART_TEST_WSL_DISTRO`, `MARKDOWN_CHART_TEST_WSL_SERVER`, and `MARKDOWN_CHART_TEST_WSL_RESOLVER_VSIX`. Use a dedicated copy of the Windows test client and set `serverDataFolderName` in its `product.json` to the isolated WSL server location. Its `bin/<commit>` must resolve to a matching VS Code Server. Use `server-env-setup` to point `VSCODE_AGENT_FOLDER` there. The test checks `remoteName=wsl`, the `linux` extension host platform, and the extension path inside the isolated remote extensions directory.
