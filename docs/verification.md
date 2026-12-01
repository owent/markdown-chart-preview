# 0.1.0 验收记录

2026-12-01 在 Windows x64 的 VS Code 1.148.0（`661626d0`，Electron 43.8.10 / Node 24.22.1）使用隔离的用户、共享数据及扩展目录验证原生 Markdown 预览。测试机为 Ryzen 7 9700X、16 个逻辑处理器。独立 Windows Node 使用 26.13.1，Debian WSL 使用原生 Node 20.19.2。

## 功能和制品

- 固定版 `2602.md` 的 35 个图表和 3 个外部代码块全部通过。逐个进入视口验证图表输出，代码切片检查 `6` 到 `8` 行的文本及原生高亮。入口覆盖图片、围栏和两种 shortcode。原生预览同时检查同名文件、锁定预览、文档增量更新和双击跳转。
- 另测 Hugo 两种标签、用户配置即时刷新、D2 导入及本地图标、SVG 链接、PlantUML include 变更与主题颜色、压缩 draw.io 翻页缩放、Excalidraw 的嵌入图片和本地字体、明暗主题、ECharts 扩展叠加及三类 Plotly 分包切换。Plotly 地理图从随包模块取得底图。
- Strict CSP 下冷启动通过。隔离 Chromium 拒绝外网 DNS 查询，并在预览请求层阻断外部 HTTP(S)，日志记录零外部请求。WebGL 不可用测试在实际预览 frame 模拟 API 返回空值，仍可绘制其他图块并显示对应局部诊断。操作系统级物理断网属于独立验收层。
- VSIX 解包校验包括 D2 WASM 与 worker、PlantUML 引擎和主题表、Viz.js、地理数据分块、234 个 WOFF2 字体及第三方声明。应用 `npm ci`、`npm test`、`npm run package:vsix` 和 `npm run test:engines` 可复现构建与非 GUI 校验。 [构建说明](../README.md) · [第三方声明](../THIRD_PARTY_NOTICES.md)

## 压力验收

三个原生预览同时打开。100 个相同图块首次仅编译一次，100 个不同图块首次完成 32 张，余项通过重试命令分批完成。连续 20 次编辑后显示第 20 版，1 MiB 超限局部报告。10 轮开关后，等待 worker 空闲回收，观察到活跃任务、待办、文件监听和活跃 worker 均为 0。单个 WebGL webview 实测最多同时保留 2 张图。单任务超时路径由挂起 worker 回归测试覆盖。

| 采样对象 | 开始 | 三个预览、首批不同图块就绪 | 十轮关闭和空闲后 |
| --- | ---: | ---: | ---: |
| 扩展宿主 RSS | 222 MiB | 344 MiB | 237 MiB |
| 扩展宿主累计 CPU 时间（用户态及系统态） | 1.31 s | 2.78 s | 4.11 s |
| 扩展宿主累计事件循环延迟 P99（含冷启动） | 362 ms | 268 ms | 21 ms |
| 隔离 Electron renderer 进程 RSS 合计（含工作台） | 573 MiB | 855 MiB | 609 MiB |
| 同一批 renderer 累计 CPU 时间 | 3.81 s | 7.10 s | 13.15 s |

队列观察峰值 32 项，结果缓存观察峰值 1.60 MiB，100 个重复图块的首批结果约 1.69 s 到达。表中 RSS 是各时点的进程级采样，仍由操作系统保留的内存也计在其中。

## 平台和验证层级

| 平台 | 已验证层级 |
| --- | --- |
| Windows x64 | 独立 Node、Electron Node、Extension Development Host、成品 VSIX。1.148.0 是本机最低和验收版本。 |
| Debian WSL x64 | 原生 Linux Node 的自动化测试、D2 WASM 和 PlantUML/Viz.js 输出。VS Code Remote 图形链路待实机。 |
| Linux 桌面 / macOS | 仓库的 CI 矩阵覆盖构建、单元测试和两种 WASM 引擎。图形验收待实机。 |
| VS Code for the Web | 当前清单需要桌面或远端 Node 扩展宿主。 |
