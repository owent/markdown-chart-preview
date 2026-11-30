# 终端工具与执行约定

## 当前环境

2026-11-30，在工程根的 Windows PowerShell 7.6.9 环境以 Get-Command -CommandType Application 检查 PATH。rg 16.0.0、jq 1.8.2、Mike Farah yq 4.54.3 和 zstd 1.6.0 均经版本命令验证，本机命中路径为用户 Scoop 的 shims 目录。Git 为 2.56.1.windows.1，Python 为 3.15.2。使用前按需查询可执行路径；其他机器重新探测。

## 工具选择

初始化笔记称有 31 项，实际主表有 30 行。以下逐行保留用途与回退，并单列笔记正文明确讨论的第 31 个候选 cargo-binstall，作为安装辅助工具。

| 工具 | 优先使用场景 | 回退与边界 | 本机 PATH |
| --- | --- | --- | --- |
| [ripgrep（`rg`）](https://github.com/BurntSushi/ripgrep/blob/master/GUIDE.md) | 首选文本搜索；`rg --files` 枚举仓库文件 | 对照 `grep`；缺失时用 `Select-String` 等，注意忽略规则、隐藏项及二进制 | 可用 |
| [ugrep](https://github.com/Genivia/ugrep) | 需要其搜索能力或 grep 兼容选项时使用 | 对照 `grep`；逐项验证实际选项，不宣称所有 grep 行为完全等价；自动化避免 TUI | 未找到 |
| [fd](https://github.com/sharkdp/fd) | 按文件名、路径、类型筛选文件 | 对照 `find`；回退 `Get-ChildItem` 等；注意隐藏项、忽略规则及正则/字面量差异 | 未找到 |
| [bat](https://github.com/sharkdp/bat) | 查看文件、行号和指定范围 | 对照 `cat`；回退原生读取或 `Get-Content`；自动化关闭分页和颜色 | 未找到 |
| [sd](https://github.com/chmln/sd) | 适合其字符串/正则语义的文本替换 | 对照 `sed`；先核验替换范围、捕获组和文件编码；补丁类修改仍按 harness 规定执行 | 未找到 |
| [eza](https://github.com/eza-community/eza) | 目录列表和树形浏览 | 对照 `ls`/`tree`；按平台核验支持，限制递归深度，不解析图标和彩色展示作为数据 | 未找到 |
| [erdtree（`erd`）](https://github.com/solidiquis/erdtree) | 结合目录树与磁盘占用查看目录 | 对照 `tree`/`du`；限制扫描范围，区分目录展示与精确存储统计 | 未找到 |
| [dust](https://github.com/bootandy/dust) | 定位大文件、目录及磁盘占用分布 | 对照 `du`；注意逻辑大小、分配空间和权限造成的统计差异 | 未找到 |
| [duf](https://github.com/muesli/duf) | 查看文件系统容量和挂载信息 | 对照 `df`；容器、网络盘和挂载可见范围以实际环境为准 | 未找到 |
| [hyperfine](https://github.com/sharkdp/hyperfine) | 重复测量命令耗时、比较候选方案 | 对照 `time`/`Measure-Command`；控制预热与缓存；Windows 默认 shell 为 `cmd.exe`，依赖 PowerShell 语义时显式选择 `--shell pwsh` | 未找到 |
| [tokei](https://github.com/XAMPPRocky/tokei) | 按语言统计代码、注释及空行 | 对照 `cloc`；记录排除目录及统计口径，不用行数替代质量评价 | 未找到 |
| [hexyl](https://github.com/sharkdp/hexyl) | 有界查看二进制的十六进制内容 | 对照 `xxd`/`hexdump`；二进制转换和编辑另核验所需工具，避免输出敏感数据 | 未找到 |
| [jq](https://jqlang.org/manual/) | JSON 查询、转换及条件判断的默认选择 | 回退项目解析库或 PowerShell JSON cmdlet；保留类型和退出码语义，不用正则代替 JSON 解析 | 可用 |
| [jaq](https://github.com/01mf02/jaq) | 已确认过滤器兼容时的 jq 替代候选 | 不保证与 `jq` 完全等价；先验证项目实际过滤器、模块和错误行为 | 未找到 |
| [yq（Mike Farah）](https://github.com/mikefarah/yq) | YAML 等结构化配置的查询与修改 | 明确实现和版本；与其他同名 `yq` 的参数不通用；写回后检查注释、样式及数据语义 | 可用 |
| [Miller（`mlr`）](https://github.com/johnkerl/miller) | CSV、TSV、JSON 等记录数据的筛选与转换 | 对照 `awk`/`cut` 等组合；遵循真实格式、引号和字段类型，不直接按逗号切 CSV | 未找到 |
| [qsv](https://github.com/dathere/qsv) | CSV 数据处理、校验和统计 | 对照 CSV 脚本及文本管道；按发行变体、实际子命令和资源需求核验能力，不默认全部操作恒定内存 | 未找到 |
| [git-delta（`delta`）](https://github.com/dandavison/delta) | 提升人工审阅 diff 的可读性 | 对照普通 diff 展示；自动化关闭分页，机器处理保留 `git diff` 的原始输出 | 未找到 |
| [difftastic（`difft`）](https://github.com/Wilfred/difftastic) | 对支持的语言比较语法结构差异 | 对照逐行 `diff`；结构视图辅助审阅，变更范围及补丁仍核对 `git diff` | 未找到 |
| [tailspin（`tspin`）](https://github.com/bensadeh/tailspin) | 日志高亮与人工定位 | 对照 `tail`/`less` 的日志展示；先核验分页、跟随和颜色设置，机器解析优先原始日志 | 未找到 |
| [plocate](https://sources.debian.org/src/plocate/1.1.18-1/README) | Linux 环境中利用已有索引查找文件名 | 对照 `locate`；依赖索引覆盖及新鲜度，命中后检查文件；无适用索引时用 `fd`/`rg --files`，不为局部查找默认扫描整盘建库 | 未找到 |
| [pigz](https://zlib.net/pigz/) | 需要 gzip 格式时进行并行压缩 | 对照 `gzip`；不把压缩的并行收益套用到所有解压阶段，核验线程与内存预算 | 未找到 |
| [zstd](https://github.com/facebook/zstd) | 消费端支持 Zstandard 时的压缩候选 | 对照 `gzip`/`xz` 等方案；依据格式合同、压缩率、耗时和内存测量选择，不直接改制品格式 | 可用 |
| [ouch](https://github.com/ouch-org/ouch) | 统一入口处理其支持的压缩及归档格式 | 对照 `tar`/`unzip` 等；核验具体格式和选项，解压前确认目标目录及路径安全 | 未找到 |
| [aria2（`aria2c`）](https://aria2.github.io/) | 文件下载、续传及适用的并发下载 | 对照 `wget`/`curl` 的下载用途；遵守服务限流，校验制品，避免凭据进入参数或日志 | 未找到 |
| [fzf](https://github.com/junegunn/fzf) | 候选集合的模糊筛选 | 自动化使用 `--filter`；精确匹配优先 `rg`，不启动等待 TTY 选择的流程 | 未找到 |
| [xh](https://github.com/ducaale/xh) | 适合其语义的 HTTP 请求与调试 | 对照 `curl`/HTTPie；不假定参数相同，核验请求体、认证、重定向及失败退出码 | 未找到 |
| [doggo](https://github.com/mr-karan/doggo) | DNS 查询与排障 | 对照 `dig`/`nslookup`；按任务明确解析器、记录类型及传输方式 | 未找到 |
| [procs](https://github.com/dalance/procs) | 筛选和查看进程信息 | 对照 `ps`；回退 `Get-Process` 等；平台支持和可见字段以当前版本为准 | 未找到 |
| [watchexec](https://github.com/watchexec/watchexec) | 开发期间监听文件变化并运行命令 | 对照轮询脚本；适合有意持续运行的任务，设置忽略范围并管理子进程和退出清理 | 未找到 |
| [cargo-binstall](https://github.com/cargo-bins/cargo-binstall) | 已授权安装 Rust CLI 时优先匹配官方预编译制品 | 缺包可能回退编译。若要求免编译，限定二进制策略并验证结果；可选工具使用本表回退 | 未找到 |

## 非交互执行

选择满足当前格式、平台、架构和内存预算的工具。优先可信发行制品并核对版本和校验信息；mise 或 aqua 的后端行为需分别核验。限制搜索目录、输出、颜色和分页。rg 的 1 通常是无匹配，--max-count 按文件限制；jq -e 的 1 表示最后值为 false/null，4 表示没有有效输出。解析结构化数据保留类型。记录真实退出码，参数与代码分开传递。

在 Windows 与 WSL、容器或其他沙箱间传输 Git 仓库时，在源端启动仅目标环境可达的临时只读 Git 服务，从目标端 clone 或 pull，必要时 merge；核对分支和提交后关闭服务。未提交内容需要单独协商，不用跨文件系统复制工作树来冒充 Git 同步。当前工程已初始化本地 Git 仓库（`master` 分支，初始提交 `42ea282`）。

## Windows

优先 PowerShell 7，独立的无交互进程按需使用 -NoLogo -NoProfile -NonInteractive；若命令依赖 profile，先核实前提。使用明确的可执行文件、参数数组、单引号和 -LiteralPath。多行文字用 here-string。PowerShell 原生命令传参取决于版本和 $PSNativeCommandArgumentPassing。JSON 序列化不能替代 shell 转义。新文本明确 UTF-8，修改时保护原有 BOM、换行和结尾。

关键 cmdlet 使用 -ErrorAction Stop，原生命令后立即保存 $LASTEXITCODE。后台辅助进程用隐藏窗口并跟踪 PID、超时、日志和退出。递归移动或删除前核验最终路径与链接目标，始终在同一 shell 操作。区分权限、启动器和脚本失败，按实际环境处理。
