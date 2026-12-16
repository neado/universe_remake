# ATLAS DRIFT：GitHub 多 Dot 协作

## 开工信号
只认远端 atlas/development 中的 coordination/READY.json：signal 为 **ATLAS-DOT-READY v1**、state 为 OPEN。聊天、个人提交、未合并的 PR、旧克隆和协调分支内的副本均不算。暂停时由协调员把 state 改为 PAUSED；检查失败时不写文件、不领单。已有任务先停止新增改动，等待下一次同步。

## 每个 Dot 只配置一次
给每个独立 Dot 一个固定且唯一的小写 ID（例 dot-c）和偏好的工作组。它打开这份私有仓库后，读 AGENTS.md 和本文；从已授权的每次定时唤醒运行 status、next。若没有唤醒能力，由可用入口启动该 Dot；Git/GitHub 不能凭 git pull 主动唤醒闲置 Dot。本仓库不暗中设置 Git 钩子，也不运行他人提交中的任意指令。
可把下列内容一次交给每个 Dot，之后不再逐轮催：

> 你负责私有仓库 neado/universe_remake 的独立天体任务，固定工作者 ID 是【替换成独有 ID】。每次唤醒先 fetch 全部分支并用 node tools/dot-coordination.mjs status 与 next 检查。如果远端 atlas/development 没有有效 READY 信号、GitHub 不可达或领单冲突，保持只读，不猜状态。优先续跑自己认领的目标；空闲时只领取一项、使用独立工作树、严格遵守文件边界。完成后以同一目标 ID 提交候选补丁和证据，其他 Dot 复验通过后才算完成。不要发给未授权的人，不替协调员合并，也不改 main。

## 一轮怎么走
1. 拉取开发入口：git fetch origin；在干净副本切换 atlas/development 并 git pull --ff-only。完整 Git 历史才能核查包含关系；浅克隆先 git fetch --unshallow origin。
2. 审计全部远端头：node tools/dot-coordination.mjs status。返回分支名称、相对开发分支 ahead/behind、是否被包含。ahead>0 表示具有开发分支未包含的提交，不等于可直接合并；等价补丁另审。type=claim 是锁，不算待合的业务代码。远端可读失败就停止。
3. 查任务：node tools/dot-coordination.mjs next --worker dot-c --lane nearby。工作组有 extreme、heat-light、nearby、fictional-zones；不是权限边界，不传 --lane 可跨组。已有本人领单会优先返回，不另外给新任务。local_verified 是本地验收，不表示功能已推 GitHub；active_external 是旧流程在办/交接；integrated、blocked 和已有锁都不可领。
4. 领目标：node tools/dot-coordination.mjs claim --worker dot-c --id <id>。只允许创建不存在的远端 atlas/dot-claim/<id>，该原子锁写入者带唯一请求值，其他 Dot 同时领同一个 ID 会被拒绝。不能登录、没有写权、服务器拒绝或结果不明时不进入编辑；重新跑 status 核对锁。不要开两个同 ID 的醒来任务。不会删除、更新或覆盖既存锁；有丢失会话由协调员核实后处理。
5. 在返回的 base 和 workBranch 上建立独立工作树或单独克隆，不共享前台浏览器、输出或缓存。只在 src/celestial-observers/<id>/、tools/celestial-tests/<id>/、docs/celestial/<id>/ 修改文件。跨目标公共渲染器、主入口、目录、工具、队列、GitHub 配置、其他目标文件一律由集成负责人接线；自己提建议和接口，不先改。node tools/dot-coordination.mjs guard --worker dot-c --id <id> 会验证最新锁、分支以及实际已提交/已暂存/未暂存/未跟踪变更。它是本地检查，不等同于服务器权限保护。
6. 证据交接是一个物理 ID 一份：稳定别名和各入口、冻结产品 SHA、NASA/JPL/ESA/原始论文或合理模型边界、测试、允许文件清单、补丁、8–16 张明确标注的独立真实截图和原图 SHA。允许游戏组件渲染，但要明确标记；窄屏不是手机真机。不要伪造观察、用相似图凑数或用文档代替原生操作。可提交自己的工作分支候选 PR 到 atlas/development，但由授权协调员审批、集成和正式验收。
7. 集成负责人确认无交叠、同一构建实际复核所有要求入口并统一写队列。接受并交图才记完成；本地已做却未发布不能说已合入。禁止自行保护/解锁公共分支、强推已有引用、改 main、发布或部署。

## 角色与停机
建议 1 个协调/集成 Dot、4 个制作 Dot、1 个独立验收 Dot；可以缩减人数。共享 GPU 上先限制最多两个完整游戏 Chromium，截图卡住时可分别验证原生通路与标明组件的渲染证据。定时醒来要复用同一固定 ID，不重复派发。对没有退出/恢复或有错例的目标写明阻塞；不因为超时自动抢锁。

参考：[Git 工作树](https://git-scm.com/docs/git-worktree)；[Git push 的引用与 lease 语义](https://git-scm.com/docs/git-push)。
