# 阿拉基斯大峡谷：原生飞行主景实拍

独立接线试验的正式游戏路线已实测；尚待协调员接入开发线并独立复跑。以下 9 张均为新冻结构建的原始全视口 PNG。旧试验因环行星的倾斜赤道父节点使开关无效，旧截图已全部排除。

[看带图注的汇总板](sheet.jpg) · [同机位天然色](frames/03-canyon.png) → [同机位测高](frames/04-contours.png) → [回切天然色（只作重复性控制）](control-return.png)

![飞行主景实拍汇总](sheet.jpg)

| 项目 | 值 |
|---|---|
| 注册路线 | `deep-approach:arr-desert` |
| 原始开发基线 | `29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb` |
| 目标实现提交 | `e3f280bfec01cc20afa1145db190987f813762007f6899abe9385ecefd434908` |
| 试验源码 | `a6072aaeda16a0e6d40a8e5131ff8e56f815ca06be7277d99a1183cf52cb7436` |
| [Atlas](products/atlas-drift.html) SHA-256 | `5f95273f31367a3bf311a8a52ecddd5a97f8144be716c3c3e8e2b58f47fd12a1` |
| [Explore](products/explore/atlas-explore.html) SHA-256 | `11cddb5d04b046f842edde5949114e22a56e2fcc3366774c4d6d2dc6980b80ef` |

## 精确还原试验源码

在本候选的单独临时工作树中检出上述目标实现提交。另存本目录的 [两行共享注册补丁](attach-native.patch) 和 [原始 commit 对象内容](trial-commit.txt) 至工作树外。执行 `git apply --index /path/attach-native.patch`，`git write-tree` 应得 `c21e72db34b488fdd2dc300d63bb98c9ab1b9813adbfef2412609cb8f88e9c30`。执行 `git hash-object -w -t commit /path/trial-commit.txt` 应得上表试验源码，`git checkout --detach <试验源码>`；这仅还原独立工作树，不修改队列。按锁文件安装依赖，执行 `node build-html.mjs` 与 `node tools/build-explore.mjs`。两个完整产品均已附在 products，核对摘要后可以直接离线重放。


## 实测及局限

- 玩家路径：Explore → 阿拉基斯星系 G 导览 → 点击天体名称 → G 打开 → 玩家可见的巡飞机位与「切换实景对照」。不是控制台改相机或离线图。两次进入，分别用「返回飞行并接管」和 Esc 测试退出。
- 同机位 A / B / A：巡飞 36%，FOV 40°；完整 1280 × 800、DPR 1。取右侧峡谷支流汇合处半开像素区间 **x 850–1189，y 360–619**（88,400 像素）。像素区完全落在表面地形上，不采 UI、星环、运动的环粒、飞船或空背景。三次相机位置、四元数、FOV 相同。平均 RGB 从 **(150.4058, 103.7265, 68.9701)** 变为 **(84.2130, 127.4475, 136.3044)**；通道绝对差均值 **62.9889/255**，回切天然色重复误差 **0/255**。报告含区域、算法、读数和完整原图位置：[measured.json](measured.json)。这不是科学亮度测定。
- 主景原生实际绘制 41,377 顶点；同一模型高程区间 −3.8760 到 +1.6261 km，500 m 等高距。切换只改变着色；网格始终相同，巡飞仍由游戏控制。物理参考与虚构界线见[上级说明](../README.md)。
- 从 G 重开恢复天然色、解除定格；关闭后再进入仍为模式 0。进入时焦点为游戏画布；观察时转到「切换实景对照」，退出按钮或 Esc 后恢复画布与追尾镜头。按 W 后飞船实际位移 **6.5548 游戏单位**。在相邻 `arr-lava` 走同样入口，显示其自己的熔池观测，未串线。[完整只读遥测与 GPU 绘制记录](capture-log.json)。
- 无头 Chromium 138.0.7204.0，独立缓存、Linux SwiftShader。人工核看 PNG，中文字、数字、km / m 与比例控制可读。未测真机、移动端、多种 GPU、长期性能、全游戏回归或正式发布。不宣称原生仪器、激光脉冲或真实阿拉基斯观测。「跃迁」是现有航行功能而非新增观测入口，未另行验收其自动到达。
- 官方文件核验 `node tools/celestial-native-proof.mjs docs/celestial/arr-desert/evidence/native-proof.json` 核验 9 帧 / 1 路线和两产物；不替代协调员独立重放。[逐图尺寸、SHA-256、构建标识](native-proof.json)。

### 原图索引

- [G 导览：在行星／卫星列表选择阿拉基斯大峡谷星。](frames/01-guide.png)
- [正式抵近巡飞：主景观测尚未打开，保留原生星环。](frames/02-arrival.png)
- [同机位 A：天然色阶壁、风蚀台地与暗色峡谷底。](frames/03-canyon.png)
- [同机位 B：切换 500 米等高线，色阶和线纹取自实际顶点高程。](frames/04-contours.png)
- [沿轨巡飞后段：另一侧台地、环平面与明暗交界。](frames/05-rim.png)
- [巡飞 90%：测高着色与星环处于同一三维场景。](frames/06-survey-arc.png)
- [G 重开回到天然色；巡飞 14% 观察另一侧地貌。](frames/07-orbit.png)
- [返回飞行后按 W 推进；玩家已接管，不是巡飞镜头。](frames/08-flight.png)
- [相邻炽沙熔岩内星：显示它自己的熔池观测，不出现峡谷测高。](frames/09-neighbor.png)

### 重放

将本目录的 products 复制到一个空的个人证据目录，保留内部结构。安装 Playwright（本次 1.62.1）并提供 Chromium 可执行文件，无前台会话。运行：

```sh
node --test tools/celestial-tests/arr-desert/topography.test.mjs
node tools/celestial-tests/arr-desert/replay.cjs /path/to/new-evidence /path/to/chromium
```

脚本开临时的回环 HTTP 服务器，所有状态变更只经普通玩家按键／点击。全视口静态海报不是输入。若要重建测量与拼板，复制 `trial-source.txt` 至新证据目录，使用 Python + Pillow、NumPy 及 Noto CJK 字体运行 `python3 tools/celestial-tests/arr-desert/assemble-proof.py /path/to/new-evidence 850 360 1190 620`。独立执行者还应查看实际的表面区、相机锁定和可读性，不以本次截图摘要要求跨机器复现逐像素相同的星空。
