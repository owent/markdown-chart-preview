# Markdown Chart Preview 协作约定

本工程增强 VS Code 自带的 Markdown Preview。实现、修复或审阅图表行为前，读 [PLAN.md](PLAN.md) 中对应的兼容矩阵、阶段和验收条件。原稿 `2602.md` 与 Hugo 主题的 render hook、shortcode 是语法依据。改变兼容行为时，同步矩阵和真实用例。

## 按任务读取

- 图表扩展、文件引用、离线资源、性能和 VSIX 验证使用 [preview-rendering](.agents/skills/preview-rendering/SKILL.md)。
- 撰写或修改注释、用户提示、README、报告或文章使用 [project-writing](.agents/skills/project-writing/SKILL.md)。按原文语言写给目标读者，保留作者判断、单位、条件、标识符和验证层级。
- 维护提示词、Skills 或客户端兼容性时使用 [maintain-agent-rules](.agents/skills/maintain-agent-rules/SKILL.md)。[Skills 索引](.agents/skills/README.md)列出适用场景。

## 产品与验证

- 在目标 VS Code 版本核对贡献点、Strict CSP、文档 URI 和增量更新行为。分别记录独立 Node、Electron 的 Node 模式、Extension Development Host 与成品 VSIX 实际验证了什么。
- D2 随扩展打包 WASM。核对库、字体、worker 和离线资源在实际分发包中的位置。引入其他外部工具前应用计划中的兼容稳定版解析、平台选择与完整性校验。
- 渲染器共用调度和缓存。验证取消、跨文档并发、连续编辑、关闭预览及资源回收。报告预算时写明其作用于宿主、单个 webview 还是整机。
- 发布者为 `owent`，交付 VSIX；打包和安装验收使用隔离配置，用户自己的 VS Code 安装由用户管理。

## 工作区与完成条件

从工程根执行命令。先用 `rg --files --hidden -g '!.git'` 检查现有入口。初始化时只有设计与协作文件，尚无扩展 manifest、锁文件、产品测试或 CI；后续出现这些文件时以实际脚本为准。项目规则的本地检查使用 `python docs/ai/check_rules.py`（Python 3.9+、PyYAML）。在导出无 `.git` 的副本中从子目录启动 Codex CLI 时，可在当次命令加 `-c 'project_root_markers=["AGENTS.md"]'`。

尽可能优先使用已安装且适用的现代 CLI。搜索用 `rg`，文件筛选、分段阅读、替换分别优先 `fd`、`bat`、`sd`，JSON 用 `jq`，YAML 用 Mike Farah 的 `yq`；缺失时使用 PowerShell 原生命令或当前工具的补丁接口。[完整工具清单与 Windows 执行约定](docs/ai/terminal.md)

按风险选验证，留存命令、环境、观察结果和未测项，区分目标值与实测值。新功能、发布准备、超时重试、临时产物及交接按[工程规程](docs/ai/workflow.md)处理。维护初始化要求时更新[覆盖记录](docs/ai/initialization-coverage.md)。
