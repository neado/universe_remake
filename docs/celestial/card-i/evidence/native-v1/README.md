# Argos I · 原生观测仪复验

**原生游戏实拍，非飞行主景升级。** 精确路线 `atlas-orbit:card-i`。候选构建已实测，仍需协调员独立复跑，不代表已合入或发布。旧[组件与旧游戏基线](../README.md)保留，不计入以下 14 帧。

[原图汇总](sheet.png) · [逐图清单及 SHA-256](native-proof.json) · [按键、读值与月面实测差值](report.json) · [原始运行日志](trial.json)

## 先核代码

- [开发线 80f86a6250](https://github.com/neado/universe_remake/blob/80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088/coordination/READY.json) 的观测注册表没有 `card-i`。旧分支 [23612621](https://github.com/neado/universe_remake/blob/2361262122e4f78f1e2ee8e152ea4d173c99bd0e97fec937f8a78daba86c9061/docs/celestial/card-i/README.md) 里 01–08 来自独立组件；09–10 是未加载它的旧版游戏。旧测试走 4/V/X，不会触发该月面。问题是**已实现、未接正式入口**。
- 补的是路由。[main.js](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/main.js#L277-L295) 以 G 选择时恢复正确母星，[main.js](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/main.js#L2650-L2656) 更新近轨。[identity.mjs](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/_coordinatorAtlas6/identity.mjs#L3-L50) 同时核验 `carina`、`carina-d`、`card-i` 和实际近轨主物体；[sync.mjs](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/_coordinatorAtlas6/sync.mjs#L36-L42) 注册 `mountArgosI`，[sync.mjs](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/_coordinatorAtlas6/sync.mjs#L70-L139) 负责原生弹层、输入隔离与销毁。
- 保留原效果。[surface.js](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/card-i/surface.js#L32-L48) 生成合成坑壁与反照率；[render.js](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/card-i/render.js#L99-L147) 按地形纹理和赤道脊改变顶点，按梯度、法线和光源着色。[index.js](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/card-i/index.js#L111-L151) 将方向键、拖动、滚轮、相位角和高程开关交给 [render.js](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/card-i/render.js#L183-L205)，传入角度、倍率、灯光与假彩参数后重绘。不是换标签、换预览图或更改飞行材质。
- [NASA 的 Pan 资料](https://science.nasa.gov/saturn/moons/pan/) 仅提供赤道脊形态类比；环粒堆积是解释模型。Argos I、母星环、坑群、相位和相对高程全为虚构模拟，颜色不是实测地形或元素丰度。

## 原图与实测

原始全视口 1240 × 760，DPR 1。成对区域为屏幕像素坐标 `[左,上,右,下)`，仅取月面，避开按钮、文字、背景。RGB 平均绝对差取全部像素三通道的平均值（0–255），变化数要求至少一个通道绝对差 ≥ 8。前两项严格锁定视角、倍率与区域；后两项刻意改变方向或倍率以检查操作响应。

| 操作 | 原图前 / 后 | 固定区域 | RGB 平均绝对差 | 变化像素 |
|---|---|---|---:|---:|
| 05 相位滑块 Home：123°→0° | [08](08-dusk.png) / [09](09-noon.png) | `694,297,967,470` | 183.3171 | 47,192 / 47,229 |
| 06 高程开→关，保持 61° | [10](10-height.png) / [11](11-stone.png) | `682,282,930,478` | 66.1304 | 48,608 / 48,608 |
| 02 拖转，保持 85° | [03](03-edge.png) / [04](04-turn.png) | `707,289,955,463` | 39.5319 | 38,298 / 43,152 |
| 04 滚轮 1.00×→1.26×，保持 83° | [06](06-crater.png) / [07](07-zoom.png) | `744,297,992,470` | 32.9231 | 37,364 / 42,904 |

同一晨昏线区域的 709 加权亮度码值由 **35.444 升至 212.885**。高程开关令绿减红均值由 +65.01 降到 -17.03；这是像素对照，不是物理光度。

![原生视口及逐帧图注](sheet.png)

- [01 · 近轨入口 · 从 Keel I 经 G 跃迁至 Argos I](01-orbit.png)
- [02 · 01 双环之间 · 赤道脊与母星环，56°](02-ridge.png)
- [03 · 02 赤道侧影 · 脊缘与坑壁，85°](03-edge.png)
- [04 · 02 拖转 · 保持相位角，脊线投影改变](04-turn.png)
- [05 · 03 北极盆地 · 高纬度坑群，42°](05-polar.png)
- [06 · 04 撞击坑壁 · 近景原倍率，83°](06-crater.png)
- [07 · 04 滚轮推进 · 同一组坑壁放大至 1.26×](07-zoom.png)
- [08 · 05 掠过晨昏线 · 原始相位 123°](08-dusk.png)
- [09 · 05 滑块 Home · 同机位正照 0°](09-noon.png)
- [10 · 06 高程开 · 青橙表示相对地势，61°](10-height.png)
- [11 · 06 高程关 · 同机位同相位的原材质](11-stone.png)
- [12 · 07 环前凌越 · 前景暗月与背景环隙，149°](12-transit.png)
- [13 · 08 南侧远眺 · 南半球长脊，27°](13-south.png)
- [14 · X 返回星图 · Carina d 与 Argos I 保持选中](14-return.png)

## 同构建复跑

1. 打开 [Atlas](atlas-drift.html) → 星图 → / 搜索 Keel I → G 跨母星进入 Argos I → 点「Argos I · 赤道脊与掠照」。焦点应在画布；G/V/X/4 不穿透，Shift+Tab 和 Tab 留在观测层内。
2. → 切到 02，拖转后点复位。03 看北极，04 滚轮放大，05 聚焦相位滑块按 Home，06 点击高程，07 看环前凌越，08 看南侧；Esc 回近轨并还焦入口。
3. G 核对当前目标，Esc 关菜单。G 到 Argos II，只见 II 入口。G 返回 I，重开为 01、56°、高程关、345° / 1.00×。切高程，点退出观测后 X 返回，须仍选中 Carina d / Argos I；再按 4 重开，状态仍为默认。外层「返回近轨」也还焦，X 再次返回。
4. 本目标不登记 Explore 路线。[Explore](explore/atlas-explore.html) 随同冻结、逐字节校验，未把它报作游玩验收。未测真机触控、硬件 GPU、性能或全游戏回归。

源码提交 [`d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5`](https://github.com/neado/universe_remake/commit/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5)。构建标识 `31e6c47ae6ad15110b0b9d6eb02aeb94cb57fb14be707b93c65308600e98f7bd`。

| 产品 | SHA-256 |
|---|---|
| `atlas-drift.html` | `aeec4637c90fbff8db67dc863d7bbdd94b81e4d2dee4867fd47f3981a809990f` |
| `explore/atlas-explore.html` | `15e5054627e4abf3f915c257e7b26bc97f0f01154221613752cabfab914a41d1` |

复跑环境：Node 24、Playwright、Chromium 138.0.7204.0（独立解包的 @sparticuz/chromium 138.0.2）、Python 3 + Pillow、Fontconfig、DejaVu Sans 与 Noto Sans CJK SC。先隔离 HOME、TMPDIR、XDG 缓存并让 CARD_BROWSER 指向独立 Chromium；在仓库根目录运行。复拍用空目录，不覆盖原图。

```sh
T=tools/celestial-tests/card-i
D=docs/celestial/card-i/evidence/native-v1
node tools/celestial-native-proof.mjs "$D/native-proof.json"
export FONTCONFIG_FILE="$PWD/$T/native-fonts.conf"
run="$(mktemp -d)"
flock /tmp/atlas-quasar-game-b.lock node "$T/native-orbit.mjs" "$D" d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5 "$run/proof"
node tools/celestial-native-proof.mjs "$run/proof/native-proof.json"
```

自动脚本只驱动真实游戏 UI，不注入状态。校验器只确认文件、结构与摘要，不能替代独立游玩。复算像素差值可对整份私有证据副本运行 `python3 "$T/analyze-native.py" <副本目录>`，它只重建报告和汇总板，不改原图。
