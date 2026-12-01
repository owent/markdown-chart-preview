# 第三方声明

[English](THIRD_PARTY_NOTICES.md)

扩展的原创源码和文档采用 MIT 许可证，见 [LICENSE](LICENSE)。下列组件沿用各自的上游条款。VSIX 在 `dist/licenses` 中附带第三方声明，并在 `node_modules/@d2lang/d2` 中保留上游 D2 声明。打包后的 JavaScript 保留上游许可注释。`package-lock.json` 记录包版本及归档完整性值，`vendor/sha256.json` 固定随仓库分发的资源。

| 组件 | 随包分发的代码和资源 |
| --- | --- |
| Chart.js 4.6.2 | Chart.js 和 @kurkle/color 采用 MIT。 |
| ECharts 5.6.0 | ECharts 和 ZRender 采用 Apache-2.0。ECharts-GL、ClayGL 和 liquidfill 采用 MIT。ECharts WordCloud 采用 ISC，其包含的 WordCloud2.js 采用 MIT。打包时适配了 ClayGL 合成器以满足预览 CSP。 |
| Plotly.js 4.3.1 | Basic、cartesian、geo、gl2d、gl3d、finance 和 strict 分包采用 MIT。离线拓扑来自同一发行版，使用公有领域的 Natural Earth 数据。 [Natural Earth 使用条款](https://www.naturalearthdata.com/about/terms-of-use/) |
| draw.io | maxGraph 采用 Apache-2.0，fflate 采用 MIT。JGraph 在 diagrams.net v24.7.17 提供的基础、流程图和 BPMN 矢量模板采用 CC BY 4.0。渲染器在注册模板时跳过图像元素。 [上游模板](https://github.com/jgraph/drawio/tree/v24.7.17/src/main/webapp/stencils) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Excalidraw 0.18.1 | 导出器、React、React DOM 和 Scheduler 采用 MIT。随包附有字体声明和 OFL 全文。构建时用 OFL-1.1 的 Arimo 替代旧版 Liberation Sans 槽位的字体，并移除了上游字体 CDN 回退。 [Excalidraw 字体](https://github.com/excalidraw/excalidraw/tree/v0.18.1/packages/excalidraw/fonts) · [Arimo 及其声明](https://github.com/google/fonts/tree/903d46673260c1f4c7f7ef67f5190fb03eab5042/ofl/arimo) |
| D2.js 0.2.0 | 官方包采用 MPL-2.0，包含原版 D2 v0.10.0 WASM、Node 入口和 worker。可从固定的 D2 修订获取 MPL-2.0 源码。 [D2 源码](https://github.com/d2lang/d2/tree/b463ea5d47272f4da6e1e08012dbb15a6a4dbcde) · [D2.js 源码与构建文件](https://github.com/d2lang/d2/tree/b463ea5d47272f4da6e1e08012dbb15a6a4dbcde/d2js) |
| PlantUML | `@plantuml/mcp-js` 0.2.4 提供 MIT 版引擎。主题表包含明确采用 MIT 或 Apache-2.0 的上游主题和扩展自带的 `plain` 主题。上游主题声明列出 Brett Schwarz、Drakemor 与 Future Architect。 [引擎源码](https://github.com/plantuml/plantuml/tree/a00eddaf700c0681a642ddd11c4f95e0ade8cdc9/plantuml-mcp-js) · [主题源码](https://github.com/plantuml/plantuml/blob/a00eddaf700c0681a642ddd11c4f95e0ade8cdc9/src/main/teavm/generated/themes.js) |
| Viz.js 3.28.0 | Viz.js 和 Expat 2.8.1 采用 MIT，Graphviz 15.0.0 采用 EPL-2.0。可从 Graphviz 发行归档获取 EPL-2.0 源码。VSIX 附有上游构建溯源记录。 [Viz.js 源码与构建文件](https://github.com/mdaines/viz-js/tree/b9f689720033ec89b678cf0b151817728b6be1de) · [Graphviz 源码归档](https://gitlab.com/api/v4/projects/4207231/packages/generic/graphviz-releases/15.0.0/graphviz-15.0.0.tar.gz) · [Expat 源码](https://github.com/libexpat/libexpat/tree/R_2_8_1/expat) |
| XML 解析 | saxes 和 xmlchars 采用 ISC。 |
