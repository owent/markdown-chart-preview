# 验收记录

[English](verification.md)

2026-12-01 在 Windows x64 的 VS Code 1.148.0（`661626d0`，Electron 43.8.10 / Node 24.22.1）使用隔离的用户、共享数据及扩展目录验证原生 Markdown 预览。测试机为 Ryzen 7 9700X、16 个逻辑处理器。独立 Windows Node 使用 26.13.1，Debian WSL 使用原生 Node 20.19.2。

## 功能和制品

- 固定版 `2602.md` 的 35 个图表和 3 个外部代码块全部通过。逐个进入视口验证图表输出，代码切片检查 `6` 到 `8` 行的文本及原生高亮。入口覆盖图片、围栏和两种 shortcode。原生预览同时检查同名文件、锁定预览、文档增量更新和双击跳转。
- 另测 Hugo 两种标签、用户配置即时刷新、D2 导入及本地图标、SVG 链接、PlantUML include 变更与主题颜色、压缩 draw.io 翻页缩放、Excalidraw 的嵌入图片和本地字体、明暗主题、ECharts 扩展叠加及三类 Plotly 分包切换。Plotly 地理图从随包模块取得底图。
- Windows Strict CSP 下冷启动通过。隔离 Chromium 拒绝外网 DNS 查询，并在预览请求层阻断外部 HTTP(S)，日志记录零外部请求。WebGL 不可用测试在实际预览 frame 模拟 API 返回空值，仍可绘制其他图块并显示对应局部诊断。
- VSIX 解包校验包括 D2 WASM 与 worker、MIT 版 PlantUML、筛选后的主题表、Viz.js、地理数据分块、233 个 WOFF2 字体及 OFL-1.1 Arimo。包内还有 MIT 许可证、第三方声明及 256×256 PNG 商店图标。应用 `npm ci`、`npm test`、`npm run package:vsix` 和 `npm run test:engines` 可复现构建与非 GUI 校验。 [构建说明](../README.zh-CN.md) · [第三方声明](../THIRD_PARTY_NOTICES.zh-CN.md)
- 发布包的 Windows 全文与进阶用例通过。PlantUML `plain` 和 `cerulean-outline` 正常绘制，显式指定 `sunlust` 时显示局部诊断。Excalidraw 旧字体槽位成功从 VSIX 加载 Arimo，深色和浅色主题均渲染。预览外部 HTTP(S) 请求为 0。
- 已从商店将公开首版 0.1.0 安装到隔离的用户、共享数据和扩展目录。该版本采用英文清单描述，附原来的中文 README。2026-12-01 复查公开的 0.2.0 包，确认其中采用英文 README，并附中英文使用手册。 [商店页面](https://marketplace.visualstudio.com/items?itemName=owent.markdown-chart-preview)
- 用扩展实际使用的 Markdown 解析器检查了两份使用手册，每份包含 17 段示例和 53 个图表或代码块。检查覆盖样例文件、代码行号及渲染器的输入格式，5 个不同的行内 D2 和 PlantUML 示例均编译出 SVG。Windows 使用修订后的图形脚本再次通过成品 VSIX 的原稿与进阶用例，预览外部 HTTP(S) 请求为 0。 [使用手册](usage.zh-CN.md)
- Windows 成品 VSIX 验收检查了 VS Code 设置面板中的主题下拉菜单，并在打开的预览中切换 Light Modern、Dark Modern 及与编辑器相反的固定配色。实测项目包括 Chart.js 显式系列颜色的像素、ECharts 和 Plotly 标签颜色、D2 和 PlantUML 的 SVG 配色、显式 PlantUML `plain` 主题、Excalidraw 明暗 SVG 导出及 draw.io 控件颜色。普通 Markdown 未加载图表引擎。 [主题用法](usage.zh-CN.md#预览主题)

## 截图采集

图集使用 Windows VS Code 1.148.0、Light Modern 工作台主题和实际安装的 VSIX。运行 `node test/vsix-smoke.mjs <Code 可执行文件> <out/cli.js> --screenshots` 可复拍。测试在隔离配置的原生预览中逐一打开示例，等待图表绘制后，将 PNG 写入 `.local/gallery-preview`。 [渲染效果](../README.zh-CN.md#渲染效果)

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

加入可配置上限后，在 Windows VS Code 1.148.0 用成品 VSIX 加 `--pressure` 通过全文、进阶和三预览验收。活动宿主任务峰值为 2，排队任务峰值为 32，结果缓存峰值为 1.60 MiB。100 个重复图块只编译一次，1.04 s 后就绪。100 个不同图块经分批重试全部完成，连续 20 次编辑后预览显示最后一版。十轮开关并等待空闲后，活动与排队任务、文件监听器和 worker 均归零。预览外部 HTTP(S) 请求为 0。

同轮测试中，隔离扩展宿主在压力测试前、首批不同图完成时、回收后分别采样到 392、413、271 MiB RSS。含工作台的 Electron renderer 进程合计分别为 1,265、1,632、1,167 MiB。首次采样前已跑过全文和进阶用例。另实测 WebGL 设为 1 后，可通过滚动释放并重建画布。Windows Node 26.13.1 和 Debian WSL Node 20.19.2 均通过 22 项单元测试和两个离线引擎。

并发版本也在仅启用回环接口的 Linux 桌面及连接隔离 Debian WSL 宿主的 Windows 客户端通过 35 张图、3 个外部代码块、设置即时更新和画布释放测试。两个环境的预览外部 HTTP(S) 请求均为 0。

## 平台和验证层级

| 平台 | 已验证层级 |
| --- | --- |
| Windows x64 | 独立 Node、Electron Node、Extension Development Host、成品 VSIX。1.148.0 是本机最低和验收版本。 |
| Windows VS Code Remote/WSL | 1.148.0 客户端、WSL 扩展 1.104.7、Debian x64 工作区扩展宿主（Node 24.22.1）。成品 VSIX 从隔离的 Linux 扩展目录加载，通过 35 个图表、3 个外部代码块、进阶用例及外部文件更新。预览外部 HTTP(S) 请求为 0。 |
| Linux 桌面（Debian WSLg x64） | 原生 Linux Node 单元测试和两个 WASM 引擎通过。实际 Linux VS Code 1.148.0 安装成品 VSIX，在仅有回环接口的环境通过原稿 35 个图表、3 个外部代码块、进阶用例及文件生命周期。WebGL 使用 SwiftShader，预览外部 HTTP(S) 请求为 0。 |
| macOS | `v0.3.0` 的依赖安装、单元测试、VSIX 打包和两个编译引擎检查通过。Electron 已启动 DevTools，但 VS Code 的 `1.14-main.sock` 超出 103 字符的 IPC 路径上限，监听时报 `EINVAL`，工作台未能打开。CI 现通过 `MARKDOWN_CHART_TEST_TMP` 将测试配置放到专用短路径下。 [标签 CI 日志](https://github.com/owent/markdown-chart-preview/actions/runs/46618700759/job/142542438204#step:8:31) |
| VS Code for the Web | 当前清单需要桌面或远端 Node 扩展宿主。 |

Linux 离线测试以 `unshare -Urn` 隔离桌面应用和扩展宿主的网络。命名空间只启用 `lo`，无 IPv4 或 IPv6 默认路由，测试连接公网 IP 失败。默认图形后端在该环境无法创建 WebGL 上下文，六个依赖 WebGL 的图块显示局部诊断。复验通过 `--use-gl=angle --use-angle=swiftshader` 启用软件 WebGL。Electron 在测试用户命名空间内以映射的 UID 0 启动，因此由测试启动器传入 `--no-sandbox`。 [Chromium SwiftShader 文档](https://chromium.googlesource.com/chromium/src/+/main/docs/gpu/swiftshader.md)

首次将 WSL 工作区放在 Windows 挂载盘 `/mnt/d` 时，锁定预览等待外部变更超时。独立 Node `fs.watch` 在普通 WSL 和离线命名空间均未收到该挂载盘测试文件的变更，Linux 文件系统上的相同操作立即收到通知。Linux 桌面和 Remote/WSL 的自动刷新在 Linux 文件系统上通过。

图形验收入口为 `node test/vsix-smoke.mjs <Code 可执行文件> <out/cli.js>`。可通过 `MARKDOWN_CHART_TEST_TMP` 指定图形测试的隔离目录。Remote/WSL 使用 `--remote-wsl` 并指定 `MARKDOWN_CHART_TEST_WSL_DISTRO`、`MARKDOWN_CHART_TEST_WSL_SERVER` 和 `MARKDOWN_CHART_TEST_WSL_RESOLVER_VSIX`。使用测试专用的 Windows 客户端副本，将其 `product.json` 的 `serverDataFolderName` 指向隔离的 WSL 服务目录。该目录的 `bin/<commit>` 接入同版本 VS Code Server，并通过 `server-env-setup` 将 `VSCODE_AGENT_FOLDER` 指向该目录。测试会校验 `remoteName=wsl`、扩展宿主平台为 `linux`，以及 VSIX 从隔离的远端扩展目录载入。
