# Sirius II / 原始截图索引

以下为独立 Chromium 视窗生成的原始 JPEG 截图。全部是**组件渲染**，不是原生游戏实拍，也不是天文观测。视窗未拼图、后期裁切或调色。拍摄机位与图片哈希见 [manifest.json](manifest.json)。

| 原图 | 独立画面 |
| --- | --- |
| [01 · 白光全貌](01-visible-disc.jpg) | 1120 × 668；轨道全盘、暖尘缘和光向 |
| [02 · 裂谷](02-rift-close.jpg) | 1120 × 668；局部近景和坡面沉积 |
| [03 · 北部台地](03-high-latitude.jpg) | 1120 × 668；高纬机位和撞击盆地 |
| [04 · 晨昏线](04-terminator.jpg) | 1120 × 668；低角光和昼夜过渡 |
| [05 · 夜侧薄弧](05-night-crescent.jpg) | 1120 × 668；近暗面和受照尘缘 |
| [06 · 相对高程](06-height-palette.jpg) | 1120 × 668；假色高程、等值线与图例 |
| [07 · 辐照代理](07-irradiance-proxy.jpg) | 1120 × 668；定性辐照假色，不是实测温度 |
| [08 · 窄屏触控](08-narrow-touch.jpg) | 390 × 844；模拟触控观察，**非真机** |

## 门禁

官方 `node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 3 --id sirius-2` 已尝试：未认证 Git 在 `fetch origin` 返回 `could not read Username for 'https://github.com': terminal prompts disabled`，所以**未通过官方 guard**。请有认证的独立 Git 工作树再次运行。不以连接器账本、路径审计替代官方 guard。
