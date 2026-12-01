# VS Code 原生 Markdown 图表预览扩展执行计划

[English](PLAN.md)

目标是在 VS Code 的 **Markdown: Open Preview** 和 **Open Preview to the Side** 中直接打开博客原稿。以 `2602.md` 的 **35 个图表实例、3 个外部代码实例**为首个发布验收集。D2 使用随 VSIX 分发的 WASM。默认安装一次即可离线预览，先解决多图文档的调度与刷新，再增加渲染器。

## 当前进度（2026-12-01）

本节记录当前状态。下方各阶段的实现记录保留当时的观察，历史记录中的待测项以本节为准。

| 项目 | 当前状态 | 证据或剩余工作 |
| --- | --- | --- |
| P0 原生预览闭环 | 已完成 | Windows VS Code 1.148.0 的源码宿主和成品 VSIX 均通过。锁定预览、源码定位、画布保活和冷启动缓存刷新通过。 |
| P1 文章语法、外部文件和 shortcode 配置 | 已完成 | 固定原稿 35 个图表和 3 个代码块、11 个附件。Windows 工作区和无工作区窗口通过外部文件编辑、删除与重建。Hugo 两种默认语法和用户配置实时生效通过。 |
| P2 前端六种图表 | 已完成 | Windows 全文、Strict CSP、WebGL 不可用、压缩 draw.io、本地字体、主题和 Plotly 分包切换已通过。Linux 桌面在只有回环接口的网络命名空间使用软件 WebGL，冷启动通过全文 35 个图表和 3 个代码块，预览外部 HTTP(S) 请求为 0。 |
| P3 D2 和 PlantUML | 已完成 | Windows 验证原稿八个实例、相对依赖实时更新、本地图标、主题和安全链接。独立 Windows Node、Electron Node 和 Debian WSL 原生 Node 的引擎测试通过。 |
| 三预览压力与回收 | 已完成 | Windows 三个预览、100 个重复图、100 个不同图、20 次编辑、超限和十轮开关通过。待办峰值 32，空闲后活跃任务、监听器和 worker 均回到 0。 |
| P4 工件和平台 | 工件已交付，macOS 图形验收待复跑 | Windows 桌面、Linux 离线桌面（Debian WSLg）及 Windows VS Code Remote/WSL 通过全文和进阶样例。`v0.3.0` 的 macOS 单元、打包和引擎步骤通过。VS Code 的 IPC 套接字路径超过 103 字符，工作台无法启动。CI 已改用较短的临时配置路径。 [标签 CI 日志](https://github.com/owent/markdown-chart-preview/actions/runs/46618700759/job/142542438204#step:8:31) |
| VS Code Marketplace 首次发布 | 已完成 | 已用隔离的 Windows 配置从商店成功安装首个版本 `owent.markdown-chart-preview@0.1.0`。 [商店页面](https://marketplace.visualstudio.com/items?itemName=owent.markdown-chart-preview) |
| 首次发布许可证 | 已落实 | 原创代码和文档采用 MIT。VSIX 附第三方条款、声明和 D2、Graphviz 等对应源码入口。PlantUML 使用上游 MIT 引擎，排除 GPL 主题与授权未明确的第三方主题。Excalidraw 的旧 Liberation Sans 字体替换为 OFL-1.1 Arimo。 |
| 中英文文档 | 已完成，已核对商店包 | 商店 0.2.0 包已采用英文详情页，并附中英文使用手册。VSIX 还附有中英文执行计划、验收记录和第三方声明。 [完整使用手册](docs/usage.zh-CN.md) |
| 预览主题设置 | 已完成，Windows 已验收 | 设置面板默认 Follow VS Code，也可固定 Light 或 Dark。成品 VSIX 验收覆盖三种模式的切换、图内显式配色和各渲染器的主题行为。 [主题用法](docs/usage.zh-CN.md#预览主题) |
| 渲染并发配置 | 已完成并验证 | Windows、Linux 离线桌面和 Remote/WSL 的成品 VSIX 均通过全文和设置即时更新。Windows 三预览压力测试的宿主活动任务峰值为 2、队列峰值为 32。100 个不同图经重试全部完成，关闭并空闲后任务、监听器和 worker 均归零。 [验收记录](docs/verification.zh-CN.md#压力验收) |
| 发布版本 | 0.3.0 | 新增可配置的并发上限，Chart.js 和 WebGL 图滚出视口时释放画布。用 `npm run package:vsix` 生成 VSIX。 |
| Marketplace 上传 | 0.3.0 已提交验证 | 发布者后台已接收 `v0.3.0` 的 VSIX，上传后显示 Verifying。 [发布者后台](https://marketplace.visualstudio.com/manage/publishers/owent) |

完成新的验收后更新本表及[验收记录](docs/verification.zh-CN.md)。Vega-Lite 属于后续范围。当前 PlantUML 静态相对 include 由内置引擎覆盖，外部工具安装器的触发条件尚未成立。

## 对原计划的审阅

| 原分析中的决策或假设 | 核查结果与修订 |
| --- | --- |
| 增强内置预览，发布者为 `owent`，最终交付 VSIX | 保留。插件标识拟用 `owent.markdown-chart-preview`。开发期用 Extension Development Host 联调，发布前用隔离 `--user-data-dir` 与 `--extensions-dir` 安装成品 VSIX 验收打包内容，交付 VSIX，由用户决定安装。 |
| 初步候选为 ECharts、Chart.js、Vega-Lite、D2 | 本次以文章和主题为准，纳入 Mermaid、draw.io、Excalidraw、Plotly、PlantUML 和外部代码。Vega-Lite 是旧提案中的额外引擎，排在文章兼容之后。 |
| D2 必须随包使用 WASM，npm 包名及宿主兼容待核实 | 已用官方 `@d2lang/d2@0.2.0` 的 Node 入口在本机 VS Code 的 Electron/Node 运行时生成 SVG。保留包内 worker 和配套资源，不探测或下载 D2 CLI。 |
| PlantUML 可能需要外部工具；Vega 表达式可能需要放宽 CSP | PlantUML 首选内置 headless JS + Viz.js，实测主题资源需要单独装配，本地 include 需要适配。Vega 有官方表达式解释器，列入后续验证。 |
| 后台输出只能等缓存命中或强制刷新；机器满载可能与同时渲染有关 | 已核对强制刷新会遍历预览。按文档版本合并任务，按宿主合并刷新，给缓存重读、取消和多预览设置验收条件。既往机器满载的原因未经采样，本计划直接约束本扩展能控制的工作。 |

旧决策来源是用户指定的 ZCode 项目记录 `markdown-chart-preview-extension-decisions.md`。本次核对的博客工作副本 HEAD 为 `3bfa8373`，本机 VS Code Stable 为 `1.148.0`（`661626d0`）。下文区分引擎探针实测结果与待压测的预算初值。[文章原稿](https://github.com/owent/blog-hugo/blob/3bfa83737e72d7efd5a259d85242cfc7d23d6bdc/source/post/2026/2602.md) · [主题源码](https://github.com/owent/blog-hugo/tree/3bfa83737e72d7efd5a259d85242cfc7d23d6bdc/themes/distinctionpp)

## 语法与兼容范围

每种图表都支持 Markdown 图片、本体围栏、带 `src` 的 shortcode 和内联 shortcode。下表的四个数字按这个顺序给出，是跳过说明性代码围栏后从文章原文清点的实例数。11 个不同的被引用文件均在文章目录中找到。

| 类型 | 图片后缀 | 围栏语言 | shortcode 名 | 实例数 | 必验行为 |
| --- | --- | --- | --- | --- | --- |
| draw.io | `.drawio`、`.dio` | `drawio` | `drawio` | 1 / 1 / 1 / 1 | 本地 viewer 展示 XML，覆盖未压缩和压缩页，缩放、多页切换、形状资源离线可用 |
| Mermaid | `.mermaid` | `mermaid` | `mermaid` | 1 / 1 / 1 / 1 | 普通围栏沿用内置 Mermaid；文件和 shortcode 转入同一渲染链，每个实例只绘制一次 |
| Excalidraw | `.excalidraw` | `excalidraw` | `excalidraw` | 1 / 1 / 1 / 1 | 本地导出 SVG；验证中文、透明背景、场景内嵌图片和自托管字体 |
| Chart.js | `.chart.json` | `chart`、`chartjs` | `chart` | 1 / 2 / 1 / 1 | 原文的折线、柱形、饼图或环形按各自配置绘制，保留显式颜色 |
| ECharts | `.echarts.json` | `echarts` | `echarts` | 1 / 2 / 1 / 1 | 二维函数图和 `extensions="gl"` 的三维曲面同页可见 |
| Plotly.js | `.plotly.json` | `plotly` | `plotly` | 1 / 2 / 1 / 1 | 保留 `data/layout/config`；二维 scatter 与 `gl3d` surface 同页可用 |
| D2 | `.d2` | `d2` | `d2` | 1 / 1 / 1 / 1 | 根画板、ELK、中文、相对导入和本地图、链接、tooltip、虚线动画与减少动态效果 |
| PlantUML | `.puml`、`.plantuml` | `plantuml` | `plantuml` | 1 / 1 / 1 / 1 | 单组 `@startuml` / `@enduml`，时序、组件、状态图，主题覆盖和工作区内相对 `!include` |
| 外部代码 | 其余本地相对非图片 UTF-8 文本文件 | — | `codeblock`，带 `src`（兼容单起始标签、`/>` 或空闭合标签） | 2 / 0 / 1 / 0 | 整文件或 1-based 闭区间；原文 `from=6 to=8` 恰好三行，保留缩进并转义 HTML |

**解析。** 用 markdown-it 的 `core` 规则、围栏规则和受限的 shortcode 块规则。识别图片后缀前先剥离 `?query` 与 `#fragment`；在内置 `image` 规则与 `source_map_data_attribute` 之前，将独立成段的图表和本地外部代码图片解包 `<p>` 转为块级 token 并继承 `map` 行号，避免 `<p>` 内嵌块元素产生零高度 `.code-line` 破坏滚动同步与双击定位，且不写入 `env.containingImages` 触发全目录重载监听。支持同一行的 `{{< chart src="a.chart.json" >}}{{< /chart >}}`、跨行正文、围栏 info 的 `{extensions="gl"}` 和图片标题末尾的属性组（兼容引号与非引号值）；剥离纯属性组后标题为空时不输出空 `title`。保留带空格的引号值、中文、空 alt、可见标题和 token 行号。普通图片（含 `#gh-dark-mode-only` 等片段参数及 `.drawio.svg`/`.drawio.png`）、二进制媒体文件、普通围栏、行内代码、举例用的 `markdown` 围栏、转义的 `{{</* … */>}}`、其他 Hugo shortcode 交回原规则。`codeblock` 传入非空内联正文或局部语法错误时显示在对应行；未闭合标签不得吞掉下文。

**文件与外观。** 图表后缀优先于外部代码，普通图片保持原生行为。外部代码在宿主复用 `md.options.highlight` 与 `pre > code` 结构以兼容内置 `highlight.css` 和复制按钮；`lang` / `language` 优先于主题的扩展名映射（如 `.py → python`、`.toml → ini`），支持 `lang="nohighlight"`，未知语言回退为转义源码。支持主题中适用的 `id/alt/title/width/height/max-width/max-height/class/style` 及按类型生效的 `extensions`、`page`（`drawio` 初始页，默认 `0`）、`lang/language/from/to`；同文档重复的显式 `id` 做唯一化，避免与内置预览 `morphdom` 按 `id` 移动节点冲突。校验尺寸和 class，`style` 白名单仅接受安全的展示与盒模型属性（含 `width/height/min-width/min-height/max-width/max-height/aspect-ratio/margin/overflow`）。ECharts、Plotly 未指定 `height` 时缺省为 `400px`，显式传入 `height="auto"` 时保留 `auto` 以配合 `aspect-ratio` 等样式。D2、PlantUML 按 `viewBox` 原始宽度写入 `min-width` 配合容器横向滚动，保证窄栏文字可读。保留图内配色和主题覆盖、窄屏滚动、可访问名称。默认跟随 VS Code 主题，允许用 `markdownChartPreview.theme` 固定浅色或深色。保留图内指定的渲染器样式。draw.io 使用浅色图面，翻页和缩放控件随主题更新。内置 Mermaid 使用自己的 Markdown Mermaid 主题设置。[图片与属性解析](https://github.com/owent/blog-hugo/blob/3bfa83737e72d7efd5a259d85242cfc7d23d6bdc/themes/distinctionpp/layouts/_default/_markup/render-image.html) · [代码行范围及语言映射](https://github.com/owent/blog-hugo/blob/3bfa83737e72d7efd5a259d85242cfc7d23d6bdc/themes/distinctionpp/layouts/partials/code/render.html) · [图表主题默认值](https://github.com/owent/blog-hugo/blob/3bfa83737e72d7efd5a259d85242cfc7d23d6bdc/themes/distinctionpp/layouts/partials/diagram-theme.html)

**渲染器和扩展包。** 在扩展内维护一张注册表，声明名称、入口别名、复合后缀、支持的属性、运行位置、按需加载函数和释放函数。新增类型复用同一解析、文件解析器、调度及诊断逻辑。文档中的 `extensions` 按空白分词，只选择已打包的命名能力；未知名称在该图旁提示。

- ECharts 的扩展可叠加。基础包覆盖 2D，一页取所需扩展的并集，每个模块只对同一份 ECharts 核心注册一次。主题默认定义 `gl`、`wordcloud`、`liquidfill`，分别验收；校验 ECharts 和每个插件的 peer dependencies，并用真实图检查兼容性。[主题加载器](https://github.com/owent/blog-hugo/blob/3bfa83737e72d7efd5a259d85242cfc7d23d6bdc/themes/distinctionpp/layouts/partials/after-footer.html) · [ECharts-GL 发布记录](https://github.com/ecomfe/echarts-gl/releases)
- Plotly 的预构建包共享全局对象。按文档版本先扫描声明，纯默认图用 basic，只有一种扩展且无默认图用兼容的单包，多种扩展或混合默认图用同版本、通过严格 CSP 的覆盖包。候选 strict 包含 `scatter` 和 `surface`。主题名为 `cartesian/geo/gl3d/gl2d/mapbox/finance`。核查时 strict 为 4.3.1，独立 mapbox 包仍为 3.7.0；实施时对照所选版本的 trace 清单，`geo` 静态拓扑资源改为本地模块注入（免 `fetch`），而依赖远程瓦片或 `blob:` worker 的 `mapbox`/`maplibre` 在 Strict CSP 与离线模式下受限，未通过的能力在兼容表中单列。禁止混装主版本；编辑触发升级时清理旧实例并重绘。[Plotly 官方分包与 trace 清单](https://github.com/plotly/plotly.js/blob/master/dist/README.md) · [mapbox 包元数据](https://registry.npmjs.org/plotly.js-mapbox-dist-min/latest)

## 原生预览中的数据流

1. **宿主同步解析。** 通过 `markdown.markdownItPlugins` 暴露 `extendMarkdownIt(md)` 并返回同一实例，通过 `markdown.previewScripts`（声明 `type: "module"`）和 `markdown.previewStyles` 贡献本地入口。解析阶段只产生 token；实际 render 阶段读取文档上下文。VS Code 1.148.0 在 tokenize 时的 `env.currentDocument` 为空，render 文档时提供 URI，且仅真实预览同时提供 `env.resourceProvider`（区别于无预览的 `markdown.api.render`）。把它隔离在适配层，缺失 URI 时内联内容仍可用，文件引用给出明确提示；预览 `<base href>` 指向当前文档目录，扩展自身资源统一经 `import.meta.url` 或 `resourceProvider.asWebviewUri` 解析。预览可锁定到非活动文件，绝不能以活动编辑器猜测基准目录。保留原生滚动同步和双击定位。[公开扩展接口](https://code.visualstudio.com/api/extension-guides/markdown-extension) · [本机版本的 Markdown 引擎](https://github.com/microsoft/vscode/blob/661626d0e72f97806550790a98fb87116c9db825/extensions/markdown-language-features/src/markdownEngine.ts)
2. **宿主异步读文件与编译。** 同步 renderer 命中缓存就输出内容，未命中只登记任务并输出有尺寸的占位。外部文件在宿主通过文档 URI 和 `workspace.fs` 解析；优先使用对应已打开文档的未保存文本。内联依赖相对文章，外部依赖相对被引用的文件。保留 URI scheme/authority，限定当前工作区根；单文件模式以文章目录为界，处理符号链接和多根工作区。记录实际读取的依赖与反向索引；依赖编辑、删除、重建要使相应结果失效。仅在 `env.currentDocument` 与 `env.resourceProvider` 同时存在的真实预览渲染时启动后台工作，首次命中重型图块才按需拉起编译 worker。
3. **预览脚本只负责显示与交互。** VS Code 1.148.0 原生预览的 Strict CSP 为 `default-src 'none'`，`script-src` 仅含 `'nonce-…'`（ES module 入口的动态 `import()` 继承模块图 nonce），`connect-src/worker-src/frame-src` 均为 `'none'`，`img-src` 允许 `'self' ${cspSource} https: data:`（不含 `blob:`），`style-src/font-src` 允许 `${cspSource}`、`data:` 与 `https:`。因 `https:` 图像/字体未被 CSP 拦截，必须断网冷启动验证零外部请求；因 `connect-src` 为 `'none'`，预览内禁止任何 `fetch`/`XMLHttpRequest`（含本地资源与 `data:` URI），文件内容由宿主内联传入，静态形状与地理数据打入 JS 模块，字体由 `previewStyles` 的 `@font-face` 或 `data:` 提供。无自定义图表的普通文档不加载任何重型前端引擎。注意 `media/index.js` 在派发 `vscode.markdown.updateContent` **之前**先执行 `morphdom`，逐节点比对除 `open` 和 `data-line` 外的全部属性与 light-DOM 子节点：外层挂载容器须保持属性与 light-DOM 子树不变，运行时状态存入 `WeakMap`，优先在 `ShadowRoot` 内挂载画布与局部样式（对依赖文档级样式的引擎实测 `adoptedStyleSheets` 或受控重挂），避免编辑无关段落时清空现存 Canvas/WebGL 实例。没有给贡献脚本使用的通用私有消息通道，设计无需获取预览面板或更改安全设置。[严格 CSP 与脚本装载](https://github.com/microsoft/vscode/blob/661626d0e72f97806550790a98fb87116c9db825/extensions/markdown-language-features/src/preview/documentRenderer.ts) · [增量 DOM 更新](https://github.com/microsoft/vscode/blob/661626d0e72f97806550790a98fb87116c9db825/extensions/markdown-language-features/preview-src/index.ts)
4. **合并结果回传。** Host 缓存按文档版本成批发布结果。优先让自然编辑更新读取已完成结果；静止文档仍有待显示的结果时，等本批完成或超时，合并调用一次 `markdown.preview.refresh`。该命令会清理 token 缓存，遍历动态和静态预览并请求整页重载。多个预览共用刷新协调器，纯缓存命中、相同错误、已取消版本均不再次触发。满队列或超预算项进入稳定的延后状态，提供手动重试；避免刷新重新入队的循环。把双预览位置、焦点、Plotly 交互状态和重绘次数作为首轮实机检查。[刷新命令](https://github.com/microsoft/vscode/blob/661626d0e72f97806550790a98fb87116c9db825/extensions/markdown-language-features/src/commands/refreshPreview.ts) · [遍历预览](https://github.com/microsoft/vscode/blob/661626d0e72f97806550790a98fb87116c9db825/extensions/markdown-language-features/src/preview/previewManager.ts) · [整页重载条件](https://github.com/microsoft/vscode/blob/661626d0e72f97806550790a98fb87116c9db825/extensions/markdown-language-features/src/preview/preview.ts)

## 离线渲染与工具选择

| 引擎 | 首选实现 | 上线前需要处理的差异 |
| --- | --- | --- |
| Mermaid | 普通围栏继续使用 VS Code 自带的渲染器。将文件与 shortcode 的已解析内容输出为干净的内层 `<pre class="mermaid">` 节点（不绑定固定用户 `id`，由外层无状态容器承载尺寸属性） | 宿主用 `extensions.getExtension('vscode.mermaid-markdown-features')`、预览用 `#markdown-mermaid` 检测内置扩展启用状态；验证自定义语言与 `morphdom` 二次更新不丢失源码和缩放状态。关闭时保留源码并给出启用提示；无需引用 VS Code 安装目录里的私有 chunk。[内置实现](https://github.com/microsoft/vscode/blob/661626d0e72f97806550790a98fb87116c9db825/extensions/mermaid-markdown-features/src/markdownMermaid/markdownIt.ts) |
| Chart.js、ECharts、Plotly | 本地按需加载；DOM、Canvas、WebGL 留在原生预览 | 输入采用纯 JSON。实测 3D 交互、无 GPU 时的局部错误、resize、离屏释放和离线字体/地理数据。 |
| draw.io、Excalidraw | 随包的只读 viewer、`exportToSvg` 和所需静态资源 | draw.io 直接传入 `xml` 字符串并预注册本地 stencil JS（避免 `url: "data:..."` 和动态 stencil 触发 `XHR` 被 `connect-src 'none'` 拦截）；Excalidraw 禁用运行时字体 `fetch`，改由样式表 `@font-face` 或内联模块提供字体。校验压缩页展开大小、资源许可证、嵌入图片及断网零外部请求。[draw.io 嵌入说明](https://github.com/jgraph/drawio/wiki/Embedding) · [Excalidraw 导出接口](https://docs.excalidraw.com/docs/@excalidraw/excalidraw/api/utils/export) |
| D2 | 每个宿主至多一个活跃重型编译作业，按需启动并复用官方包的 Node worker，用有界文件映射传递 `.d2` 导入 | 保留 `dist/node-esm/index.js` 旁的 `worker.js` 和包实际引用的资源；核验本地相对图片图标（`icon`）在 WASM 编译或输出 SVG `<image>` 中的安全 `data:` / `asWebviewUri` 映射。用两个独立的同源图测试 SVG ID、引用和 CSS；嵌入时为实例隔离命名空间或加前缀，并保留安全链接、tooltip 与动画。[D2.js 官方接口](https://github.com/d2lang/d2/tree/master/d2js/js) |
| PlantUML | 隔离 worker 中使用官方 TeaVM headless 引擎、Viz.js 及同版本主题表，直接调用引擎函数。每个引擎串行复用 | 锁定来源并校验分发文件、许可证和导出函数。为工作区相对 include 验证可控的虚拟文件接口；若需在宿主展开，限定可证明等价的本地语法，覆盖嵌套、相对基准、循环、变更和错误行，其他形式明确诊断。源文件未指定 `!theme` 时使用预览的明暗配色。仍可显式选择 `plain`。[上游 headless 实现](https://github.com/plantuml/plantuml/tree/a00eddaf700c0681a642ddd11c4f95e0ade8cdc9/plantuml-mcp-js) · [对应主题表](https://github.com/plantuml/plantuml/blob/a00eddaf700c0681a642ddd11c4f95e0ade8cdc9/src/main/teavm/generated/themes.js) |
| 后续 Vega-Lite | 先将 spec 编译到 Vega，启用 AST，向 View 注入 `vega-interpreter`，限制资源 loader | 独立验证筛选、表达式、交互和 Strict CSP 后列入能力表。首版文章的验收无需它。[Vega-Lite 编译](https://vega.github.io/vega-lite/usage/compile.html) · [Vega CSP 解释器](https://vega.github.io/vega/usage/interpreter/) |

**实测记录（2026-11-30，Windows x64）。** 在临时目录提取锁定的 npm 包，直接运行独立 Node 26.13.1，并用本机 VS Code 的 `Code.exe` 以 `ELECTRON_RUN_AS_NODE=1` 复核关键路径（Node 24.22.1 / Electron 43.8.10）。这些是引擎测试，Extension Development Host 和成品 VSIX 仍待验收。

- D2 0.2.0 的 `renderSVG` 渲染了文章的外部 ELK 文件、围栏、内联 shortcode 源码，以及一个通过 `fs/inputPath` 导入的双文件样例。外部图的 SVG 含中文、原链接、tooltip 和虚线偏移动画。VS Code 运行时复核了 ELK 文件与导入，再调用 `dispose()`。
- 取 `@plantuml/mcp-js@0.2.4` 内的 `engine.js`，向 `globalThis.Viz` 提供 `@viz-js/viz@3.28.0` 的实例。文章的中文时序图和组件图返回有效 SVG。该包没有 `themes.js`，缺失时即便引擎返回成功，文内主题也会被忽略。载入对应上游提交的主题表后，状态图的 `cerulean-outline` 产生了区别于 `plain` 的蓝色调色板。另建同目录片段测试 `!include`，结果为 `cannot include example-fragment.puml`。产品测试须断言图的内容和颜色。

**仅在内置路径无法覆盖必要功能时引入工具。** 触发条件是有具体失败用例，例如 PlantUML 的本地 include 语义无法保真。先提供受信任用户设置中的兼容工具，再提供用户主动执行的“获取/更新工具”命令。首次打开文章、普通刷新和 D2 都不触发工具下载。

- 安装器读取官方 stable release 元数据（含 tag、draft、prerelease、asset 名和 digest），必要时遍历稳定版本寻找最新兼容版本。按实际运行工具的扩展宿主 `platform/arch`、Linux ABI 与引擎能力选择精确匹配的包；Remote SSH/WSL 以远端为准。区分平台二进制与通用 JAR，后者先检测所需 Java 和布局能力。示例快照中 PlantUML v1.2026.10 有 Linux amd64/arm64、macOS arm64、Windows amd64 原生产物，不能据此推断 Windows arm64 或 macOS x64 也存在。[GitHub Releases API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release) · [实查的 PlantUML 发布页](https://github.com/plantuml/plantuml/releases/tag/v1.2026.10)
- 每个版本/目标单次下载，设大小和超时限制。在扩展 `globalStorageUri` 内暂存，校验官方 SHA-256 或可信签名，限制解包路径和体积，运行版本/样例自检后原子切换。对离线、限流、摘要缺失或错误、平台缺包、下载中断保留现有可用版本，报告具体原因。覆盖伪造元数据夹具和至少一个真实支持目标的安装验收。

## 并发、内存与信任边界

下列数值为压力验收采用的默认值。测试后在计划旁记录机器、基线、实测峰值和调整依据。

| 控制对象 | 初值及作用域 | 达到上限后的行为 |
| --- | --- | --- |
| 编译、读取和待办 | 每个扩展宿主默认 2 个活动源文件任务和 32 个待执行任务。D2 与 PlantUML 共用活动上限中的一个编译槽。文档编辑防抖 250 ms | 同键合并，按文档轮转。过期任务取消后在清理结束时释放槽位。队列满时延后任务，供重试分批处理 |
| 缓存与工件 | 宿主结果 LRU 同时限制 64 MiB 和 128 项；源文件 1 MiB、单 SVG 输出 4 MiB、每个渲染请求及其递归依赖合计 8 MiB | 在读取、展开、解析、输出各阶段分别计量，超限局部提示；对错误也按版本短暂去重。缓存键含源码、基准 URI、依赖版本、选项、引擎版本及相关主题 |
| worker 与执行时间 | 单个重型作业 10 s，空闲 30 s 后释放引擎；配置切换或宿主退出时清理 | 到时终止执行单元并回收子 worker，丢弃过期返回。单独记录 WASM/原生内存和宿主 RSS；JS 堆限制和 Promise 超时都不能强制限制这些内存 |
| 每个预览的 UI | 单个 webview 默认允许 1 个绘制任务和 2 个活跃 WebGL 图。限制像素面积、设备像素比、点数、场景元素及解压尺寸 | 每轮事件循环最多启动一个可见图块。释放滚出视口或隐藏预览中的 Chart.js 画布和 WebGL 图，并保留其布局高度 |
| 文档更新与退出 | 静止版本每批结果最多请求一次全局刷新；默认整篇文章的后台工作合为一批 | 以文档版本和就绪签名去重。刷新不延长旧任务生命周期；调用 Chart.destroy、ECharts.dispose、Plotly.purge，断开 observer、清理定时器与子树引用（Strict CSP 下不使用 `blob:` URL） |

宿主队列覆盖该宿主服务的多个文档和预览。预览脚本的 UI 配额适用于本扩展管理的单个 webview；委托给内置 Mermaid 的绘制由 VS Code 调度，要单测长文与频繁编辑。两个窗口或远程宿主各有自己的预算。宿主无法通过公开接口获得图块的视口位置，重型任务靠有界批次与队列控制，视口调度用于预览侧绘图。

将同一个外部图的读取、依赖解析与编译串成一个作业，整批完成后再刷新。达到内存上限的同一代结果使用延后标记，避免驱逐缓存后又因刷新重复编译。依赖监听器按 URI 复用；仅关闭预览时 Markdown 文档可能仍打开，应根据空闲期限回收无活动引用的 watcher，并在再次渲染时重新校验。首轮预检可从 DPR 2、单画布 4 百万像素、单图 10 万个数据点或 5 千个场景元素、递归依赖最多 32 个文件和 8 层开始，按引擎特性调整并记录实测代价。

未受信任工作区只启用经过验证的内联安全子集。外部进程、下载、跨文件读取及配置中的可执行路径受 Workspace Trust 约束。文件访问统一校验规范化路径、scheme/authority、根边界和符号链接；对不能可靠验证边界的 provider 收窄能力。严格解析 JSON/XML，把嵌入的外链图片、字体、地图等也计入离线检查。清理 SVG 的脚本、事件和危险 URI，对允许的本地引用、片段 ID、渐变、marker、CSS 与可访问性关系做一致重写。验证重复图和错误图相邻时互不影响。[VS Code Workspace Trust](https://code.visualstudio.com/api/extension-guides/workspace-trust)

## 实施顺序与退出条件

| 阶段 | 交付 | 通过条件 |
| --- | --- | --- |
| P0 原生预览闭环 | 最小的可打包扩展，接一张内联 Chart.js 和一张外部 D2；覆盖 Strict CSP、ES module 分块、`morphdom` 保活、宿主队列、缓存、批量刷新 | 隔离 `--user-data-dir` 与 `--extensions-dir` 安装成品 VSIX 后从原生预览打开；两个目录的同名文件、锁定预览和活动编辑器各自解析正确。编辑无关段落不销毁现存 Chart.js 画布；改 D2 文件后同一预览显示新内容，工作区不生成 SVG。冷启动只合并刷新一次，热命中不刷新，纯文本 Markdown 不加载图表引擎。验证真实 VSIX 的 worker、分块、`import.meta.url` 资源路径，以及独立图片块的行号滚动同步与双击定位；据实确定最低 `engines.vscode` |
| P1 文章语法与文件 | 统一 token、属性解析、外部文件解析及代码行范围；从固定版原稿和 11 个资源制备离线 fixture，CI 可独立运行 | 清点为上表 35 + 3；相对路径、嵌套目录、未保存编辑、删除后重建、无工作区窗口、纯 `{...}` 图片标题、显式 `height="auto"`、重复显式 `id`、带 `?query`/`#fragment` 的普通图片及二进制非图片文件各有测试。普通 Markdown、引用式图片、列表、代码示例和源行定位无回归 |
| P2 前端图表 | 接入六种前端引擎、扩展名注册表、主题与实例释放 | 原文章六种前端图表的四种入口逐格通过；另测 ECharts 扩展叠加、Plotly 默认、单扩展和混合扩展文档之间切换、压缩 draw.io、字体加载、禁用 WebGL、明暗主题。断开外网冷开文档，检查网络日志和图形内容 |
| P3 宿主编译 | 完成 D2 与 PlantUML 的依赖跟踪、合并缓存、SVG 清理、样式和必要的 include 适配 | 原文章两种引擎的八个实例；另测相对导入和本地图、PlantUML 本地 include 改动、中文、主题覆盖和重复 SVG ID。错误只影响本块。仅在有未覆盖用例时执行可选工具方案及安装器测试 |
| P4 资源与发布 | 打包 `owent.markdown-chart-preview` 的 VSIX，附使用说明、离线支持矩阵、第三方 notices 和测试结果 | 锁定依赖，检查 VSIX 中实际文件及体积。干净宿主离线跑整篇文章、最低支持版本和当前版本。桌面 Windows、macOS、Linux 以及 Remote/WSL 分别记实测状态；浏览器版能力单列。最终交付 VSIX |

**压力验收。** 固定输入为原文章、100 个重复块、100 个不同重图、连续 20 次编辑、同时打开 3 个预览、超限输入及单个超时任务。记录宿主与 webview 的 CPU/RSS、事件循环延迟、缓存字节、活跃 worker/GL 实例、刷新次数和首屏耗时。断言并发及队列从未越限、重复键只编译一次、最终显示最后版本、错误不触发重试风暴。压测前后做 10 轮打开/关闭比较；空闲宽限后活动作业、图实例与 watcher 回到基线，缓存留在预算内。分开记录操作系统保留的内存与仍被引用的对象。通过这些检查后再上调并发或扩展默认缓存。

### P0 实现记录（2026-12-01）

- 实现 `chart` / `chartjs` 的 JSON 围栏及独立的本地 `.d2` 图片。Chart.js 进入视口才载入分块，画布及尺寸监听属于该 webview。D2 由宿主读取，使用随包的 WASM，结果经 `data:` 图片显示，避免把 SVG 文档的脚本、链接和外部资源带入预览 DOM。D2 图内交互、相对导入和本地图标留到 P3，shortcode、外部代码和文章夹具留到 P1。
- P0 按宿主串行执行读取和 D2 编译，最多 32 个待执行作业，缓存上限为 128 项和 64 MiB。每次编译上限 10 秒，worker 空闲 30 秒后释放。按图的内容哈希去重文件系统通知，按批合并全局刷新。暂未测三预览压力、关闭其中一页时的 watcher 回收、冷启动资源峰值和物理断网。
- 验证入口为 `npm test`、`npm run test:d2`、`npm run package:vsix` 和 `node test/vsix-smoke.mjs <Code.exe> <out/cli.js>`。VSIX 冒烟脚本记录安装、宿主与浏览器日志到 `.local/vsix-*`，不使用日常扩展或用户数据目录。它先跑 VS Code Electron 的 Node 模式，再用实际安装的 VSIX 检查 Strict CSP、Chart.js 像素与画布保活、源码定位、锁定预览、同名文件和刷新次数。测试给 Chromium 配置外网 DNS 拒绝规则，这不等同于操作系统断网。
- 验收目标为 Windows x64 VS Code `1.148.0`（`661626d0`，Electron `43.8.10` / Node `24.22.1`），manifest 最低版本设为 `1.148.0`。未在更旧版本、其他操作系统、Remote/WSL、浏览器版或源码 Extension Development Host 中验收。

### P1 实现记录（2026-12-01）

- 统一处理图表的图片、围栏和两种 shortcode，以及外部代码的图片与 shortcode。解析器保留源行、可见标题、空 `alt` 和受限样式，同文档显式 ID 发生冲突时加数字后缀。ECharts 和 Plotly 缺省高度是 `400px`，显式 `auto` 优先。
- Chart.js、D2 和 Mermaid 的四种入口接入预览，普通 Mermaid 围栏继续走内置扩展。外部代码复用宿主高亮和 `pre > code` 结构。其余五种图表识别语法和文件，当前显示渲染器提示，渲染工作在 P2、P3。
- `npm test` 从固定提交导出的 [2602 离线夹具](test/fixtures/article-2602/README.zh-CN.md) 读取原稿及全部 11 个资源，断言矩阵共 35 个图表和 3 个代码块。原稿中的两种 `from=6 to=8` 写法都对应源文件的同三行。VSIX 冒烟脚本支持正常工作区和 `--no-workspace` 两种窗口。

### P2 至 P4 实现记录（2026-12-01）

- 默认 Hugo shortcode 识别角括号和百分号两种标签。用户设置 `markdownChartPreview.shortcodes` 可定义字面定界符、闭合前缀、名称别名以及是否启用。配置变更使原生 Markdown 预览重新解析。
- Chart.js、ECharts、Plotly、draw.io 和 Excalidraw 使用共享的可见区队列和独立 Shadow DOM。Mermaid 由 VS Code 内置扩展绘制。ECharts 插件复用同一份 5.6.0 核心，ClayGL 的尺寸表达式交给固定语法解释器。Plotly 4.3.1 从默认、单扩展和混合文档选择分包，18 份地理底图通过模块注入。draw.io 用 maxGraph 查看压缩或未压缩页面，并随包提供基础、流程图和 BPMN 模板。Excalidraw 使用本地字体文件。
- D2 和 PlantUML 共用宿主编译 worker，宿主将根文件与间接依赖的内容一并计入缓存键。D2 使用官方虚拟文件映射和本地栅格图标。PlantUML 的静态相对 include 支持嵌套和源码定位，文内主题优先。SVG 在 worker 清理，到预览时在 Shadow DOM 隔离 ID 并保留安全链接。当前读取和编译在宿主串行执行，队列按文档交替取样。
- 首个交付版本为 `owent.markdown-chart-preview` 0.1.0。外部资源版本由 `package-lock.json` 和 `vendor/sha256.json` 固定。 [验收记录](docs/verification.zh-CN.md)
