# Usage guide

[简体中文](usage.zh-CN.md) · [Project README](../README.md)

## Install and open a preview

Use the VS Code desktop app, version 1.148.0 or later. In the Extensions view, install **Markdown Chart Preview** by `owent`. To install from a file, run **Extensions: Install from VSIX…** and select the VSIX. The equivalent commands are shown below. [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=owent.markdown-chart-preview)

```sh
code --install-extension owent.markdown-chart-preview
code --install-extension ./dist/markdown-chart-preview.vsix
```

Open a Markdown file and run **Markdown: Open Preview** or **Markdown: Open Preview to the Side**. Scroll a figure into view to draw it. Use VS Code's preview lock to keep the current document open while switching editors. Native source scrolling and double-click navigation also apply to standalone chart references.

To try all renderers together, open `2602.md` from the pinned article fixture in a trusted workspace. Use the same directory for the examples below that refer to `2602-test-*` files. The fixture contains 35 charts, 3 external code blocks, and all 11 referenced files. You can also save the inline source from any renderer example as a file with the corresponding suffix and adjust the reference. [Article fixture in the source repository](https://github.com/owent/markdown-chart-preview/tree/main/test/fixtures/article-2602)

## Input forms

Each chart renderer accepts four forms. Use a fenced block or a paired shortcode for inline source. Use a standalone Markdown image or a shortcode with `src` for a file. The examples under each renderer show all four forms so you can choose one. An ordinary or reference-style image becomes a chart only when it occupies its own paragraph.

| Renderer | File suffix | Fence language | Shortcode name |
| --- | --- | --- | --- |
| Chart.js | `.chart.json` | `chart`, `chartjs` | `chart` |
| ECharts | `.echarts.json` | `echarts` | `echarts` |
| Plotly.js | `.plotly.json` | `plotly` | `plotly` |
| Mermaid | `.mermaid` | `mermaid` | `mermaid` |
| draw.io | `.drawio`, `.dio` | `drawio` | `drawio` |
| Excalidraw | `.excalidraw` | `excalidraw` | `excalidraw` |
| D2 | `.d2` | `d2` | `d2` |
| PlantUML | `.puml`, `.plantuml` | `plantuml` | `plantuml` |

```markdown
![Flowchart][flow]

[flow]: ./2602-test-diagram.d2
```

Quote paths with spaces in shortcode attributes. Use an angle-bracket destination such as `<./my charts/sales.chart.json>` or encode the space as `%20` in a Markdown image. A URL query or fragment is ignored when resolving a recognized reference. Ordinary images such as `.png`, `.svg`, and `.drawio.png` keep VS Code's built-in behavior.

## Hugo shortcodes and custom syntax

The default delimiters are `{{< … >}}` and `{{% … %}}`. Place the opening tag at the start of a Markdown block. Both forms read the body as renderer source. Put the matching closing tag on its own line or at the end of the same line. The closing tag uses the same name and delimiter pair. A file shortcode accepts a lone opening tag, a self-closing tag, or an empty matching pair. Supply either `src` or a body.

```markdown
{{% d2 src="./2602-test-diagram.d2" %}}

{{< d2 src="./2602-test-diagram.d2" />}}

{{< d2 src="./2602-test-diagram.d2" >}}{{< /d2 >}}

{{< d2 >}}a -> b{{< /d2 >}}
```

Unknown shortcode names and Hugo comment forms such as `{{</* d2 */>}}` remain ordinary Markdown. Put examples in a `markdown` fence when you want to show the shortcode text.

In **Preferences: Open User Settings (JSON)**, set `markdownChartPreview.shortcodes`. Changing the application-scoped setting reparses open previews. You can provide up to eight literal delimiter pairs. Each opening or closing delimiter is 1–24 punctuation characters. The closing-tag prefix is 1–24 letters, digits, or supported punctuation and defaults to `/`. Aliases start with an ASCII letter and can include letters, digits, underscores, and hyphens, up to 48 characters. Alias names and renderer names are case-insensitive. The settings schema lists the canonical targets.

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

The delimiter array replaces the default list. Keep the two Hugo entries if you still use them. To turn off shortcode parsing, set `"markdownChartPreview.shortcodes": { "enabled": false }`. Fences and images still work.

## Preview theme

Open **Settings** and search for `markdownChartPreview.theme`. Pick a value from the dropdown. Open previews update when you change the setting.

| Setting | JSON value | Appearance |
| --- | --- | --- |
| Follow VS Code | `"vscode"` | Default. Match the active VS Code theme. Chart labels and grid lines use native theme colors where available. |
| Light | `"light"` | Keep chart surfaces pale with dark labels. |
| Dark | `"dark"` | Keep chart surfaces dark with light labels. |

| Renderer | Theme behavior |
| --- | --- |
| Chart.js, ECharts, and Plotly | Apply theme defaults to chart labels and surrounding surfaces. Authored colors and Plotly templates take precedence. |
| D2 | Use the built-in neutral palette in light mode and Dark Mauve in dark mode. Authored non-default themes, theme overrides, and `dark-theme-id` take precedence. |
| PlantUML | Use a modern light or dark palette. An authored `!theme` takes precedence. Use `!theme plain` to select the original white theme. |
| Excalidraw | Use Excalidraw's native light or dark export mode. An authored `appState.exportWithDarkMode` takes precedence. |
| draw.io | Theme the viewer controls. Keep the drawing on light paper so the file's own line, text, and fill colors stay legible. |
| Mermaid | Use VS Code's built-in **Markdown Mermaid: Light Mode Theme** and **Dark Mode Theme** settings (`markdown-mermaid.lightModeTheme` and `markdown-mermaid.darkModeTheme`). Both default to `vscode`. |

## Attributes and sizing

Use `name=value` on shortcode tags. Put attributes in a `{…}` group after a fence language, or at the end of the image's quoted title. Attribute values may be unquoted, single-quoted, or double-quoted. Quote values that contain spaces. For example, `extensions="wordcloud liquidfill"` is one attribute with two options.

```markdown
![Sales](./2602-test-chart.chart.json "Sales {id=sales width=90% max-width=720}")

{{< chart src="./2602-test-chart.chart.json" title="Sales" width="90%" >}}
```

| Attribute | Applies to | Meaning |
| --- | --- | --- |
| `id` | All rendered blocks | HTML ID. Repeated explicit IDs receive unique suffixes within a document. |
| `alt`, `title` | All rendered blocks | Accessible description and hover title. The image label supplies the default alt text. Text before an image attribute group becomes the title. |
| `class` | All rendered blocks | Space-separated CSS classes. Only valid class tokens are applied. |
| `width`, `height`, `min-width`, `min-height`, `max-width`, `max-height` | All rendered blocks | CSS lengths. A bare number means pixels. Supported units include `px`, `em`, `rem`, `ex`, `ch`, `vw`, `vh`, `vmin`, `vmax`, and `%`. The keywords `auto`, `min-content`, `max-content`, and `fit-content` are also accepted. |
| `style` | All rendered blocks | Size properties above, `aspect-ratio`, `margin` and its side-specific properties, and `overflow`, `overflow-x`, and `overflow-y`. Other declarations are ignored. A valid size declaration inside `style` takes precedence over the named size attribute. |
| `extensions` | ECharts, Plotly | Space-separated engine options. Supported options are listed under each renderer. |
| `page` | draw.io | Zero-based initial page. The default is `0`. |
| `src` | Chart and code shortcodes | Local source file path relative to the Markdown document. |
| `lang` or `language`, `from`, `to` | External code | Syntax highlighting override and inclusive, 1-based range. |

ECharts and Plotly default to `height=400px`. Use an explicit `height=auto` and `style="aspect-ratio: 16 / 9"` for a ratio-based layout. Plotly fits the preview container and ignores `layout.width` and `layout.height`. A plain Mermaid fence uses the built-in renderer. Add a fence attribute group to use this extension's block attributes.

## Renderer examples


### Chart.js

![Grouped bars comparing API and worker requests across six months](../images/previews/chartjs.png)

Provide a strict JSON object with a supported `type` and a `data.datasets` array. Each dataset needs a `data` array and can override its `type`. Supported types are `bar`, `bubble`, `doughnut`, `line`, `pie`, `polarArea`, `radar`, and `scatter`. Built-in options such as `options.plugins.legend` work with JSON values. JavaScript callbacks and custom plugin code are unavailable.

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

![Two smoothed request-volume lines with shaded areas](../images/previews/echarts.png)

Provide a strict JSON ECharts option object. The preview loads `gl` for supported 3D and GL series, `wordcloud` for `wordCloud`, and `liquidfill` for `liquidFill`. You can also request these explicitly, for example `extensions="wordcloud liquidfill"`. Use JSON-compatible options and embedded raster data URLs for image symbols and textures.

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

![Interactive 3D terrain surface shown from an angled view](../images/previews/plotly.png)

Provide a strict JSON object with `data` and optional `layout` and `config`. The basic bundle covers `scatter`, `bar`, and `pie`. When all Plotly blocks declare the same single option, the document loads that bundle. Other combinations load a broader bundle as needed. Geo traces use packaged topology. Supply custom `geojson` as an embedded object. Tile maps such as `scattermap`, `scattermapbox`, and MapLibre maps are unavailable offline.

| `extensions` option | Example trace |
| --- | --- |
| `cartesian` | `heatmap` |
| `geo` | `scattergeo`, `choropleth` |
| `gl3d` | `scatter3d`, `surface` |
| `gl2d` | `scattergl` |
| `finance` | `candlestick`, `ohlc` |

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

![Request validation flowchart with accept and revise branches](../images/previews/mermaid.png)

Use Mermaid source and keep VS Code's built-in Mermaid support enabled. The native preview supplies the renderer and theme. Plain Mermaid fences use the built-in integration. A fence with attributes, an image reference, or a shortcode uses the same renderer through this extension.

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

![Ingest, queue, and storage pipeline with native viewer controls](../images/previews/drawio.png)

Paste or reference a raw `mxGraphModel`, or an `mxfile` with compressed or uncompressed pages. `page=0` opens the first page and `page=1` opens the second when present. The read-only preview lets you select pages and zoom. Basic, flowchart, and BPMN stencils are packaged. Embed raster images as data URLs. XML doctypes and entities are unsupported.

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

![Hand-drawn workflow from draft to review and shipment](../images/previews/excalidraw.png)

Use an Excalidraw scene in JSON. It needs an `elements` array. Keep any image data in the scene's `files` map as embedded PNG, JPEG, GIF, or WebP. The preview exports the scene to SVG and uses packaged fonts. Embeddable or iframe elements and network fonts are unavailable.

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

![Client and API gateway connected to a cache and database](../images/previews/d2.png)

Write a D2 diagram. The extension uses the bundled WASM compiler with ELK layout. A file or inline diagram can reference a local D2 file with a static `...@shared.d2` import and a local raster with `icon: "./icon.png"`. Each nested path is relative to the file that declares it. Supported image formats are PNG, JPEG, GIF, and WebP, including embedded data URLs. Diagram links can use `https://`, `mailto:`, and local fragments.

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

![Sequence diagram for checkout and payment approval](../images/previews/plantuml.png)

Provide one `@startuml` / `@enduml` diagram. The default palette follows the preview theme. Use a literal theme such as `!theme plain` or `!theme cerulean-outline` inside the root diagram. For static local includes, use `!include`, `!include_once`, or `!include_many`. A repeated `!include` reports an error, `!include_once` skips subsequent copies, and `!include_many` allows repeats. Quote paths with spaces. Included fragments omit the wrappers. URL includes, dynamic includes, and the excluded `sunlust` theme produce a diagnostic.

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

Packaged PlantUML themes

`modern-light`, `modern-dark`, `plain`, `_none_`, `aws-orange`, `black-knight`, `bluegray`, `cerulean`, `cerulean-outline`, `cloudscape-design`, `cyborg`, `cyborg-outline`, `hacker`, `lightgray`, `mars`, `materia`, `materia-outline`, `metal`, `minty`, `reddress-darkblue`, `reddress-darkgreen`, `reddress-darkorange`, `reddress-darkred`, `reddress-lightblue`, `reddress-lightgreen`, `reddress-lightorange`, `reddress-lightred`, `sandstone`, `silver`, `sketchy`, `sketchy-outline`, `spacelab`, `spacelab-white`, `superhero`, `superhero-outline`, `toy`, `united`, `vibrant`.


### D2 imports and icons

For example, save `markdown.md`, `shared.d2`, and `icon.png` in the same folder. Put `start: Start` in `shared.d2`, then add the following to `markdown.md`.

````markdown
```d2
...@shared.d2
next: { label: Review; shape: image; icon: "./icon.png" }
start -> next
```
````

### PlantUML includes

Create a `parts` subdirectory next to the Markdown file and save `Alice -> Bob: Hello` in `parts/common.puml`. Add this diagram to the Markdown file. To use a different policy for repeated includes, replace `!include_once` with `!include` or `!include_many`.

````markdown
```plantuml
@startuml
!theme cerulean-outline
!include_once "parts/common.puml"
@enduml
```
````

## Include an external code file

Use a standalone image or a `codeblock` shortcode to show a local UTF-8 file. The preview guesses highlighting from the suffix. Use `lang` or `language` to override it, or set `lang=nohighlight` to show plain text. The range includes both endpoints and uses line numbers starting at 1. Omit both endpoints for the whole file, omit `from` to start at line 1, or omit `to` to continue through the last line. A reversed range or a line number past the end of the file reports an error.

```markdown
![Whole file](./2602-test-code.py)

![Lines 6 to 8][python-lines]

[python-lines]: ./2602-test-code.py "Function body {from=6 to=8 lang=python}"

{{< codeblock src="./2602-test-code.py" from=6 to=8 lang=python >}}

{{% codeblock src="./2602-test-code.py" to=8 language=python %}}

{{< codeblock src="./2602-test-code.py" from=6 lang=nohighlight />}}

{{< codeblock src="./2602-test-code.py" >}}{{< /codeblock >}}
```

An unrecognized file suffix can still display as code if the file is text. Common media, archives, and binaries keep VS Code's ordinary image handling. If a standalone image is detected as binary after reading, the preview falls back to the original Markdown image. A `codeblock` shortcode targeting binary data shows a diagnostic. Use ordinary language fences for inline code.

## Local files, workspace trust, and offline use

- Save the Markdown document on a filesystem accessible to the extension host. A reference starts in the folder containing that document. Use `/` in paths. With a workspace, `../` is allowed within the document's workspace folder. Without one, references must stay inside the Markdown file's folder. This limit also applies after resolving symlinks and to nested diagram dependencies.
- The extension accepts local relative references. URLs, absolute paths, UNC paths, and virtual file providers cannot supply chart or code source. For supported local files already open in VS Code, the preview uses unsaved edits as well as changes saved to disk. In Remote/WSL, use a workspace on the Linux filesystem for reliable file notifications.
- In a trusted workspace, all supported forms are available. In Restricted Mode, the extension can still render frontend-only inline diagrams, while file references and D2 or PlantUML compilation require trust.
- After installation, supported previews use packaged engines, fonts, stencils, and map data. Remote images, map tiles, custom scripts, and remote compiler dependencies are unavailable in those renderers. To use a raster image inside a supported scene or chart, embed a PNG, JPEG, GIF, or WebP data URL where the engine accepts it. D2 can additionally read a supported local raster when compiling.
- Use desktop VS Code or a remote Node extension host for this extension. The web-only extension host cannot run it.

## Render concurrency

In **Settings**, search for `@ext:owent.markdown-chart-preview` to find these controls. Changes apply to open previews.

| Setting | Default | Range | Scope |
| --- | ---: | ---: | --- |
| `markdownChartPreview.maxConcurrentHostJobs` | 2 | 1–4 | Active source jobs across previews in one extension host. This includes one shared D2 or PlantUML compilation. |
| `markdownChartPreview.maxQueuedHostJobs` | 32 | 1–64 | Source jobs waiting in that extension host. |
| `markdownChartPreview.maxConcurrentPreviewRenders` | 1 | 1–3 | Draws in progress in each Markdown preview. |
| `markdownChartPreview.maxLiveWebGLCharts` | 2 | 1–2 | WebGL charts drawing or displayed in each preview. |

To reduce resource use, set the host and WebGL limits to `1`, keep the preview draw limit at `1`, and use a smaller queue such as `16`. If the queue fills, run **Markdown Chart Preview: Retry Sources** to process the deferred blocks in batches. When you lower a limit, in-flight work holds its slot until it finishes or cancellation completes.

The preview starts draws in the visible area. It releases Chart.js canvases and WebGL charts when you scroll them out of view or hide the preview. A WebGL chart waiting for a slot draws once another leaves the viewport. VS Code schedules the built-in Mermaid renderer. Other VS Code windows, remote extension hosts, and applications have their own resource use.

## Troubleshooting

| If you see | Check |
| --- | --- |
| A shortcode shows as text | Use a supported name and enabled delimiter pair, and start the tag on a new block. Check that the closing tag name and delimiter match. |
| A chart reference still shows as an image | Put the image alone on its own paragraph. Check the recognized suffix and use a relative path. |
| `Referenced file was not found` or a workspace-boundary error | Check the path against the saved Markdown file. Check Workspace Trust and the real path of any symlink. |
| A source or renderer diagnostic | Check the input format, line range, options, dependency paths, or limits below. Fix the source and save it, or run **Markdown Chart Preview: Retry Sources**. |
| Preview work was deferred | Open the Command Palette and run **Markdown Chart Preview: Retry Sources** to queue another batch. |
| A figure has yet to appear | Scroll it into view. For a WebGL figure, scroll other WebGL plots out of view. When the host cannot create a WebGL context, use a non-WebGL trace if the chart allows it. |
| Mermaid is unavailable | Make sure VS Code's built-in Mermaid feature is enabled and reload the preview. |

The extension caps each source at 1 MiB. D2 and PlantUML dependencies can use up to 32 files, 8 nested levels, and 8 MiB expanded input. Compiled SVG output has a 4 MiB limit. Each heavy compilation has a 10-second timeout.

Chart.js, ECharts, and Plotly each enforce a budget of 100,000 counted data points. ECharts and Plotly allow up to 1,000 series or traces, and Excalidraw allows up to 5,000 scene elements. A draw.io file can contain up to 64 pages. Each compressed page can expand to at most 4 MiB, and the preview enforces XML and canvas bounds. [Verification and platform coverage](verification.md)
