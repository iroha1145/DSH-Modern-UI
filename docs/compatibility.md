# 官方宿主向后兼容

使用未经修改的官方 DSH 发布包，以及同一份预编译 Modern UI 核心。安装器不重建后端，不修改官方 JS、前端 dist 或原生模块，也不要求消费者安装编译器。

## 兼容矩阵

运行 `node tests/compat/chat-contract.mjs` 可以核对官方聊天接口。默认在仓库外分别安装十三个官方宿主，覆盖 `0.2.1-rc.2` 至 `0.2.1-rc.4`、`0.2.2-rc.1` 至 `0.2.2-rc.5`、`0.3.0-rc.2` 至 `0.3.0-rc.5` 和 `0.4.0-rc.1`，再从各自的安装目录解析聊天依赖。PR CI 对这十三个版本逐一运行检查。可用 `--host <version>` 单独运行、`--root <仓库外目录>` 保存证据。报告记录实际宿主、聊天版本、平台和路径，`contract.json` 记录发布代码 SHA-256 和公开字段，消费者保留 lockfile。未知版本会明确失败。`0.2.2-rc.2` 起的聊天包经过压缩，官方投影代码取自随包发布的 source map。更早的版本按分区执行已发布的代码。

此检查区分旧版 `compactAnswer` 与新版 `hasNonReplyProcess` 的公开字段和投影语义，并单独保留 Modern 的后续回复、工具过程、对象稳定性与原始复制内容回归。它只验证公开聊天合同和纯投影，不等同于完整宿主、浏览器或平台兼容验证；不会因此扩充 `verifiedHosts`。

