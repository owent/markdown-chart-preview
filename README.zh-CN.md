# Markdown Chart Preview

[English](README.md)

在 VS Code 内置 Markdown 预览中绘制图表和显示外部代码。打开 Markdown 后运行 `Markdown: Open Preview` 或 `Markdown: Open Preview to the Side`。支持 VS Code `1.148.0` 起的桌面扩展宿主。

[从 VS Code Marketplace 安装](https://marketplace.visualstudio.com/items?itemName=owent.markdown-chart-preview) · [渲染效果](#渲染效果) · [完整使用手册](docs/usage.zh-CN.md)

````markdown
```chart
{"type":"bar","data":{"labels":["甲","乙"],"datasets":[{"label":"数量","data":[2,5]}]}}
```

![流程图][flow]

[flow]: ./flow.d2

{{< codeblock src="./example.py" from="6" to="8" >}}
````

## 渲染效果

以下截图来自 VS Code 1.148.0 原生 Markdown 预览，使用已安装的 VSIX 和默认的 Follow VS Code 模式。点击图片可以查看原尺寸。

### Chart.js

[![按月份比较 API 和 Worker 请求量的分组柱状图](images/previews/chartjs.png)](images/previews/chartjs.png)

### ECharts

[![带半透明填充的两条请求量平滑曲线](images/previews/echarts.png)](images/previews/echarts.png)

### Plotly.js

[![从斜上方查看的交互式三维地形曲面](images/previews/plotly.png)](images/previews/plotly.png)

### Mermaid

[![包含通过和要求修改两条分支的请求校验流程图](images/previews/mermaid.png)](images/previews/mermaid.png)

### draw.io

[![带预览控件的采集、排队与存储流程图](images/previews/drawio.png)](images/previews/drawio.png)

### Excalidraw

[![从起草、审阅到交付的手绘流程图](images/previews/excalidraw.png)](images/previews/excalidraw.png)

### D2

[![客户端通过 API 网关访问缓存与数据库的架构图](images/previews/d2.png)](images/previews/d2.png)

### PlantUML

[![下单及支付授权的时序图](images/previews/plantuml.png)](images/previews/plantuml.png)

## 预览主题

在 **设置** 中搜索 `markdownChartPreview.theme`。默认的 **Follow VS Code** 随原生预览切换明暗，也可选 **Light** 或 **Dark** 固定图表主题。设置即时应用到已打开的预览。 [主题选项和各渲染器行为](docs/usage.zh-CN.md#预览主题)

## 自定义 shortcode

默认识别 Hugo 的 `{{< … >}}` 和 `{{% … %}}`。两种标签都以纯文本读取图表正文。用户 `settings.json` 可配置 `markdownChartPreview.shortcodes`，`aliases` 将新名称映射到已有渲染器，`delimiters` 定义开关标签的字面定界符和闭合前缀。修改后已打开的预览会刷新。下例保留两种 Hugo 格式，同时支持 `[[ plot … ]] … [[ !plot ]]`。

```json
{
  "markdownChartPreview.shortcodes": {
    "enabled": true,
    "delimiters": [
      { "open": "{{<", "close": ">}}" },
      { "open": "{{%", "close": "%}}" },
      { "open": "[[", "close": "]]", "endPrefix": "!" }
    ],
    "aliases": { "plot": "plotly", "snippet": "codeblock" }
  }
}
```

默认闭合前缀为 `/`。`enabled: false` 关闭 shortcode，图片和围栏继续工作。别名可映射到 `chart`、`d2`、`drawio`、`echarts`、`excalidraw`、`mermaid`、`plantuml`、`plotly` 或 `codeblock`。

## 离线能力

| 类型 | 随包提供的能力 |
| --- | --- |
| Chart.js | 纯 JSON 的折线、柱形、饼图等内置类型 |
| Mermaid | 使用 VS Code 内置 Mermaid 绘制，保留编辑器的主题设置 |
| ECharts | 2D、`gl`、`wordcloud`、`liquidfill`。WebGL 图要求预览支持 WebGL。 |
| Plotly | `cartesian`、`geo`、`gl3d`、`gl2d`、`finance`。本地地理底图随包分发，瓦片地图在离线模式显示诊断。 |
| draw.io | 普通与压缩 XML、多页切换、缩放、基础图形和随包的基础、流程图、BPMN 模板 |
| Excalidraw | SVG 导出、本地字体和嵌入的栅格图片 |
| D2 | 随包 WASM、相对 `.d2` 导入、本地栅格图标、SVG 链接与动画 |
| PlantUML | 随包 MIT 版无头引擎、Viz.js、内置 `plain` 和授权明确的上游主题。未打包主题会显示局部诊断。静态相对 `!include` 支持嵌套，外网 include 和需要预处理控制流执行的 include 显示诊断。 |
| 外部代码 | VS Code 原生高亮、`lang` / `language` 和从 1 开始的闭区间 `from` / `to` |

相对路径以当前预览的 Markdown 文件为基准。已信任工作区允许访问同一工作区根下的文件，单文件窗口以文章目录为界。D2、PlantUML 的间接依赖以引用它的源文件为基准。保存或编辑已打开的依赖会更新预览。任务延后或读取失败后，可运行 `Markdown Chart Preview: Retry Sources`。

## 渲染并发

可在扩展设置中控制源文件任务、预览绘制及 WebGL 图表数量。 [渲染并发](docs/usage.zh-CN.md#渲染并发)

## 构建

执行 `npm ci`、`npm test` 和 `npm run package:vsix`，制品位于 `dist/markdown-chart-preview.vsix`。`npm run test:engines` 验证 D2 和 PlantUML 的实际输出。原生预览验收使用 `node test/vsix-smoke.mjs <Code.exe> <out/cli.js>`，可加 `--no-workspace`、`--no-webgl`、`--development` 或 `--pressure`。 [验收记录](docs/verification.zh-CN.md) · [执行计划](PLAN.zh-CN.md) · [第三方声明](THIRD_PARTY_NOTICES.zh-CN.md)

扩展的原创代码和文档采用 MIT。随包分发的第三方组件沿用其原有许可证。 [MIT 许可证](LICENSE) · [第三方许可证与源码](THIRD_PARTY_NOTICES.zh-CN.md)
