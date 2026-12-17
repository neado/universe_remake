# 古沙遗迹内星：点名称就能看到新地貌

**原生飞行主景，隔离可玩开发版，尚待协调员独立复跑并正式接线。** 这次修的是默认进场与离场，不是再加一套雅丹模型。[普通入场旧/新三组实拍](default-pairs.jpg) · [12 张游戏全视口与图注](contact-sheet.jpg) · [从目录起的连续原生近掠](flight.mp4) · [原图／冻结构建清单](native-proof.json) · [实测数据与操作日志](replay-report.json)

1. Explore → 古代星门 → G 打开目录 → 点古沙遗迹内星的**名称**。不再按 G，不开「开始实景观测」，飞行画面就有缺口盆地、成组雅丹与背风积沙；右边的比较仍是关闭状态。可保持普通巡飞飞进近景。
2. 需要比较才按 G。在 22% 定格机位对照前后，网格平均积沙厚度从 **0.18046% R → 0.01444% R**；同一受测矩形排除控制区、飞船和天空，163,300 像素平均绝对通道差 **9.7517/255**，无操作 **0.0**，切回残差 **0.0**。ROI [590,285,1050,640)；[覆沙](frames/05-covered.png) / [露脊](frames/06-exposed.png) 对应相同位置、四元数与视场角。
3. 33% 近掠的露脊态按 G **只关对照**，解除机位定格、恢复默认积沙与 canvas 焦点；[新版主景保留](frames/09-default-again.png)。重开复位，再离开目标才卸载；W 实测位移 **4.143** 场景单位；相邻 ori-moon 无沙漠观测，重进不二次按 G 也装回新版。按钮退出和从面板已关闭状态按 Esc 都检查。
4. [连续实飞](flight.mp4)：自目录选择前开始记录，普通点选后全程无二次 G、无拖动进度、无定格，无剪辑、插帧或反复拼贴。**93.21 秒／138 个原生合成帧**，直到系统自然结束巡飞。软件渲染，非硬件流畅度测试。CDP 原始元数据有一对时间戳相差约 −2.4 毫秒；因此编码所有帧时统一采用每张原始 JPEG 落盘时实测的单调壁钟间隔，无改帧序、删帧或插帧。两种原始时钟、原帧摘要和 ffprobe 解码帧数见[时间说明](logs/video-timing.json)。

### 冷入场对照（控制图不计入新证据）

两个产物实际重走相同公开返回书签、公转初态、1120×720、high 预设与浏览器时钟，正常巡飞无额外界面操作。三个阶段的游戏自带 parallax 探针（投影、深度、视场）逐项相同，巡飞船位差为零；记录原值，不声称冷入场读取了完整相机四元数。

|入场阶段|旧冻结版|新冻结版|原生船位差 u|同区 RGB 平均差 /255|
|---|---|---|---:|---:|
|02-cold|[旧](old-controls/02-cold.png)|[新](frames/02-cold.png)|0.000000|25.8448|
|03-mid|[旧](old-controls/03-mid.png)|[新](frames/03-mid.png)|0.000000|22.3638|
|04-pass|[旧](old-controls/04-pass.png)|[新](frames/04-pass.png)|0.000000|22.5046|

### 接线、复跑和范围

- 打补丁前的开发基座 `4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`，本目标源码和接线 WIP `b03ed5168b129753281ad5b8537193191d0c5d41ef9022eeeca50a848e9142d1`，完整隔离源码 `1fdbb2941d70fe51cc57d3ed067dd076e56a30105c52df30038ca5d65646e3cd`。[协调员接线补丁](coordination-entry.patch) 只让精确登记的系统、目标、模式和场景实例在真正进入时创建主景。用第五个配置 `defaultOnEntry:true` 选择此策略；G 关闭时原实例 `resetDefault()`，退出目标时 `dispose()` 还原旧模型。保持不选此策略的旧目标原样。多目标接入应统一合并该公共生命周期一次，各目标只补自己的登记/默认复位。没有写开发线/main 或改队列。
- [完整源码 bundle](isolated-source.bundle) 以开发基座为前提；在独立完整克隆 `git fetch <bundle绝对路径> HEAD`，从 FETCH_HEAD 创建独立工作树，用锁定依赖执行 `node build-html.mjs && node tools/build-explore.mjs`。冻结 ID `2386445731ba7cd1c337e4600d56a734aad485499622a3e725b1921c3da511a6`，Atlas SHA-256 `09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`，Explore `9660553f68137dd6d49b3c4e0f42793c118e72fbbf387cc6b3997ff8ac6045c2`。
- 目标测试：`node --test tools/celestial-tests/ori-desert/terrain.test.mjs`（5 项）；玩家路线脚本 `node tools/celestial-tests/ori-desert/replay-entry-v3.mjs <绝对Explore-HTML> <独立输出> new`，指定 CHROMIUM 和独立 Fontconfig/缓存。录像模式 `movie`，旧控制模式 `old` 搭配旧 visual-v2 的 Explore；录像用同目录的 encode-entry-v3.py <movie输出目录> <MP4路径> <时间JSON路径> 编码和核对完整帧数。两台完整浏览器并发上限不变。官方 `node tools/celestial-native-proof.mjs docs/celestial/ori-desert/evidence/entry-v3/native-proof.json` 核图，证据目录 `sha256sum -c SHA256SUMS` 核全部资产。
- NASA/JPL 的 [HiRISE 火星层状雅丹](https://science.nasa.gov/resource/layered-yardangs-3-d/) 仅作地貌关系类比；本星球、地质布局、比例夸张与两状态沉积均为虚构模型，不是观测，未使用参考图充作验收。未验正式合并后的开发线、全游戏回归、触摸真机或硬件帧率。
