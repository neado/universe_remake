# Boreas 组件原始 PNG 证据

同一候选渲染器的 1000 × 530 离屏 Canvas 2D 实际输出，非浏览器窗口截图、非游戏原生入口截图、非天文实拍。每张图像有虚构标记。组件根据独立操作状态真的重绘，不是同一图的裁剪或后期变体。

冻结开发基准：`e922ede603b417fd64eebad4d2e659b00566bafdb38081ad1c800c1092cf21df`  
源文件 SHA-256：`f05190ef5eb51227479bb10ab4bdfcf56dd249a4150804602d91bfc92bc6cb1c`

| 原始 PNG | 场景 | PNG SHA-256 |
|---|---|---|
| [01-natural-gibbous.png](./01-natural-gibbous.png) | 64° · 可见光初始盈凸相 | `be95313a948d5653aa0ae4e28d0a6fd1ac76c434188664b9a9957bed8128fd06` |
| [02-natural-full.png](./02-natural-full.png) | 0° · 可见光满相及全部冰面台地 | `e8e190450d88d371b735e358750909e66ad5967af7d0e329c57f673e154d49c6` |
| [03-quarter-labels.png](./03-quarter-labels.png) | 90° · 明暗分界及地貌引线 | `2a4257451cdd89ce3a7c2e6cd7a6074ddcd9001ce980be00072bcb47c9091e87` |
| [04-natural-crescent.png](./04-natural-crescent.png) | 150° · 可见光细月相 | `5c300e4dfbd9d2a8a767f8f7deab483c19a33ed8989df941346537ce4308f03e` |
| [05-survey-labels.png](./05-survey-labels.png) | 150° · 测绘，不受光照影响，伪彩图与地貌引线 | `18a2ec4c6d27abc321d0e442d483af3f2c5e68a80f213d943c63a316f3059a0b` |
| [06-occultation-core.png](./06-occultation-core.png) | 88° · 近全遮，几何亮面仍为 51.7% | `51a276c3d4bec8c3b9ac7a5ff5ab5ff602df03d75ba88f73d6871879c2ab3a74` |
| [07-occultation-egress.png](./07-occultation-egress.png) | 107° · 离开合成半影时的逐步增亮 | `806a509df2b6f86e491a8622004475bb5b6155db6dd77da6694f29f4e351b6c7` |
| [08-natural-dark-disk.png](./08-natural-dark-disk.png) | 180° · 新相，黑面仅保留模型底光 | `15b5065d7748b99d0d78a11dcb76b37ab7b4948b57fff6a8b390d7eca698d8ef` |

原图字节数、参数与 Git blob 见 [capture.json](./capture.json)。补充的 [Chromium 独立组件实测与图集](./browser/INDEX.md) 与本页离屏 PNG 分开记录；原生近轨入口与回退仍需集成验收。