| 插件版本 | 官方宿主 | 状态 | 平台 | 日期 |
| --- | --- | --- | --- | --- |
| 0.1.28 | `0.4.0-rc.1` | 范围内未验证。Node 24.22.3 下，本机隔离消费者 11 层全部通过（含 18 项真实浏览器检查），官方控件类名和聊天接口契约核对通过。Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。另在隔离消费者上手动检查了「设置 → 模型」页、会话搜索、轨迹视图，以及「编辑工作区」的改名、添加文件夹和切换主文件夹。候选社区组合为 `dsh-context` 0.101.0 和 `dsh-better-sidebar` 0.36.0。未更改默认安装版本和 `verifiedHosts` | Windows x64（本地）、Linux x64（canary） | 2026-12-27 |
| 0.1.27 | `0.3.0-rc.5` | 范围内未验证。Node 24.22.3 下，本机隔离消费者 11 层全部通过（含 18 项真实浏览器检查），官方控件类名和聊天接口契约核对通过，一行安装、移除和官方界面恢复通过。Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。候选社区组合为 `dsh-context` 0.99.1 和 `dsh-better-sidebar` 0.36.0。官方「电脑操控」的卡片没有用真实功能触发，官方 Desktop 未测。未更改默认安装版本和 `verifiedHosts` | Windows x64（本地）、Linux x64（canary） | 2026-12-26 |
| 0.1.27 | `0.3.0-rc.4`、`0.3.0-rc.3` | 范围内未验证。Linux x64 上的 Upstream canary（隔离消费者 11 层加一行 npm 安装）通过。本机只核对了聊天接口契约和官方控件类名，均通过，没有跑完整的隔离消费者套件 | Linux x64（canary）、Windows x64（本地，部分） | 2026-12-26 |
| 0.1.27 | `0.3.0-rc.2` | 范围内未验证。Node 24.22.3 下用同一份本地插件包完成一行安装、浏览器加载、移除及官方界面恢复。另用隔离宿主和本地模拟模型检查消息收发、后台任务从运行到完成的输出、子智能体列表和团队模式详情。官方控件契约通过。2026-12-26 用适配 rc.5 的代码在 Linux x64 上跑 Upstream canary（隔离消费者 11 层加一行 npm 安装）通过。未更改默认宿主或 `verifiedHosts`。 | Windows x64（本地）、Linux x64（canary） | 2026-12-26 |
| 0.1.27 | `0.2.2-rc.5` | 范围内未验证。Linux x64 上的 Upstream canary（隔离消费者 11 层加一行 npm 安装）通过。本机 Windows x64 的隔离消费者 11 层全部通过（含 17 项真实浏览器检查）。未更改默认安装版本，暂不写进 `verifiedHosts` | Linux x64（canary）、Windows x64（本地） | 2026-12-26 |
| 0.1.27 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-12-26 |
| 0.1.27 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-12-26 |
| 0.1.27 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-12-26 |
| 0.1.26 | `0.2.2-rc.5` | 范围内未验证；本机隔离消费者 11 层全部通过（含 16 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。另据 PR #94 的记录，Windows x64 上的本地独立消费者 11 层、一行安装及移除恢复在 2026-12-12 通过（用的是最后一次标签调整之前的提交），最终提交的插件包另过了 16 项浏览器检查，并用官方可选导入插件核对了入口、弹窗和焦点恢复。未更改默认安装版本，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary）、Windows x64（本地） | 2026-12-13 |
| 0.1.26 | `0.2.2-rc.4` | 范围内未验证；本机隔离消费者 11 层全部通过（含 16 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-12-13 |
| 0.1.26 | `0.2.2-rc.3` | 范围内未验证；本机隔离消费者 11 层全部通过（含 16 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-12-13 |
| 0.1.26 | `0.2.2-rc.2` | 范围内未验证；本机隔离消费者 11 层全部通过（含 15 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。这个官方版本没有导入入口；尚未接入的界面功能与 0.1.19 相同，见更新日志的 0.1.19 一节。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-12-13 |
| 0.1.26 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 15 项真实浏览器检查），官方控件类名核对通过。这个官方版本没有导入入口。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-12-13 |
| 0.1.26 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-12-13 |
| 0.1.26 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-12-13 |
| 0.1.26 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-12-13 |
| 0.1.25 | `0.2.2-rc.5` | 范围内未验证；本机隔离消费者 11 层全部通过（含 14 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-26 |
| 0.1.25 | `0.2.2-rc.4` | 范围内未验证；本机隔离消费者 11 层全部通过（含 14 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-26 |
| 0.1.25 | `0.2.2-rc.3` | 范围内未验证；本机隔离消费者 11 层全部通过（含 14 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-26 |
| 0.1.25 | `0.2.2-rc.2` | 范围内未验证；本机隔离消费者 11 层全部通过（含 14 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。尚未接入的界面功能与 0.1.19 相同，见更新日志的 0.1.19 一节。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-26 |
| 0.1.25 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 14 项真实浏览器检查），官方控件类名核对通过。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-26 |
| 0.1.25 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-26 |
| 0.1.25 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-26 |
| 0.1.25 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-26 |
| 0.1.24 | `0.2.2-rc.5` | 范围内未验证；本机隔离消费者 11 层全部通过（含 14 项真实浏览器检查，其中新增的一项核对「添加工作区」入口可见），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。对比过它相对 0.2.2-rc.2 的源码改动：这一版修复了从 0.2.2-rc.3 起「添加工作区」入口消失的问题；官方新增的可选功能「导入 DeepSeek 聊天记录」尚未接入，见更新日志。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-21 |
| 0.1.24 | `0.2.2-rc.4` | 范围内未验证；本机隔离消费者 11 层全部通过（含 14 项真实浏览器检查，其中新增的一项核对「添加工作区」入口可见），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。与 0.2.2-rc.5 相同，修复了「添加工作区」入口消失的问题。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-21 |
| 0.1.24 | `0.2.2-rc.3` | 范围内未验证；本机隔离消费者 11 层全部通过（含 14 项真实浏览器检查，其中新增的一项核对「添加工作区」入口可见），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。与 0.2.2-rc.5 相同，修复了「添加工作区」入口消失的问题（0.1.23 及更早版本在这个宿主上没有这个入口）。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-21 |
| 0.1.24 | `0.2.2-rc.2` | 范围内未验证；本机隔离消费者 11 层全部通过（含 14 项真实浏览器检查，其中新增的一项核对「添加工作区」入口可见），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。尚未接入的界面功能与 0.1.19 相同，见更新日志的 0.1.19 一节。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-21 |
| 0.1.24 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 14 项真实浏览器检查），官方控件类名核对通过。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-21 |
| 0.1.24 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-21 |
| 0.1.24 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-21 |
| 0.1.24 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-21 |
| 0.1.23 | `0.2.2-rc.3` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。没有对比过它相对 0.2.2-rc.2 的源码改动，官方新增或调整的界面有没有都接上没有核对。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-21 |
| 0.1.23 | `0.2.2-rc.2` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。尚未接入的界面功能与 0.1.19 相同，见更新日志的 0.1.19 一节。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-21 |
| 0.1.23 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-21 |
| 0.1.23 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-21 |
| 0.1.23 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-21 |
| 0.1.23 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-21 |
| 0.1.22 | `0.2.2-rc.3` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。没有对比过它相对 0.2.2-rc.2 的源码改动，官方新增或调整的界面有没有都接上没有核对。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-14 |
| 0.1.22 | `0.2.2-rc.2` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。另用本机真实数据的副本从 0.1.21 演练升级，实际操作了这一版修复的界面。尚未接入的界面功能与 0.1.19 相同，见更新日志的 0.1.19 一节。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-14 |
| 0.1.22 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-14 |
| 0.1.22 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-14 |
| 0.1.22 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-14 |
| 0.1.22 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-14 |
| 0.1.21 | `0.2.2-rc.2` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。另用本机真实数据的副本从 0.1.19 演练升级，实际操作了这一版新增和调整的界面。尚未接入的界面功能与 0.1.19 相同，见更新日志的 0.1.19 一节。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-14 |
| 0.1.21 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-14 |
| 0.1.21 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-14 |
| 0.1.21 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-14 |
| 0.1.21 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-14 |
| 0.1.20 | `0.2.2-rc.2` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过。尚未接入的界面功能与 0.1.19 相同，见更新日志的 0.1.19 一节。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-13 |
| 0.1.20 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-13 |
| 0.1.20 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-13 |
| 0.1.20 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-13 |
| 0.1.20 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-13 |
| 0.1.19 | `0.2.2-rc.2` | 范围内未验证；修复了这个宿主上新建会话失败（0.1.18 及更早版本在它上面不能新建会话）、可续聊的子代理会话不能输入、会话顶栏「更多操作」菜单和 Team 模式开关缺失等问题；Team 任务看板和官方这一版新增的几项界面功能尚未接入，见更新日志。本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过；Linux x64 上的 Upstream canary（同一套 11 层加一行 npm 安装）通过；另用本机真实数据的副本在这个宿主上试装，旧会话可以打开、可以新建会话。只有 macOS arm64 本地和 Linux x64 证据，暂不写进 `verifiedHosts` | macOS arm64（本地）、Linux x64（canary） | 2026-11-13 |
| 0.1.19 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-13 |
| 0.1.19 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-13 |
| 0.1.19 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-13 |
| 0.1.19 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-13 |
| 0.1.18 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过；另用假模型在这个宿主上实测，按需下载的代码着色、公式和可视化回答都加载成功。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-12 |
| 0.1.18 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-12 |
| 0.1.18 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-12 |
| 0.1.18 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-12 |
| 0.1.17 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-12 |
| 0.1.17 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-12 |
| 0.1.17 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-12 |
| 0.1.17 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-12 |
| 0.1.16 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查），官方控件类名核对通过。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-12 |
| 0.1.16 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-12 |
| 0.1.16 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-12 |
| 0.1.16 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-12 |
| 0.1.15 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层全部通过（含 13 项真实浏览器检查）。官方控件类名核对通过：样式表补上了这个版本改了哈希的七个官方样式模块的类名，按钮等官方控件的样式覆盖在这里生效。发版构建只有 macOS arm64 本地证据（发版前的 main 构建另有 Windows x64 本地证据），暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-11 |
| 0.1.15 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-11 |
| 0.1.15 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-11 |
| 0.1.15 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-11 |
| 0.1.14 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层中 10 层通过（含 13 项真实浏览器检查），官方控件类名核对记为未验证：这个版本的官方类名不同，按钮等官方控件的样式覆盖在这里不生效。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-10 |
| 0.1.14 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-10 |
| 0.1.14 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-10 |
| 0.1.14 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-10 |
| 0.1.13 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 11 层中 10 层通过（含 13 项真实浏览器检查），官方控件类名核对记为未验证：这个版本的官方类名不同，按钮等官方控件的样式覆盖在这里不生效。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-10 |
| 0.1.13 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-10 |
| 0.1.13 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-10 |
| 0.1.13 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-10 |
| 0.1.12 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 9 层全部通过（含「刷新后历史图片」浏览器检查）。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-10 |
| 0.1.12 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-10 |
| 0.1.12 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-10 |
| 0.1.12 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-10 |
| 0.1.11 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 9 层全部通过（含「刷新后历史图片」浏览器检查）。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-07 |
| 0.1.11 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-07 |
| 0.1.11 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-07 |
| 0.1.11 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-07 |
| 0.1.10 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 9 层全部通过（含「刷新后历史图片」浏览器检查）。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-07 |
| 0.1.10 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-07 |
| 0.1.10 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-07 |
| 0.1.10 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-07 |
| 0.1.9 | `0.2.2-rc.1` | 范围内未验证；本机隔离消费者 9 层全部通过（含「刷新后历史图片」浏览器检查）。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-07 |
| 0.1.9 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-07 |
| 0.1.9 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-07 |
| 0.1.9 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-07 |
| 0.1.8 | `0.2.2-rc.1` | 范围内未验证；适配了 0.2.2 的图片读取参数、Cordis 4.1 配置位置和模型列表更新事件。本机隔离消费者 9 层全部通过，含新加的「刷新后历史图片」浏览器检查（改动前的代码只挂这一项）。只有 macOS arm64 本地证据，暂不写进 `verifiedHosts` | macOS arm64（本地） | 2026-11-06 |
| 0.1.8 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-06 |
| 0.1.8 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-06 |
| 0.1.8 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-06 |
| 0.1.7 | `0.2.2-rc.1` | 范围内未验证；canary 9 层全部通过（含候选社区组合 dsh-context 0.75.1、dsh-better-sidebar 0.28.0），一行 npm 安装通过。只有 Linux 证据，写进 `verifiedHosts` 会让安装器拒绝其他平台，待多平台 CI 证据后再写入 | Linux x64（CI） | 2026-11-06 |
| 0.1.7 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-06 |
| 0.1.7 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-06 |
| 0.1.7 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-06 |
| 0.1.6 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-02 |
| 0.1.6 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-02 |
| 0.1.6 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-02 |
| 0.1.5 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-01 |
| 0.1.5 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-01 |
| 0.1.5 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-01 |
| 0.1.4 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-01 |
| 0.1.4 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-01 |
| 0.1.4 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-01 |
| 0.1.3 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-01 |
| 0.1.3 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-01 |
| 0.1.3 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-01 |
| 0.1.2 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-01 |
| 0.1.2 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-01 |
| 0.1.2 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-01 |
| 0.1.1 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-11-01 |
| 0.1.1 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-11-01 |
| 0.1.1 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-11-01 |
| 0.1.0 | `0.2.1-rc.5` | 范围内未验证；canary 全部 9 层通过（含候选社区组合），待 Linux CI 证据后写入 `verifiedHosts` | Windows x64（本地） | 2026-10-30 |
| 0.1.0 | `0.2.1-rc.4` | 已验证（默认新装） | Linux x64/arm64、macOS x64/arm64、Windows x64 | 2026-10-29 |
| 0.1.0 | `0.2.1-rc.3` | 已验证 | Linux x64、Windows x64 | 2026-10-29 |
| 0.1.0 | `0.2.1-rc.2` | 已验证 | Linux x64、Windows x64 | 2026-10-29 |
| — | `0.2.3-alpha.2` | 不兼容：插件声明的宿主范围不含 0.2.3 的预发布版，安装器拒绝；Cordis、Schemastery 的 alpha 版也不满足插件的 peers（同 0.2.2-alpha.2）。用 0.1.24 手工放宽范围做的本机演练里，MCP 层失败（官方 Cordis 去掉了 `ctx.root`，Modern 自带的 MCP 客户端还在读它），官方控件类名核对未通过（类名格式改了）；跳过 MCP 层后，配合 dsh-better-sidebar 0.33.0，14 项真实浏览器检查全部通过。源码对比还发现多处界面接口变化，留给后续版本适配；0.1.25 没有改这些部分 | macOS arm64（本地） | 2026-11-26 |
| — | `0.4.0-alpha.1`、`0.4.0-alpha.2` | 开发通道，超出当前宿主范围，安装器拒绝。未做运行时验收。见 [#102](https://github.com/iroha1145/DSH-Modern-UI/issues/102) | — | 2026-12-26 |
| — | `0.3.0-alpha.1` | 开发通道，超出当前宿主范围。官方渲染器使用 React 19，Cordis 和 Schemastery 使用 alpha 版本，与当前 peers 不匹配。仅核对发布包和公开接口，未做运行时验收。见 [#93](https://github.com/iroha1145/DSH-Modern-UI/issues/93) | — | 2026-12-12 |
| — | `0.2.2-alpha.2` | 已知不兼容：Cordis/Schemastery alpha peers 与插件 peers 不匹配，安装器拒绝 | — | 2026-10-30 |

### 用户消息与侧栏扩展

`0.3.0`（rc.2 起，下同）和 `0.4.0` 的普通用户消息支持 `conversation.chat.user.before` 和 `conversation.chat.user-actions`。操作按钮由扩展提供，只有已取得消息 ID 的普通用户消息会调用操作列表。Modern UI 不依赖 Rewind，也不负责回退或还原工作区文件。

在展开的侧栏中，悬停或用键盘聚焦可取消固定的入口，点图钉即可将它移入「更多」。在「更多」中用图钉重新固定；「插件」入口始终保留。图标和行尾内容分别通过 `sidebar.panel.icon`、`sidebar.panel.trailing` 渲染，固定状态仍由原来的侧栏存储管理。

### 会话内容和工作区通知扩展

从 `0.3.0` 起，`conversation.hero.frame` 包裹对话滚动区，只有非嵌入式首页启用首页装饰。`conversation.input.placeholder` 可按会话提供空输入框提示；没有扩展接管时使用原提示，不覆盖正在编辑的文本或排队提示。

`conversation.chat.markdown.fence` 按代码块语言分发。扩展可包装或替换内容，例如官方操作卡片扩展会隐藏 `action-card` 源码。普通代码、公式、差异和 Modern UI 的交互内容仍按各自的规则显示。

工作区按通知类型调用 `workspace.toast`，扩展可以通过 `workspace.toast.content` 复用 Modern UI 的外观、操作按钮和关闭行为。这些接口只负责显示，不会自动执行卡片操作或批量归档会话。

### `0.4.0` 的新接口

Modern UI 替换了官方的侧栏、对话、工作区和模型选择模块，所以这些模块在 `0.4.0` 新增的对外接口由 Modern UI 提供：

- 官方「设置 → 模型」页通过 `modelDirectories` 读取模型目录（`readCatalog()`、`refreshCatalog()`、`catalogState`）。缺少这些方法时该页是空白的，所以 0.1.27 不能用在 `0.4.0` 上。
- 工作区可以包含多个文件夹。侧栏菜单里的「重命名」换成「编辑工作区…」，可以改名、增删文件夹和指定主文件夹；新会话在主文件夹里打开。是否提供这个入口取决于宿主的工作区控制器有没有 `updateEnvironment`，不看版本号。没有文件夹权限的访问者只能改名。
- 搜索会话时先显示已经找到的结果。宿主还在建立索引时，Modern UI 会自动重试，不会过早显示「没有匹配」。
- `conversation.hero.headline` 可以替换首页问候语，`conversation.input.model.teamIcon` 可以替换团队模式开启时选项按钮的图标。

下列 `0.4.0` 的改动没有跟进，不影响已有功能：

- `conversation.hero.workspace.mark` 和 `sidebar.workspaces.header.action` 只供可选的「远程机器」插件使用，默认安装里没有它。
- `conversation.input.reference.icon` 在官方发布包里没有注册者，引用仍显示标准图标。
- 排队消息的「继续」按钮、会话面板移动时的过渡动画、模型翻译失败的专用提示、子智能体计数的新文案。

### 提问卡片与宿主超时

`0.3.0-rc.3` 起，插件可以给阻塞提问设置由宿主执行的超时。提问卡片显示剩余秒数；在卡片上移动鼠标、聚焦或按键后，宿主取消这次超时，问题一直等待回答。倒计时期间输入框不会自动获得焦点，否则等于替用户取消了超时。

Modern UI 的提问卡片只排在官方普通提问卡片之前。插件用负优先级在 `conversation.composer` 上为自己的提问注册的专用卡片（例如官方「电脑操控」的授权和首次使用说明，优先级 `-1`）照常优先显示。

### Windows 上的官方文件核对

独立安装器在启动、升级、回滚和加装社区插件时，逐个核对官方包里的文件。`0.3.0` 起的「电脑操控」辅助程序在 Windows 上会往自己的目录追加日志 `@deepseek-ai/dsh-cua-windows/native/bin/<架构>/dsh-cua-windows.log`，核对时只排除这一个文件。其他新增或改动的文件、符号链接仍会让安装器停下并报 `Official files changed`。

### 官方导入入口

`0.2.2-rc.3` 至 `0.2.2-rc.5` 提供 `sidebar.session.action`。启用官方的可选导入插件后，有相应权限的用户可以在「新会话」旁打开导入窗口。文件选择、权限检查和导入过程仍由官方插件处理。旧宿主保留原来的新会话按钮，无需开启导入。

`0.3.0-rc.2` 起，侧栏仍声明这个槽位，但官方导入插件改为注册到 `settings.general.group.data.item`，入口在「设置 → 通用设置 → 数据管理」，「新会话」旁不再有导入按钮。

在 `0.2.2-rc.5` 隔离实例上用 Chromium、Firefox 和 WebKit 检查了展开的侧栏、收起的侧栏和手机抽屉。按 Enter 打开官方对话框，按 Escape 关闭后焦点回到导入按钮。手机上再按一次 Escape 关闭抽屉，焦点回到导航按钮。未上传聊天归档。截图使用示例工作区和本地测试模型。

![DSH 0.2.2-rc.5 网页版的新增入口和官方导入窗口](compatibility/import-0.2.2-rc.5.png)

### 官方 Desktop

| 插件版本 | Desktop 版本 | 内嵌 DSH | 平台 | 结论 | 日期 |
| --- | --- | --- | --- | --- | --- |
| 0.1.28 | `0.4.0-rc.1`（Electron 44.11.5） | `0.4.0-rc.1` | Windows x64 | 部分支持。独立配置实测安装、17 项界面检查、系统配色跟随、窄窗口、移除后恢复官方界面、重新安装，全部通过。首次引导按跳过处理。原生文件拖出、多窗口和 macOS 实机未验收 | 2026-12-27 |
| 0.1.26 | `0.2.2-rc.5`（Electron 44.7.0） | `0.2.2-rc.5` | Windows x64 | 部分支持。独立配置实测安装、会话收发、附件、取消、主题跟随、重启后历史和设置保留、移除及重装。首次引导按跳过处理。原生文件拖出、多窗口和 macOS 实机未验收 | 2026-12-12 |
| 0.1.0（含首次引导修复） | `0.2.1-rc.5`（Electron 44.7.0） | `0.2.1-rc.5`（范围内未验证） | Windows x64 | 部分支持：Web Client 12 项检查、外壳标记、主题跟随、窄视口、移除/重装全部通过；首次引导记为已跳过；原生桥能力未验证 | 2026-10-30 |

Desktop 不在 npm，canary 覆盖不到。每个 Desktop 版本单独运行 `tests/compat/desktop.mjs` 并补人工清单。历史记录见 [Desktop 0.2.1-rc.5 验收记录](compatibility/desktop-0.2.1-rc.5.md)。

在 Windows Desktop `0.2.2-rc.5` 内通过 CDP 将视口设为 720×820，输入区可见，横向溢出为 0。收起侧栏后，包含导入按钮的控制区右边界为 118 px，原生菜单起点为 126 px。视口缩到 520×740 后，导航从 40 px 高的标题栏下方开始。这里测量的是渲染视口，未拖动原生窗口。与 `dsh-context@0.75.1` 同时启用时，两个视图若都显示「编队」，Modern UI 会将自己的标签改为「子智能体会话」，两者仍可独立选择。

Windows 同时测试多个配置时请留意共享文件。官方 `0.2.2-rc.5` 的 `dsh-client-modules` 用文件修改时间、状态变更时间和长度计算资源版本。实测另一个配置安装和移除同一插件时，pnpm 硬链接的状态变更时间随之变化，Desktop 出现插件脚本 404 和空白窗口，文件内容的 SHA-256 保持不变。桌面验收脚本现在为测试配置使用 pnpm 的复制模式，并为响应读取设定失败超时。实际使用中建议完全退出 Desktop 再安装或移除插件，避免在其他配置同时更改同一插件。

新宿主由每天的 [Upstream canary](../.github/workflows/upstream-canary.yml) 先行验证，通过后按 [CONTRIBUTING.md](../CONTRIBUTING.md#接纳新的官方宿主版本) 加入本表与 `verifiedHosts`。

## 支持范围与唯一清单

[`scripts/distribution/compatibility.json`](../scripts/distribution/compatibility.json) 是版本、平台、官方 URL/SRI、私有运行时和社区组合的唯一清单。构建从它生成插件 engines/peers/compatibleHost、默认 community-lock 和预览元数据。

- 插件声明宿主范围 `hostRange` = `>=0.2.1-rc.2 <0.3.0-0 || >=0.2.2-rc.1 <0.3.0-0 || >=0.3.0-rc.2 <0.3.1-0 || >=0.4.0-rc.1 <0.4.1-0`，写进 `engines.dsh`、`dsh.compatibleHost` 与全部 `@deepseek-ai/dsh-*` peers。安装器、canary 和 pnpm 按 npm 规则判断预发布版本；官方宿主检查 `engines.dsh` 时启用 `includePrerelease`，也可能放行 `0.2.2-alpha.*` 等其他 `0.2.x` 预发布版。前两段的上界 `<0.3.0-0` 不包含任何 `0.3.0` 预发布版。
- 第三段放行 `0.3.0-rc.2` 起的 `0.3.0` 候选版和正式版，不包含 `0.3.0-rc.1`、alpha 和 `0.3.1` 起的版本。这些版本为 `unverified`，不改变默认安装版本和社区插件组合。客户端使用宿主的 `models.catalog`，旧宿主继续使用 `session.modelCatalog`；主视图请求 `conversation` 子要素，并通过 `conversation.chat.aside` 承载官方会话面板。
- 第四段放行 `0.4.0-rc.1` 起的 `0.4.0` 候选版和正式版，不包含 `0.4.0` 的 alpha 和 `0.4.1` 起的版本，同样为 `unverified`。官方 `0.4.0` 在启动和安装插件时都会检查 `engines.dsh`，不符合的插件会被跳过或拒绝。
- `0.3.0-rc.2` 至 `rc.5` 和 `0.4.0-rc.1` 的官方 CLI 声明 Node `^24.22.3 || >=26.13.1`。测试这些版本请用 Node `24.22.3` 或同一主版本的更新补丁；默认发行包附带的 `24.22.1` 不满足该宿主要求。安装到已有 DSH 的插件使用宿主运行时。
- `verifiedHosts`（rc.4、rc.3、rc.2）是跑过完整兼容套件、带官方 SRI 与社区组合的版本；默认新装仍为 rc.4。
- 范围内但未验证的版本（例如未来的 `0.2.1` 正式版）可以安装：安装器打印警告，从 npm registry 元数据取官方 tgz 的完整性，只开放已验证宿主出现过的平台，不附装社区插件。
- 安装器对 `knownBroken` 中的版本与范围外的版本（`0.3.0-rc.1`、`0.3.1`、`0.4.0` 的 alpha、`0.4.1` 起、更早的 rc）直接拒绝。
- rc.4 保留 Linux x64/arm64、macOS x64/arm64、Windows x64 的既有成品安装范围；rc.3、rc.2 限定 Linux x64 与 Windows x64。
- Node 要求 major 24（`engines.node` = `>=24.0.0`，私有运行时下载 `24.22.1`）；pnpm 固定 `11.28.5`。`@deepseek-ai/cordis` / `@deepseek-ai/schemastery` peers 为 `^4.0.5` / `^3.18.5`，`react` 与 `react-dom` 均为 `^18.3.0 || ^19.3.1`，记录在 `compatibility.json#platformPeers`，构建时写入包的 peerDependencies。支持旧 DSH 不等于支持旧 Node、旧浏览器或数据格式降级。
- 真实浏览器核心验收使用 Chromium/Edge。官方 Desktop（Electron）内的 Web Client 检查、Windows 标题栏标记、系统主题跟随、窄视口与 bundle 移除/重装已在 Desktop 0.2.1-rc.5 / Windows x64 通过；原生文件拖出、多窗口、「Open In…」、原生目录选择器、macOS 外壳与最大化/全屏覆盖层只有人工清单，尚为 **unverified**，逐项见 [Desktop 验收记录](compatibility/desktop-0.2.1-rc.5.md)。WebKit、触屏、真实外部收费 provider、旧定制 web/search 会话继续写入均为 **unverified**。

版本清单与当前源提交的 CI 报告共同界定验收。`compatibility-<host>-<platform>` 在 Linux x64 与 Windows x64 分别生成分层 JSON、日志和截图；五个平台的 `consumer-*` 产物只证明实际安装、加载自检和官方文件完整性，不能替代浏览器检查。失败或 unverified 层不能计为通过。

## 已核对的接口边界

首轮源码基线为 main `bcb89a86adc07c86234b58a5eac01dc4b67bb7c3`，包含尚未合并的 PR #14 `27fc449f2aaa8f4b780e2c85f84e8f8a2facc29e` 的答案空白及普通 group 修复。没有回退或覆盖这些修复。开始时没有 Modern UI 的公开 npm 包或 GitHub Release；分发只使用实际 CI/本地预编译产物。

三个官方宿主使用各自的真实发布依赖闭包。rc.3/rc.4 的 306 个已安装官方包未发现 exports 差异；rc.2 缺少后续新增的 `dsh-client-ui-entry-customization`，Modern 不静态导入或声明依赖该模块。关键加载条件由实际官方 loader 验收，不能仅凭该静态对比宣称兼容。

三个版本的公开 `ChatTurnProcessPresentation` 都包含 `compactAnswer`。Modern 现在按公开语义实际派生该字段，并将其纳入对象稳定性比较。`hasNonReplyProcess` 是可选的 Modern 扩展，读取纯官方 snapshot 时回退公开的 `hasExternalProcess`。注册边界不再用 `unknown → never` 抹掉契约差异。最早收尾回复及其后续答案保持可见，工具过程可折叠，整段复制保留原始空白。

Host 绑定接受并保留 `disabled` 的缺失、null、false；true 继续禁用。真正 `!!js` 动态条件不求值，需要明确迁移。普通 `group:false/null`、metadata 和未知字段保留，真正嵌套组仍拒绝自动转换。历史空表恢复仍依赖原备份、完整前缀和摘要链。

## 一个安装入口

解压实际预编译预览目录后，新安装默认选择 rc.4。显式选择已支持的旧宿主：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ./install.ps1 -Root 'D:/DSH/program' -DataHome 'D:/DSH/data' -BackendVersion '0.2.1-rc.3'
```

```sh
DSH_MODERN_BACKEND_VERSION=0.2.1-rc.3 sh ./install.sh '/path/to/program' '/path/to/data'
```

已有官方宿主使用同一预览里的入口，自动读取其实际版本，不升级整个后端：

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ./install-existing.ps1 -Backend 'D:/official/node_modules/@deepseek-ai/dsh/package.json' -Root 'D:/DSH/program' -DataHome 'D:/DSH/data'
```

```sh
sh ./install-existing.sh '/path/to/official/node_modules/@deepseek-ai/dsh/package.json' '/path/to/program' '/path/to/data'
```

已有 managed 安装默认保留原后端版本（不设 `DSH_MODERN_BACKEND_VERSION` 时独立安装入口沿用原宿主，不会顺带升级）。显式版本与实际后端不一致、未知版本或未验收平台会在 staging 前拒绝；`install-existing` 入口只读取所给官方包的实际版本，忽略这个变量。同一 program root 的已选安装不能切换宿主版本：复用已有官方 DSH 时不要原地升级那份官方包，否则启动器的官方文件核对和重装都会拒绝（报错会写出记录版本与实际版本）；`uninstall` 也不清除这层绑定，它把选择存进 `recovery.json`，再次安装会读回。新 program root 不会自动识别其他安装曾写入该 data home 的版本，因此必须使用隔离数据副本，由目标版本的官方读取器核验。下载来源、SRI、依赖真实解析、安装回执和启动诊断均记录实际宿主。

初次采用非 web profile 时显式传 `-FromProfile`、`--from-profile`（JS existing 入口）或 `DSH_MODERN_FROM_PROFILE`；不猜测哪个 profile 正在运行。它只用于初次采用：已托管的 program root 再传一个不同的 profile 会在备份前拒绝，升级时不要保留这个变量。安装前根据候选包实际 owner patch 检查原有效配置。自定义 owner ID、重复或嵌套 owner、计算型 activation 会在停用官方 owner 前拒绝，需要人工适配；不会追加永久 disabled 覆盖来掩盖冲突。

## 社区插件

已验证组合为 `dsh-context@0.75.1` 和 `dsh-better-sidebar@0.28.0`。本项目不再默认捆绑安装它们：npm 用户按需自行 `dsh plugin add`，隔离安装器需显式 `-WithCommunity`／`DSH_MODERN_WITH_COMMUNITY=1`。兼容回归与 consumer CI 仍安装这一组合，分别验收真实会话统计、文件读取/编辑保存。已有用户版本、配置、禁用状态及未知 metadata 保留，不自动升级或降级。清单以外的插件版本和依赖私有 DOM/内部方法的插件不自动承诺兼容；另一套完整聊天/布局 owner 需单独审查。

`dsh-plugins-store@0.1.4` 不再作为新安装默认项。真实双 profile 检查发现它将库存和移除作用于 `web`，安装端点还因安装计划二次校验返回 502。它没有公开的 profile 适配入口，因此未改写该发布包或抢占其路由；已有用户安装保留，但不列为兼容通过。使用官方插件管理界面操作当前 profile。详细证据、可复现入口及独立上游修复方案见 [Store 0.1.4](compatibility/store-0.1.4.md)。

## 可重复验收

维护者使用固定 Node 后运行：

```sh
npm ci --ignore-scripts
npm run test:compat
```

这条命令先构建预编译包，然后在仓库之外建立独立消费者。已有产物可省去维护者构建：

```sh
npm run test:compat -- --preview /path/to/precompiled-preview --host 0.2.1-rc.3 --root /path/to/isolated-test-root --browser /path/to/chromium
```

消费者实际只安装官方发行物和预编译包。`--state` 仅供复用带专用标记的隔离测试安装，不能指向日常使用的数据目录。浏览器驱动可通过 `COMPAT_TEST_DRIVER` 指向只安装 Playwright 的独立工具目录；该目录不用于解析任何 Host API。

报告区分 installation、Host MCP、生命周期、官方联网配置、browser、失败恢复、官方完整性与非目标数据保护。模型和外部服务为本地确定性夹具；Cordis、loader、pluginManager、tools、Session、slots、renderer、React 等都来自对应实际宿主。浏览器同时检查插件真实 active、共享模块身份、消息/工具/答案/附件/模型、标准扩展槽、社区操作、设置保存及真实 Host 重启。

每个消费者保留带摘要校验的 `official-source-ledger.json`，记录官方依赖版本、真实路径、来源和 SRI。浏览器另记录共享模块身份及来源；React/React DOM 的版本取实际运行时导出，未公开版本的内置模块记录所属官方 frontend release。答案验收明确使用 `foldedReplies: final`，要求最早及后续答案可见、工具结果和旁白均随过程折叠；默认保留全部回复的模式不因此改变。

Host 重启会释放官方内存 changes summary。仅在真实重启后，精确 `/api/changes.summary` 返回 404 且正文为 `Change summary unavailable.` 时记录为预期的 missing 状态；其他失败请求不能借此豁免。测试主动停止的旧 origin 断连单独记录。

## 失败与回滚

配置转换发生在新 profile 副本中；切换前检查来源、模块准入和实际启动。失败的升级保留旧 current.json、原 profile 与非目标数据，删除本次失败 generation/profile，并保留已验证的数据备份。验收使用真实会抛错的 staged 插件，要求确认其 apply 已执行，防止把网络失败冒充回滚验收。

取消 Modern bundle 恢复七个官方界面 owner；第三方条目与配置不随之删除。显式 Host 替代绑定仍引用 Modern 包时，不应直接删包，应先通过正常配置恢复对应官方条目。程序/profile 回滚不会降级共享会话数据。联网始终由官方工具配置和插件启停控制，不恢复自定义会话联网开关。
