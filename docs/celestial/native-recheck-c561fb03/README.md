# ATLAS DRIFT · 12 项历史原生复验证据

这是一套仅供复验的证据，不是功能合入、认证或认领。源码从 `atlas/development` 固定提交 `c561fb03a2886f83068e2b7984e56d2ae677c04df57c18d162f5aae9d69eee4b` 构建；当时 READY 为 v2 / OPEN。该证据分支不改动生产代码、开发线、主分支、原认领、队列、既往验收或 guard。其他 Dot 在不同冻结构建上的证据不在此套中混用。

## 取得完整冻结包

用 Node.js 22 或更新版本，在本目录运行 `node hydrate.mjs`（也可以指定目标，例如 `node hydrate.mjs sirius-2`）。资源放在 `products/`，脚本会验证每个输入对象和完整输出的 SHA-256，把两个未修改的原生游戏产物补到各目标的独立证据目录，并逐份执行 `tools/celestial-native-proof.mjs`。Explore 用三段原始二进制存放是传输大小限制，按顺序拼接后字节完全一致；未缩减/修改游戏文件。PNG 无需下载或生成其它版本。若目标目录已有不同文件，脚本会失败而非覆盖。

- Atlas：`d70f2bf55e896ad7fee202cce20ac10a1630adbc2e222f6bfc37ce96b5e07c6a`
- Explore：`c6e30fb5ddee50c96c25ab7737447d098b29c52d5e9190d9a7c37a30358bb295`
- 配对构建：`553bb6be6f93fd46b4ffd0e2230a30c9eca87881a8565700d962ca5e3f3d876d`

`targets/<id>/native-proof.json` 是首轮证据，包含该目标的 8–16 张不同 1536×864 游戏内全视口原图、带注汇总和玩家路线；包含独立技术复跑的目标会另有 `technical-replay/native-proof.json`。首轮和复跑各自绑定同一冻结产物。路线、焦点、复位、邻居隔离和返回具体结果见每项目报告。实际 W 接管仅归于三项飞行主景；九项原生观测仪不算飞行主景升级。所有云端记录仅代表实际游戏的 Linux Chromium WebGL 软件渲染，不是 Windows 显卡测试。文件校验不代替协调员在同一构建上的独立实机确认；本分支不作任何正式验收或释放决定。

另有一项独立文案建议：Canis I 的 NASA 链接指向 Tethys（土卫三）的撞击坑，现有共享入口显示土卫四。只建议协调员另行修正标签，与本证据的大陆地形等高线渲染无关。Canis II 的 Dione（土卫四）引用正确。
