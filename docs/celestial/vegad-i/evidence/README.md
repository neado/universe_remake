# Vega-D1 · 截图索引

**01–08 是独立组件渲染；09–10 是未接入组件的原生游戏实拍。** 全部为 1440 × 900、Playwright 直接捕获的 PNG；无拼接、后期、裁切或替代示意图。每张的完整 SHA-256 在 [SHA256SUMS](SHA256SUMS)；[交接与测试说明](../README.md)。

[![组件渲染：Vega-D1 与外环气态巨星](01-field.png)](01-field.png)

## 组件渲染 · 独立观测器

[单文件冻结构建](vegad-i.html)（保存为 HTML 后在支持 WebGL 2 的浏览器打开，点击“进入观测”） · [机位、相角、原图哈希与交互结果](component.json)

SHA-256：`7b33fbbd905fc6088a918d4309e9bd341ab66ed7fb35b9c46fdb374ef854d07d`

| 原图 | 相角 | 观察内容 |
| --- | ---: | --- |
| [01 伴月初升](01-field.png) | 52° | 织女星 d 环系、Vega-D1 亮面和明暗交界线 |
| [02 散羽坑](02-field.png) | 25° | 浅色放射状溅射纹和中央峰 |
| [03 双生洼地](03-field.png) | 67° | 相互覆盖的两个坑缘 |
| [04 针晷环谷](04-field.png) | 79° | 低角度光照下的中央峰投影 |
| [05 极冠坑群](05-field.png) | 59° | 高纬坑壁和明暗差异 |
| [06 琥珀盆地](06-field.png) | 40° | 暗色平原与较亮的环形高地 |
| [07 七珠列坑](07-field.png) | 63° | 沿弧线排列的七个小型撞击坑 |
| [08 背光掠过](08-field.png) | 143° | 高相角下的亮弧与示意补光 |

## 原生游戏实拍 · 仅基线

[![原生游戏：Vega-D1 第一视角近轨](09-atlas-first.png)](09-atlas-first.png)

| 原图 | 操作 |
| --- | --- |
| [09 第一视角](09-atlas-first.png) | 星图 → 导航搜索 Vega-D1 → 选中 vegad-i → 4 进入超级近轨 |
| [10 星舰追尾](10-atlas-chase.png) | V 切换观察视角；随后 X 返回织女星系且卫星仍保持选中 |

[原生操作记录](native.json) · [基准提交](https://github.com/neado/universe_remake/commit/798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc)

原版 `build-html.mjs` 输出 `atlas-drift.html`，6,684,800 字节，SHA-256：`c1d9356e6977f8a1348262ed7a9c53a2746ecf88dd77dd981498e455b91bef26`。未改动或重复提交原版游戏文件。**新观测器尚未在原生环境验收**。
