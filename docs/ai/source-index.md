# 规则来源与客户端范围

核验日期为 2026-11-30。工作区维护者在修改规则或升级对应客户端时复查受影响的记录。发现行为改变、来源撤回、运行失败或用户提供新约定时提前复核。下表的版本、方法和状态只覆盖所列范围。

| 结论与作用范围 | 来源、版本与方法 | 影响与限制 |
| --- | --- | --- |
| 共享入口、按需加载、覆盖表、终端选择与验收合同 | 用户提供的 Obsidian 笔记《1.2.1.AI Agent 与 Skills 初始化提示词.md》，原文核验日 2026-09-23。本次读取正文至 AI-INIT-PROMPT-END，原文件 SHA-256 为 `18485f0a5320fa42df60ff05ee96f546cf0b6b8900b9a86cba19c875ef1f2106` | 影响根入口、Skills 和覆盖记录。原文件末尾的 NUL 填充未移入项目，现代工具行数差异见[终端清单](terminal.md) |
| 技术语义、文体、作者判断和编辑效果 | 用户提供的《1.2.3.AI-Writing-Guidance.md》，原文来源核对日 2026-10-06。本次读至“验证范围”，原文件 SHA-256 为 `c552e3f95bbd4c9435446ead99d7908ef11426f7d0ef49052f9f9567ea53bf81` | 影响写作 Skill 和参考。个人笔记路径不构成执行依赖，未复现原笔记所引论文 |
| Skill 名称、描述、渐进加载与资源格式 | [Agent Skills 官方规范源文件](https://github.com/agentskills/agentskills/blob/main/docs/specification.mdx)，滚动规范；结合本机 skill-creator 校验器和各文件 frontmatter 检查 | 格式验收、实际发现、模型路由分别留证。用[验收记录](skill-evaluation.md)复查 |
| Codex 工程规则与 Skills 发现 | [Codex 项目规则](https://learn.chatgpt.com/docs/agent-configuration/agents-md)、[Skills](https://learn.chatgpt.com/docs/build-skills)、[配置参考](https://learn.chatgpt.com/docs/config-file/config-reference)，滚动文档；本机 CLI 0.171.0-alpha.13.2，Desktop 26.1120.6357.0 | 从根与子目录用本机客户端验证，复查条件包括更换版本、启用 Git 或改变根目录标记 |
| 语法与产品事实 | [产品计划](../../PLAN.md)保留博客版本、VS Code 1.148.0 源码、分包依据、引擎实测与待验收项 | 涉及上游事实时查对应版本的官方源码、锁文件和实际分发包；资料矛盾记录版本与可复现实验 |

## 客户端启用范围

| 客户端 | 当前处置与复核条件 |
| --- | --- |
| Codex Desktop / CLI | 当前项目使用。共享入口为根 AGENTS.md，项目 Skills 在 .agents/skills。工程已建立 `.git`（`42ea282`），子目录可按 Git 根识别项目；若在无 `.git` 的导出副本中从子目录启动，可仅对该次 CLI 指定 `-c 'project_root_markers=["AGENTS.md"]'`。不修改用户全局设置。详见[实测](skill-evaluation.md) |
| Claude Code | 本工程没有 Claude 专属入口或已指定的目标会话。采用时核对实际版本、加载顺序、flags 和上下文界面；必要时创建只导入根规则的 CLAUDE.md，并验证路径规则、导入层数和实际技能目录 |
| VS Code Copilot | VS Code 是插件运行宿主，没有已指定的 Copilot 开发会话。启用时区分 Local 与 Agent Host，验证共享 Skills、根/嵌套规则开关与实际调用 |
| OpenCode、Kilo Code | 两者均无项目配置。启用哪一个就验证它的规则来源、Skills 边界、信任与 CLI/IDE 差异 |
| Pi、Oh My Pi | 均未指定。启用时分别验项目信任或最近非空配置目录的遮蔽行为 |
| Command Code、Zoo Code | 均未指定；需验证各自的同名来源、模式规则和加载开关 |
| OpenClaw、Hermes Agent | 均未指定；先验证 workspace/state 与项目根的实际选择、发现路径和权限 |
| Devin Desktop、Antigravity | 均未指定；新增目标时区分产品版本、模式及共享目录，记录现场发现和无副作用调用 |
| ZCode | 历史项目决策来自 ZCode。没有指定 ZCode 为本次目标客户端，历史材料不能证明 Zoo Code 或 ZCode 能发现本工程 Skills |

新增客户端时在同一表记录版本、会话、配置、根与子目录的实测、同名冲突和权限效果；确有发现差异才增加适配层。有关新客户端的兼容承诺以实测为准。
