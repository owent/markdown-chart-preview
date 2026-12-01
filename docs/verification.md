# 0.1.0 验收记录

2026-12-01 在 Windows x64 的 VS Code 1.148.0（`661626d0`，Electron 43.8.10 / Node 24.22.1）使用隔离的用户、共享数据及扩展目录验证原生 Markdown 预览。测试机为 Ryzen 7 9700X、16 个逻辑处理器。独立 Windows Node 使用 26.13.1，Debian WSL 使用原生 Node 20.19.2。

## 功能和制品

- 固定版 `2602.md` 的 35 个图表和 3 个外部代码块全部通过。逐个进入视口验证图表输出，代码切片检查 `6` 到 `8` 行的文本及原生高亮。入口覆盖图片、围栏和两种 shortcode。原生预览同时检查同名文件、锁定预览、文档增量更新和双击跳转。
- 另测 Hugo 两种标签、用户配置即时刷新、D2 导入及本地图标、SVG 链接、PlantUML include 变更与主题颜色、压缩 draw.io 翻页缩放、Excalidraw 的嵌入图片和本地字体、明暗主题、ECharts 扩展叠加及三类 Plotly 分包切换。Plotly 地理图从随包模块取得底图。
- Windows Strict CSP 下冷启动通过。隔离 Chromium 拒绝外网 DNS 查询，并在预览请求层阻断外部 HTTP(S)，日志记录零外部请求。WebGL 不可用测试在实际预览 frame 模拟 API 返回空值，仍可绘制其他图块并显示对应局部诊断。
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
| Windows VS Code Remote/WSL | 1.148.0 客户端、WSL 扩展 1.104.7、Debian x64 工作区扩展宿主（Node 24.22.1）。成品 VSIX 从隔离的 Linux 扩展目录加载，通过 35 个图表、3 个外部代码块、进阶用例及外部文件更新。预览外部 HTTP(S) 请求为 0。 |
| Linux 桌面（Debian WSLg x64） | 原生 Linux Node 单元测试和两个 WASM 引擎通过。实际 Linux VS Code 1.148.0 安装成品 VSIX，在仅有回环接口的环境通过原稿 35 个图表、3 个外部代码块、进阶用例及文件生命周期。WebGL 使用 SwiftShader，预览外部 HTTP(S) 请求为 0。 |
| macOS | CI 已增加对固定 VS Code 1.148.0 的下载校验和成品 VSIX 图形冒烟步骤。本次环境无 macOS 主机或可运行该提交的 CI，图形测试待执行。 |
| VS Code for the Web | 当前清单需要桌面或远端 Node 扩展宿主。 |

Linux 离线测试以 `unshare -Urn` 隔离桌面应用和扩展宿主的网络。命名空间只启用 `lo`，无 IPv4 或 IPv6 默认路由，测试连接公网 IP 失败。默认图形后端在该环境无法创建 WebGL 上下文，六个依赖 WebGL 的图块显示局部诊断。复验通过 `--use-gl=angle --use-angle=swiftshader` 启用软件 WebGL。Electron 在测试用户命名空间内以映射的 UID 0 启动，因此由测试启动器传入 `--no-sandbox`。 [Chromium SwiftShader 文档](https://chromium.googlesource.com/chromium/src/+/main/docs/gpu/swiftshader.md)

首次将 WSL 工作区放在 Windows 挂载盘 `/mnt/d` 时，锁定预览等待外部变更超时。独立 Node `fs.watch` 在普通 WSL 和离线命名空间均未收到该挂载盘测试文件的变更，Linux 文件系统上的相同操作立即收到通知。Linux 桌面和 Remote/WSL 的自动刷新在 Linux 文件系统上通过。

图形验收入口为 `node test/vsix-smoke.mjs <Code 可执行文件> <out/cli.js>`。可通过 `MARKDOWN_CHART_TEST_TMP` 指定图形测试的隔离目录。Remote/WSL 使用 `--remote-wsl` 并指定 `MARKDOWN_CHART_TEST_WSL_DISTRO`、`MARKDOWN_CHART_TEST_WSL_SERVER` 和 `MARKDOWN_CHART_TEST_WSL_RESOLVER_VSIX`。使用测试专用的 Windows 客户端副本，将其 `product.json` 的 `serverDataFolderName` 指向隔离的 WSL 服务目录。该目录的 `bin/<commit>` 接入同版本 VS Code Server，并通过 `server-env-setup` 将 `VSCODE_AGENT_FOLDER` 指向该目录。测试会校验 `remoteName=wsl`、扩展宿主平台为 `linux`，以及 VSIX 从隔离的远端扩展目录载入。
