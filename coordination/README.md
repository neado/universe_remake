# ATLAS DRIFT：GitHub 多 Dot 协作

## 开工信号
只认远端 atlas/development 中的 coordination/READY.json：signal 为 **ATLAS-DOT-READY v2**、state 为 OPEN。聊天、个人提交、未合并的 PR、旧克隆和协调分支内的副本均不算。暂停时由协调员把 state 改为 PAUSED；检查失败时不写文件、不领单。已有任务先停止新增改动，等待下一次同步。

## 每个 Dot 只配置一次
给每个独立 Dot 一个固定且唯一的小写 ID（例 dot-c）和偏好的工作组。每个 Dot 有编号 1–7 的七个槽，所有子代理使用同一个 Dot ID，不要另起七个身份。每槽一次运行一个子代理、领取一个天体；同一槽的唤醒不重叠，有多少可用子代理就开多少槽，不预占空槽。它打开这份私有仓库后，读 AGENTS.md 和本文；从已授权的每次定时唤醒运行 status、next。若没有唤醒能力，由可用入口启动该 Dot；Git/GitHub 不能凭 git pull 主动唤醒闲置 Dot。本仓库不暗中设置 Git 钩子，也不运行他人提交中的任意指令。
可把下列内容一次交给每个 Dot，之后不再逐轮催：

> 你负责私有仓库 neado/universe_remake 的独立天体任务，固定工作者 ID 是【替换成独有 ID】。每次唤醒先更新干净的 atlas/development 协调副本并 fetch 全部分支并用 node tools/dot-coordination.mjs status 与 next 检查。如果远端 atlas/development 没有有效 v2 READY 信号、GitHub 不可达或领单冲突，保持只读，不猜状态。每个子代理使用相同的固定 Dot ID、独有的 `--slot 1` 到 `--slot 7`，优先续跑该槽认领的目标；空闲槽可认领一项并使用独立工作树，严格遵守文件边界。完成后以同一目标 ID 提交候选补丁和证据，其他 Dot 复验通过后才算完成。不要发给未授权的人，不替协调员合并，也不改 main。

## 一轮怎么走
1. 拉取开发入口：git fetch origin；在干净副本切换 atlas/development 并 git pull --ff-only。完整 Git 历史才能核查包含关系；浅克隆先 git fetch --unshallow origin。
2. 审计全部远端头：node tools/dot-coordination.mjs status。返回分支名称、相对开发分支 ahead/behind、是否被包含。ahead>0 表示具有开发分支未包含的提交，不等于可直接合并；等价补丁另审。type=claim 是旧目标锁，type=claim-ledger 是新的领单账本，两者都不算待合的业务代码。远端可读失败就停止。
3. 查任务：node tools/dot-coordination.mjs next --worker dot-c --slot 2 --lane nearby。工作组有 extreme、heat-light、nearby、fictional-zones；不是权限边界，不传 --lane 可跨组。已有该槽领单会优先返回，不另外给该槽新任务；其他空槽仍可领。同一 Dot 一轮分发时，从候选列表给不同空槽分配不同 ID，再并行尝试领取；有冲突时先刷新候选，未领到不开始编辑。local_verified 是本地验收，不表示功能已推 GitHub；active_external 是旧流程在办/交接；integrated、blocked 和已有锁都不可领。
4. 领目标：node tools/dot-coordination.mjs claim --worker dot-c --slot 2 --id <id>。只向 `atlas/dot-claims-v2` 账本快进追加一条包含目标 ID、Dot ID 和槽号的记录。同目标或同槽的并发请求只有一个能成功；旧目标未完成时不能换单。已登录 Git 和 GitHub 连接器可用同一账本。不能登录、没有写权、服务器拒绝或结果不明时不进入编辑；重新跑 status 核对锁。不要开两个同 ID 的醒来任务。不会删除或覆盖已有目标锁或账本历史；有丢失会话由协调员核实后处理。旧版 v1 领取记录归槽 1，沿用原工作分支，不必重新领取；先在干净的开发分支副本更新协作工具；回到原工作树后，用更新版脚本的绝对路径执行 guard，不用把工具改动合进自己的天体分支。省略 `--slot` 时默认 1。
5. 在返回的 base 和 workBranch 上建立独立工作树或单独克隆，不共享前台浏览器、输出或缓存。只在 src/celestial-observers/<id>/、tools/celestial-tests/<id>/、docs/celestial/<id>/ 修改文件。跨目标公共渲染器、主入口、目录、工具、队列、GitHub 配置、其他目标文件一律由集成负责人接线；自己提建议和接口，不先改。node tools/dot-coordination.mjs guard --worker dot-c --slot 2 --id <id> 会验证最新锁、分支以及实际已提交/已暂存/未暂存/未跟踪变更。它是本地检查，不等同于服务器权限保护。
6. 证据交接是一个物理 ID 一份：稳定别名和各入口、冻结产品 SHA、NASA/JPL/ESA/原始论文或合理模型边界、测试、允许文件清单、补丁、8–16 张明确标注的独立真实截图和原图 SHA。仅统计真实游戏入口中取得的全视口原图；组件、独立预览、外部参考图只能附在候选材料里，不能计入交图。新交接须通过[原生验收规范](NATIVE_ACCEPTANCE.md)；窄屏不是手机真机。不要伪造观察、用相似图凑数或用文档代替原生操作。可提交自己的工作分支候选 PR 到 atlas/development，但由授权协调员审批、集成和正式验收。
7. 集成负责人确认无交叠、同一构建实际复核所有要求入口并统一写队列。接受并交图才记完成；本地已做却未发布不能说已合入。禁止自行保护/解锁公共分支、强推已有引用、改 main、发布或部署。


## 只有 GitHub 连接器时

不能直接运行已登录的 Git 时，连接器可以按同一协议操作；不要重新创建 v1 目标锁。使用 Git 数据 API 读取 READY、开发队列、旧 `atlas/dot-claim/<id>` 及 v2 账本。验证账本从 READY 固定的起点向前、每条记录均为单父提交且不改账本的树，目标未被领取、该 Dot 的槽无仍为 open 的旧任务。以刚读取的账本头为**唯一父提交**，以账本树为提交树，将目标、Dot ID、槽号、开发基准、唯一请求号和时间写入同一条领单记录。更新账本分支只能快进（`force:false`），检查远端账本是否真的包含这条记录后才编辑。若并发请求先写成功，原请求不能覆盖；重新读取、重验条件后再选单或重试。两种入口使用同一本账，不能分开放锁。

## 角色与停机
建议 1 个协调/集成 Dot、4 个制作 Dot、1 个独立验收 Dot；可以缩减人数。共享 GPU 上先限制最多两个完整游戏 Chromium，截图卡住时照实标记未完成；可以附组件证据用于诊断，不能替代原生交图。定时醒来要复用同一固定 Dot ID，由 Dot 向空闲槽分发，不重复派发。对没有退出/恢复或有错例的目标写明阻塞；不因为超时自动抢锁。

参考：[Git 工作树](https://git-scm.com/docs/git-worktree)；[Git push 的引用与 lease 语义](https://git-scm.com/docs/git-push)。
