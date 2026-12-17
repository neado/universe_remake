# Vega-D1 · 原生观测仪实拍

**待协调员同构建独立复跑。** 路线 `atlas-orbit:vegad-i`。本次接入近轨内的独立光影观测仪，不替换飞行主景。只核算本目录 16 张 1280 × 800 原生全视口 PNG；[旧组件与原版基线](https://github.com/neado/universe_remake/blob/b6d6e4c7d41a58b17fa321413156f0291e33243a472f51bd6e4fdcba608b2206/docs/celestial/vegad-i/evidence/README.md)不计入。

[带图注汇总](sheet.jpg) · [逐图清单及原件哈希](native-proof.json) · [操作与像素实测](trial.json)

## 从旧图追到正式游戏

旧交付的 01–08 在候选中有实际着色与操作代码，但未注册原生近轨；旧 09–10 只展示 4/V/X 原版飞行。本次复用 [地形生成](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/vegad-i/terrain.js) 与 [渲染器](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/vegad-i/renderer.js)，由 [近轨身份校验](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/_coordinatorAtlas6/identity.mjs) 限定 Vega → Vega d → Vega-D1；[原生接线](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/_coordinatorAtlas6/sync.mjs) 将面板连接到 [mountObserver](https://github.com/neado/universe_remake/blob/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5/src/celestial-observers/vegad-i/index.js)。

符号对应：01、08 用 ringed 和 moon 绘制母星环带、明暗线、背光弧及补光。02–07 的 impact 依次叠加射纹、双坑、中央峰、高纬坑群、低反照率盆地和七连坑。相角滑杆修改 light 向量，moon 基于高度差分法线和 11 步遮蔽改变月面光影。8 个机位由实体按钮或数字键选取，再以相同经纬、倍率和画布记录 A/B。对照切回 A 后，每个区域的 RGB 原始字节哈希均复原。

## 原生照片与区域差值

玩家操作：星图 → / 搜索 Vega-D1 → 4 → “Vega-D1 · 相角与陨坑” → 选区 → 记录光照 → 拖动相角 → 记录对照 → 两次切换。29° 差值被拒绝。每行 A/B 链接均为原始全视口图。

| 机位 / 关注区 | A 相角 | B 相角 | 读值：受光 | 区域平均 Y | 平均绝对差 | 变化像素 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 伴月初升 / 明暗线 | [52°](01-A.png) | [105°](01-B.png) | 81% → 37% | 116.3593 → 44.7818 | 71.9905 | 76.915% |
| 伴月初升 / 母星及环 | [52°](01-A.png) | [105°](01-B.png) | 81% → 37% | 30.1038 → 19.4492 | 12.469 | 38.0431% |
| 散羽坑 / 放射纹及峰 | [25°](02-A.png) | [65°](02-B.png) | 95% → 71% | 180.4773 → 108.496 | 72.248 | 97.5846% |
| 双生洼地 / 重叠坑缘 | [67°](03-A.png) | [27°](03-B.png) | 70% → 95% | 79.3728 → 137.1051 | 57.7536 | 98.5509% |
| 针晷环谷 / 中央峰长影 | [79°](04-A.png) | [39°](04-B.png) | 60% → 89% | 21.7983 → 89.9438 | 68.1455 | 89.5984% |
| 极冠坑群 / 高纬坑壁 | [59°](05-A.png) | [19°](05-B.png) | 76% → 97% | 97.0182 → 149.9899 | 53.6371 | 96.3734% |
| 琥珀盆地 / 盆底与高地 | [40°](06-A.png) | [80°](06-B.png) | 88% → 59% | 105.4618 → 44.8388 | 60.6841 | 99.01% |
| 七珠列坑 / 弧形列坑 | [63°](07-A.png) | [23°](07-B.png) | 73% → 96% | 109.0107 → 166.3351 | 57.442 | 98.7634% |
| 背光掠过 / 亮弧与暗面 | [143°](08-A.png) | [73°](08-B.png) | 10% → 65% | 20.3598 → 78.9257 | 58.5997 | 57.1201% |

从原图中同一矩形逐像素取 Y = 0.2126R + 0.7152G + 0.0722B（8 位屏幕 sRGB，并非物理辐照度）。变化像素按绝对差 ≥ 8 统计，未计入标题、读值或按钮；坐标、像素数与 RGB 哈希见 trial.json。针晷环谷的中央峰影区 Y < 35 的像素数 25667 → 3537。受光百分比是理想球模型的可见亮面比例，不是图像亮度。

## 交互与边界

通过实际按键、点击、拖动和滚轮输入验证：机位漂移后需返回原位；重测后 08 → 07；画布获得焦点，说明弹窗 Esc 不退出；仪器内 G/X/V/斜杠不触发游戏；Esc、退出观测及返回近轨均把焦点还给发起按钮。V 切换星舰追尾，X 返回织女星系仍选中 Vega-D1；G 重进与 Enter 重开都恢复首站 52° / 1.0× / 00 组。G → Vega-D2 → Vega-D1 仅显示对应入口。

观测：[NASA 织女星碎屑盘](https://science.nasa.gov/missions/webb/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/)；[月球撞击坑](https://science.nasa.gov/moon/lunar-craters/)只作形态类比。受光与阴影为简化模型。Vega d、Vega-D1、各地貌均为虚构。未测独显、移动真机、全量发布回归；Explore 按规范冻结，不是本目标的登记路线。

## 冻结构建

- [源码](https://github.com/neado/universe_remake/commit/d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5)：`d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5`
- Atlas：`aeec4637c90fbff8db67dc863d7bbdd94b81e4d2dee4867fd47f3981a809990f`
- Explore：`15e5054627e4abf3f915c257e7b26bc97f0f01154221613752cabfab914a41d1`
- 双产物构建：`31e6c47ae6ad15110b0b9d6eb02aeb94cb57fb14be707b93c65308600e98f7bd`

使用 Node 24、Playwright 1.62.1、Chromium 141.0.7390.0 无头 SwiftShader、pngjs 7、sharp 0.35.6 和 Noto Sans CJK SC、DejaVu Sans。依赖置于独立目录，用 NODE_PATH 为脚本解析模块，CHROMIUM 指向已独立解包的浏览器，Fontconfig 需能匹配中文和英文。按下列命令复核或重跑，重跑输出须使用新目录；更换环境时不要覆盖本轮原件。

```sh
node tools/celestial-native-proof.mjs "$proof/native-proof.json"
node tools/celestial-tests/vegad-i/native-metrics.mjs "$proof/native-proof.json"
node tools/celestial-tests/vegad-i/native-replay.mjs "$proof/products" d6d8fe77244d9e8c6c7292d507f08ce270b5c5bce1e69797d4f2c28aa5bb23c5 "$newDir"
node tools/celestial-native-proof.mjs "$newDir/native-proof.json"
```
