# 使用手册

[English](usage.md) · [项目 README](../README.zh-CN.md)

## 安装并打开预览

使用 VS Code 1.148.0 或更新的桌面版。在扩展视图中安装发布者为 `owent` 的 **Markdown Chart Preview**。如需从文件安装，运行 **Extensions: Install from VSIX…** 并选择 VSIX。也可以使用下面的命令。 [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=owent.markdown-chart-preview)

```sh
code --install-extension owent.markdown-chart-preview
code --install-extension ./dist/markdown-chart-preview.vsix
```

打开 Markdown 文件后运行 **Markdown: Open Preview** 或 **Markdown: Open Preview to the Side**。滚动到图块所在区域即可绘制。可以锁定预览，在切换编辑器时保留当前文档。独立成段的图表引用也支持原生的源码滚动同步和双击定位。

若要一次试用所有渲染器，可在已信任的工作区中打开固定的文章样例 `2602.md`。下文引用 `2602-test-*` 文件的示例应放在同一目录。样例包含 35 个图表、3 个外部代码块和全部 11 个引用文件。也可以把任意渲染器示例中的行内源码保存为对应后缀的文件，再修改引用路径。 [源码仓库中的文章样例](https://github.com/owent/markdown-chart-preview/tree/main/test/fixtures/article-2602)

## 输入形式

每种图表都支持四种写法。内联源码可用代码围栏或成对 shortcode，外部文件可用独立 Markdown 图片或带 `src` 的 shortcode。下文为每种渲染器给出四种写法，任选一种即可。普通图片语法和引用式图片语法都要将图表单独放在一个段落中。

| 渲染器 | 文件后缀 | 围栏语言 | Shortcode 名称 |
| --- | --- | --- | --- |
| Chart.js | `.chart.json` | `chart`、`chartjs` | `chart` |
| ECharts | `.echarts.json` | `echarts` | `echarts` |
| Plotly.js | `.plotly.json` | `plotly` | `plotly` |
| Mermaid | `.mermaid` | `mermaid` | `mermaid` |
| draw.io | `.drawio`、`.dio` | `drawio` | `drawio` |
| Excalidraw | `.excalidraw` | `excalidraw` | `excalidraw` |
| D2 | `.d2` | `d2` | `d2` |
| PlantUML | `.puml`、`.plantuml` | `plantuml` | `plantuml` |

```markdown
![流程图][flow]

[flow]: ./2602-test-diagram.d2
```

Shortcode 属性中的含空格路径要加引号。Markdown 图片可用 `<./my charts/sales.chart.json>` 这样的尖括号路径，也可把空格编码成 `%20`。识别引用并解析文件时会忽略 URL 的查询串和片段。`.png`、`.svg`、`.drawio.png` 等普通图片沿用 VS Code 原生行为。

## Hugo shortcode 与语法自定义

默认支持 `{{< … >}}` 和 `{{% … %}}`。起始标签应写在 Markdown 块的开头，两种写法都将正文交给对应渲染器。闭合标签可以单独一行，也可以写在同一行末尾，应使用相同名称及定界符。引用文件时支持单个起始标签、自闭合标签或正文为空的成对标签。`src` 与正文二选一。

```markdown
{{% d2 src="./2602-test-diagram.d2" %}}

{{< d2 src="./2602-test-diagram.d2" />}}

{{< d2 src="./2602-test-diagram.d2" >}}{{< /d2 >}}

{{< d2 >}}a -> b{{< /d2 >}}
```

未知名称和 `{{</* d2 */>}}` 等 Hugo 注释形式保持原生 Markdown 行为。如需展示 shortcode 源码，请使用 `markdown` 围栏。

运行 **Preferences: Open User Settings (JSON)**，设置应用级配置 `markdownChartPreview.shortcodes`。修改后已打开的预览会重新解析。最多可配置 8 对字面定界符，开关定界符各由 1–24 个标点组成。闭合前缀由 1–24 个字母、数字或支持的标点组成，默认为 `/`。别名以 ASCII 字母开头，可包含字母、数字、下划线和连字符，最多 48 个字符。别名和渲染器名称不区分大小写，Settings 中可以查看所有可选目标。

```json
{
  "markdownChartPreview.shortcodes": {
    "enabled": true,
    "delimiters": [
      { "open": "{{<", "close": ">}}" },
      { "open": "{{%", "close": "%}}" },
      { "open": "[[", "close": "]]", "endPrefix": "!" }
    ],
    "aliases": { "flow": "d2", "snippet": "codeblock" }
  }
}
```

```markdown
[[ flow ]]
a -> b
[[ !flow ]]

[[ snippet src="./2602-test-code.py" from="6" to="8" ]]
```

定界符数组会替换默认列表。仍需使用 Hugo 时应保留这两项。可设 `"markdownChartPreview.shortcodes": { "enabled": false }` 关闭 shortcode，围栏和图片仍可使用。

## 预览主题

在 **设置** 中搜索 `markdownChartPreview.theme`，从下拉菜单选择主题。更改后，已打开的预览也会更新。

| 设置面板选项 | JSON 值 | 效果 |
| --- | --- | --- |
| Follow VS Code | `"vscode"` | 默认。随当前 VS Code 配色切换明暗，图表标签和网格线尽量使用原生颜色。 |
| Light | `"light"` | 固定为浅色图表背景和深色标签。 |
| Dark | `"dark"` | 固定为深色图表背景和浅色标签。 |

| 渲染器 | 主题行为 |
| --- | --- |
| Chart.js、ECharts、Plotly | 根据预览主题设置标签和图表背景的默认值。图内显式配色和 Plotly 模板优先。 |
| D2 | 浅色使用内置中性配色，深色使用 Dark Mauve。源码指定的非默认主题、调色板覆盖和 `dark-theme-id` 优先。 |
| PlantUML | 随预览选用现代浅色或深色配色。图内的 `!theme` 优先，用 `!theme plain` 可选回原来的白底配色。 |
| Excalidraw | 使用 Excalidraw 原生的明暗导出模式，文档中显式设置的 `appState.exportWithDarkMode` 优先。 |
| draw.io | 翻页和缩放控件随主题更新。图面使用浅色底板，以保留原有线条、文字和填充色的可读性。 |
| Mermaid | 使用 VS Code 内置的主题设置 `markdown-mermaid.lightModeTheme` 和 `markdown-mermaid.darkModeTheme`，两者默认均为 `vscode`。 |

## 属性与尺寸

Shortcode 属性直接写 `name=value`。围栏属性放在语言名后的 `{…}` 中，图片属性放在引号标题末尾的 `{…}` 中。属性值可不加引号，也可用单引号或双引号。含空格的值应加引号，例如 `extensions="wordcloud liquidfill"`。

```markdown
![销量](./2602-test-chart.chart.json "销量 {id=sales width=90% max-width=720}")

{{< chart src="./2602-test-chart.chart.json" title="销量" width="90%" >}}
```

| 属性 | 适用范围 | 含义 |
| --- | --- | --- |
| `id` | 所有渲染块 | HTML ID。同一文档中重复的显式 ID 会加唯一后缀。 |
| `alt`、`title` | 所有渲染块 | 可访问说明和悬停提示。图片标签提供默认替代文本，图片属性组之前的文本作为标题。 |
| `class` | 所有渲染块 | 用空格分隔 CSS 类名，仅应用合法的类名。 |
| `width`、`height`、`min-width`、`min-height`、`max-width`、`max-height` | 所有渲染块 | CSS 长度，纯数字按像素计算。支持 `px`、`em`、`rem`、`ex`、`ch`、`vw`、`vh`、`vmin`、`vmax`、`%`，以及 `auto`、`min-content`、`max-content`、`fit-content`。 |
| `style` | 所有渲染块 | 允许上述尺寸属性、`aspect-ratio`、`margin` 及四个方向的 margin 属性、`overflow`、`overflow-x` 和 `overflow-y`。其他声明会被忽略。`style` 中有效的尺寸声明优先。 |
| `extensions` | ECharts、Plotly | 用空格分隔渲染选项。各渲染器的说明列有可选值。 |
| `page` | draw.io | 从 0 开始的初始页码，默认为 `0`。 |
| `src` | 图表和代码 shortcode | 相对于 Markdown 文档的本地源文件。 |
| `lang` 或 `language`、`from`、`to` | 外部代码 | 高亮语言覆盖和从 1 开始的闭区间。 |

ECharts 和 Plotly 的默认高度为 `400px`。需要按宽高比布局时显式指定 `height=auto`，并设置 `style="aspect-ratio: 16 / 9"`。Plotly 会适配预览容器，`layout.width` 和 `layout.height` 会被忽略。无属性的 Mermaid 围栏沿用内置渲染器。如需指定本扩展的块属性，可添加围栏属性组。

## 渲染器示例


### Chart.js

![按月份比较 API 和 Worker 请求量的分组柱状图](../images/previews/chartjs.png)

输入严格 JSON，包含受支持的 `type` 和 `data.datasets` 数组。每个数据集需要 `data` 数组，也可单独覆盖 `type`。支持 `bar`、`bubble`、`doughnut`、`line`、`pie`、`polarArea`、`radar` 和 `scatter`。`options.plugins.legend` 等内置选项可以使用 JSON 值。预览不执行 JavaScript 回调和自定义插件代码。

````markdown
![Chart.js](./2602-test-chart.chart.json)

{{< chart src="./2602-test-chart.chart.json" >}}

```chartjs
{
  "type": "bar",
  "data": {
    "labels": ["A", "B"],
    "datasets": [{ "label": "Requests", "data": [2, 5] }]
  }
}
```

{{% chart %}}
{
  "type": "bar",
  "data": {
    "labels": ["A", "B"],
    "datasets": [{ "label": "Requests", "data": [2, 5] }]
  }
}
{{% /chart %}}
````

### ECharts

![带半透明填充的两条请求量平滑曲线](../images/previews/echarts.png)

输入严格 JSON 格式的 ECharts option 对象。受支持的 3D 和 GL 系列会加载 `gl`，`wordCloud` 系列会加载 `wordcloud`，`liquidFill` 系列会加载 `liquidfill`。也可以用 `extensions="wordcloud liquidfill"` 等属性显式加载。选项须能用 JSON 表达，图片符号和纹理使用内嵌位图数据 URL。

````markdown
![ECharts](./2602-test-echarts-sin.echarts.json)

{{< echarts src="./2602-test-echarts-sin.echarts.json" >}}

```echarts
{
  "xAxis": { "type": "category", "data": ["A", "B"] },
  "yAxis": { "type": "value" },
  "series": [{ "type": "line", "data": [2, 5] }]
}
```

{{% echarts %}}
{
  "xAxis": { "type": "category", "data": ["A", "B"] },
  "yAxis": { "type": "value" },
  "series": [{ "type": "line", "data": [2, 5] }]
}
{{% /echarts %}}
````

````markdown
![ECharts 3D](./2602-test-echarts-3d.echarts.json "3D {extensions=gl}")

```echarts {extensions="wordcloud liquidfill" height=auto style="aspect-ratio: 16 / 9"}
{
  "series": [
    {
      "type": "wordCloud", "left": "0%", "width": "45%",
      "sizeRange": [12, 18], "rotationRange": [0, 0],
      "data": [{ "name": "WordCloud", "value": 30 }]
    },
    {
      "type": "liquidFill", "center": ["75%", "50%"],
      "radius": "35%", "data": [0.6]
    }
  ]
}
```
````

### Plotly.js

![从斜上方查看的交互式三维地形曲面](../images/previews/plotly.png)

输入严格 JSON，包含 `data` 数组，可附加 `layout` 和 `config`。基础包支持 `scatter`、`bar`、`pie`。当文档中所有 Plotly 块都声明同一个单独选项时，会加载对应的包。其他组合会按需加载覆盖范围更广的包。地理轨迹使用随附地理数据，自定义 `geojson` 应直接写成对象。`scattermap`、`scattermapbox` 和 MapLibre 等在线瓦片地图不可离线渲染。

| `extensions` 选项 | 轨迹示例 |
| --- | --- |
| `cartesian` | `heatmap` |
| `geo` | `scattergeo`、`choropleth` |
| `gl3d` | `scatter3d`、`surface` |
| `gl2d` | `scattergl` |
| `finance` | `candlestick`、`ohlc` |

````markdown
![Plotly.js](./2602-test-plotly-sin.plotly.json)

{{< plotly src="./2602-test-plotly-sin.plotly.json" >}}

```plotly
{
  "data": [{ "type": "scatter", "x": [1, 2], "y": [2, 5], "mode": "lines" }],
  "layout": { "title": { "text": "Requests" } },
  "config": { "displayModeBar": false }
}
```

{{% plotly %}}
{
  "data": [{ "type": "scatter", "x": [1, 2], "y": [2, 5], "mode": "lines" }],
  "layout": { "title": { "text": "Requests" } },
  "config": { "displayModeBar": false }
}
{{% /plotly %}}
````

````markdown
{{< plotly src="./2602-test-plotly-3d.plotly.json" extensions="gl3d" >}}

```plotly {extensions=geo}
{"data":[{"type":"scattergeo","lat":[35,48],"lon":[139,2],"mode":"markers"}]}
```
````

### Mermaid

![包含通过和要求修改两条分支的请求校验流程图](../images/previews/mermaid.png)

输入 Mermaid 源码，并启用 VS Code 内置的 Mermaid 支持。原生预览提供渲染器和主题。无属性围栏使用内置集成，带属性的围栏、图片引用和 shortcode 通过本扩展调用同一渲染器。

````markdown
![Mermaid](./2602-test-diagram.mermaid)

{{< mermaid src="./2602-test-diagram.mermaid" >}}

```mermaid
flowchart LR
    A[Start] --> B[Finish]
```

{{% mermaid %}}
flowchart LR
    A[Start] --> B[Finish]
{{% /mermaid %}}
````

### draw.io

![带预览控件的采集、排队与存储流程图](../images/previews/drawio.png)

可粘贴或引用原始 `mxGraphModel`，也可使用包含压缩页或未压缩页的 `mxfile`。`page=0` 打开第一页，有第二页时可用 `page=1`。只读预览支持切换页面和缩放。随扩展提供基础图形、流程图和 BPMN 图形库。位图请使用内嵌数据 URL。预览不支持 XML 文档类型和实体。

````markdown
![draw.io](./2602-test-diagram.drawio)

{{< drawio src="./2602-test-diagram.drawio" page=0 >}}

```drawio {page=0}
<mxGraphModel>
  <root>
    <mxCell id="0"/>
    <mxCell id="1" parent="0"/>
    <mxCell id="2" value="Start" vertex="1" parent="1">
      <mxGeometry x="20" y="20" width="100" height="44" as="geometry"/>
    </mxCell>
  </root>
</mxGraphModel>
```

{{% drawio %}}
<mxGraphModel>
  <root>
    <mxCell id="0"/>
    <mxCell id="1" parent="0"/>
    <mxCell id="2" value="Start" vertex="1" parent="1">
      <mxGeometry x="20" y="20" width="100" height="44" as="geometry"/>
    </mxCell>
  </root>
</mxGraphModel>
{{% /drawio %}}
````

### Excalidraw

![从起草、审阅到交付的手绘流程图](../images/previews/excalidraw.png)

使用 Excalidraw 场景导出的 JSON，其中必须包含 `elements` 数组。在场景的 `files` 映射中保留内嵌 PNG、JPEG、GIF 或 WebP 数据。预览将场景转换为 SVG，并使用随包字体。预览不加载嵌入网页、iframe 元素或网络字体。

````markdown
![Excalidraw](./2602-test-diagram.excalidraw)

{{< excalidraw src="./2602-test-diagram.excalidraw" >}}

```excalidraw
{
  "type": "excalidraw",
  "version": 2,
  "elements": [{
    "id": "box", "type": "rectangle", "x": 20, "y": 20,
    "width": 120, "height": 60, "strokeColor": "#1e1e1e",
    "backgroundColor": "#a5d8ff", "fillStyle": "solid",
    "strokeWidth": 2, "opacity": 100, "roughness": 1
  }],
  "appState": {},
  "files": {}
}
```

{{% excalidraw %}}
{
  "type": "excalidraw",
  "version": 2,
  "elements": [{
    "id": "box", "type": "rectangle", "x": 20, "y": 20,
    "width": 120, "height": 60, "strokeColor": "#1e1e1e",
    "backgroundColor": "#a5d8ff", "fillStyle": "solid",
    "strokeWidth": 2, "opacity": 100, "roughness": 1
  }],
  "appState": {},
  "files": {}
}
{{% /excalidraw %}}
````

### D2

![客户端通过 API 网关访问缓存与数据库的架构图](../images/previews/d2.png)

输入 D2 源码。扩展使用随包 WASM 编译器和 ELK 布局。文件或行内图可以用静态导入 `...@shared.d2` 引用本地 D2 文件，或用 `icon: "./icon.png"` 读取本地位图。每级引用都相对于声明它的文件。支持 PNG、JPEG、GIF、WebP 和这些格式的内嵌数据 URL。图中链接支持 `https://`、`mailto:` 和当前页面片段。

````markdown
![D2](./2602-test-diagram.d2)

{{< d2 src="./2602-test-diagram.d2" >}}

```d2
a: Start
a -> b: Review
```

{{% d2 %}}
a: Start
a -> b: Review
{{% /d2 %}}
````

### PlantUML

![下单及支付授权的时序图](../images/previews/plantuml.png)

输入由一组 `@startuml` 和 `@enduml` 包裹的图。默认配色跟随预览主题，在主图中可用 `!theme plain` 或 `!theme cerulean-outline` 等语句指定随包主题。静态本地包含支持 `!include`、`!include_once` 和 `!include_many`。重复执行 `!include` 会报错，`!include_once` 跳过后续副本，`!include_many` 允许重复。带空格的路径用引号包裹。被包含的片段省略图的起止标签。URL 包含、动态包含及已排除的 `sunlust` 主题会产生诊断。

````markdown
![PlantUML](./2602-test-diagram.puml)

{{< plantuml src="./2602-test-diagram.puml" >}}

```plantuml
@startuml
Alice -> Bob: Hello
@enduml
```

{{% plantuml %}}
@startuml
Alice -> Bob: Hello
@enduml
{{% /plantuml %}}
````

随包 PlantUML 主题

`plain`, `_none_`, `aws-orange`, `black-knight`, `bluegray`, `cerulean`, `cerulean-outline`, `cloudscape-design`, `cyborg`, `cyborg-outline`, `hacker`, `lightgray`, `mars`, `materia`, `materia-outline`, `metal`, `minty`, `reddress-darkblue`, `reddress-darkgreen`, `reddress-darkorange`, `reddress-darkred`, `reddress-lightblue`, `reddress-lightgreen`, `reddress-lightorange`, `reddress-lightred`, `sandstone`, `silver`, `sketchy`, `sketchy-outline`, `spacelab`, `spacelab-white`, `superhero`, `superhero-outline`, `toy`, `united`, `vibrant`.


### D2 导入与图标

例如将 `markdown.md`、`shared.d2` 和 `icon.png` 放在同一个目录。先在 `shared.d2` 写入 `start: Start`，然后在 `markdown.md` 中添加以下内容。

````markdown
```d2
...@shared.d2
next: { label: Review; shape: image; icon: "./icon.png" }
start -> next
```
````

### PlantUML 包含文件

将 `common.puml` 放在 Markdown 文件旁的 `parts` 子目录，在其中写入 `Alice -> Bob: Hello`，然后在 Markdown 文件中加入下面的图。如果需要使用不同的重复包含规则，把 `!include_once` 换成 `!include` 或 `!include_many`。

````markdown
```plantuml
@startuml
!theme cerulean-outline
!include_once "parts/common.puml"
@enduml
```
````

## 引用外部代码文件

使用独占一个段落的 Markdown 图片或 `codeblock` shortcode 嵌入本地 UTF-8 文件。预览根据后缀推断高亮语言。用 `lang` 或 `language` 覆盖语言，用 `lang=nohighlight` 显示纯文本。行号从 1 开始，区间包含起止行。省略两端会显示整个文件，只省略 `from` 会从第 1 行开始，只省略 `to` 会一直显示到最后一行。倒序区间和超出文件末尾的行号会报错。

```markdown
![Whole file](./2602-test-code.py)

![Lines 6 to 8][python-lines]

[python-lines]: ./2602-test-code.py "Function body {from=6 to=8 lang=python}"

{{< codeblock src="./2602-test-code.py" from=6 to=8 lang=python >}}

{{% codeblock src="./2602-test-code.py" to=8 language=python %}}

{{< codeblock src="./2602-test-code.py" from=6 lang=nohighlight />}}

{{< codeblock src="./2602-test-code.py" >}}{{< /codeblock >}}
```

文件即使使用了未知后缀，只要内容为文本，也可以作为代码显示。常见媒体、压缩包和二进制后缀沿用 VS Code 的图片处理行为。独立图片引用读取后检测为二进制时，预览回退到原始图片语法。用 `codeblock` 引用二进制内容会显示诊断。行内编写代码示例时可以使用原生语言围栏。

## 本地文件、工作区信任与离线使用

- 将 Markdown 文档保存在扩展宿主可以访问的文件系统。引用以该文档所在目录为起点，路径使用 `/`。在工作区内可以用 `../` 引用同一工作区文件夹中的文件。未打开工作区时，引用必须留在 Markdown 文档所在目录内。解析后的符号链接和图表的多级依赖也受此边界限制。
- 图表和代码源文件只接受本地相对引用，不能使用 URL、绝对路径、UNC 路径或虚拟文件提供程序。预览可读取 VS Code 中已打开的本地文件的未保存编辑，也会更新磁盘上保存的改动。使用 Remote/WSL 时，把工作区放到 Linux 文件系统可获得可靠的文件通知。
- 受信任的工作区可以使用所有受支持的形式。受限模式下仍可预览纯前端行内图表，文件引用以及 D2、PlantUML 编译需要工作区信任。
- 安装后的预览使用随包引擎、字体、图形库和地理数据。这些渲染器不加载远程图片、地图瓦片、自定义脚本或远程编译依赖。对于允许内嵌位图的位置，可使用 PNG、JPEG、GIF 或 WebP 数据 URL。D2 编译还可读取受支持的本地位图文件。
- 使用桌面版 VS Code 或远端 Node 扩展宿主。纯 Web 扩展宿主无法运行本扩展。

## 渲染并发

在 VS Code **设置**中搜索 `@ext:owent.markdown-chart-preview` 可查看以下选项。更改会应用到已打开的预览。

| 设置 | 默认值 | 可选范围 | 作用范围 |
| --- | ---: | ---: | --- |
| `markdownChartPreview.maxConcurrentHostJobs` | 2 | 1–4 | 单个扩展宿主中所有预览共享的活动源文件任务数。D2 和 PlantUML 合用其中一个编译槽。 |
| `markdownChartPreview.maxQueuedHostJobs` | 32 | 1–64 | 单个扩展宿主中允许排队等待的源文件任务数。 |
| `markdownChartPreview.maxConcurrentPreviewRenders` | 1 | 1–3 | 单个 Markdown 预览中正在执行的绘制任务数。 |
| `markdownChartPreview.maxLiveWebGLCharts` | 2 | 1–2 | 单个预览中正在绘制或显示的 WebGL 图数。 |

需要进一步节省资源时，可把宿主并发和 WebGL 图数设为 `1`，预览绘制并发保持为 `1`，等待队列可缩短到 `16`。队列满后，运行 **Markdown Chart Preview: Retry Sources** 可分批处理推迟的图块。降低上限时，正在执行的任务会在完成或取消结束后释放槽位。

预览优先绘制可见区域。将 Chart.js 或 WebGL 图滚出视口，或隐藏整个预览，会释放对应画布。WebGL 图达到上限时，将其他 WebGL 图滚出视口即可腾出位置。内置 Mermaid 由 VS Code 调度，其他 VS Code 窗口、远端扩展宿主和应用也各自占用资源。

## 常见问题

| 现象 | 检查方式 |
| --- | --- |
| Shortcode 显示为原文 | 检查名称和分隔符是否已启用，并把标签放在新段落的起始处。检查结束标签是否使用匹配的名称和分隔符。 |
| 图表引用仍显示成图片 | 确保图片独占一个段落，后缀属于支持列表，路径为相对路径。 |
| 找不到文件或报告越过工作区边界 | 从已保存的 Markdown 文件位置核对路径，检查工作区信任和符号链接的实际路径。 |
| 对某个源文件或渲染器报错 | 核对格式、行号、选项、依赖路径和下方限制。修正并保存源文件，或运行 **Markdown Chart Preview: Retry Sources**。 |
| 提示当前绘图任务已推迟 | 从命令面板运行 **Markdown Chart Preview: Retry Sources**，处理下一批任务。 |
| 图表暂未出现 | 将图表滚动到可见区域。若为 WebGL 图，可先将其他 WebGL 图滚出视口。如果扩展无法创建 WebGL 上下文，可按图表需要改用不依赖 WebGL 的轨迹。 |
| Mermaid 不可用 | 确认 VS Code 的内置 Mermaid 功能已启用，然后重新打开预览。 |

每个源文件上限为 1 MiB。D2 和 PlantUML 允许最多 32 个依赖、8 层嵌套，展开后上限为 8 MiB。编译生成的 SVG 上限为 4 MiB，单次重型编译限时 10 秒。

Chart.js、ECharts、Plotly 各有 100,000 个计入预算的数据点上限。ECharts 和 Plotly 单图最多 1,000 个系列或轨迹，Excalidraw 最多 5,000 个场景元素。draw.io 文件最多 64 页，每个压缩页解压后上限为 4 MiB，同时受 XML 结构和画布范围限制。 [验收记录与平台覆盖](verification.zh-CN.md)
