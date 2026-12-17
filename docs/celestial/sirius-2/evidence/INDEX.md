# Sirius II · 炽漠岩星 / 重制版原图

**全部为可交互组件的实拍渲染，不是原生游戏实拍或天文照片。** Chromium 138.0.7204.0、WebGL2、DPR 1，除 08 为 390 × 844 触控模拟外，其余均为 1600 × 900。逐个视图操作后用 Playwright 直接捕捉完整视窗 JPEG（质量 94），无拼接、裁切或后期调色。02、10 的净屏由组件本身的 H 键切换。

| 原图 | 独立画面 |
| --- | --- |
| [01 · 近轨全貌](01-visible-disc.jpg) | 默认进入后的宽景、明暗交界和断层走向 |
| [02 · 赤焰断层](02-rift-close.jpg) | 净屏近看岩隙和两侧岩层 |
| [03 · 北境环山](03-high-latitude.jpg) | 高纬撞击地貌、坑壁遮挡与阴影 |
| [04 · 晨光掠境](04-terminator.jpg) | 切向掠过岩脊的光芒与地平线 |
| [05 · 残月弧](05-night-crescent.jpg) | 较大视野下的背光尘缘与夜侧热源 |
| [06 · 高程图](06-height-palette.jpg) | 对照 01 的相对高程、等值线与图例 |
| [07 · 入射图](07-irradiance-proxy.jpg) | 坡度和遮挡调制的假色入射代理，不是实测温度 |
| [08 · 窄屏触控](08-narrow-touch.jpg) | 触屏模拟切换残月弧后返回全貌，非真机 |
| [09 · 硅尘涡](09-dust-plume.jpg) | 偏斜尘丝绕过台地，与谷底断层形成前后层次 |
| [10 · 自由镜头](10-quiet-globe.jpg) | 净屏，手动向西转动与放大，光向角调至 103° |

## 构建和复验

- 冻结组件与验证宿主的 SHA-256：`03f6b531085e14403f6a297f5c68f9a151352619838d7d440bdb1ae257861da0`。见 [manifest.json](manifest.json) 的五份输入及各自 SHA-256；按原顺序将「小写散列 + 两个空格 + 相对路径 + LF」串联后再散列。每张图片的原文件 SHA-256、镜头参数、尺寸、像素抽样与 WebGL 错误码也在清单中。
- 唯一登记入口 `atlas-orbit:sirius-2`：**组件宿主通过**进入、观察八个机位及图层、飞行/暂停/复位、拖动/滚轮/键盘、光向、净屏、Esc 退出及恢复焦点、重新进入与按钮退出。另测窄屏触控模拟和禁用 WebGL2 的明示故障与退出。10 张原图哈希互异。
- **未验**：原生游戏到该候选的进入、观察及退出全链路（待协调员接线），整机性能、物理手机和正式集成。复验、科学依据和宿主接口见 [README](../README.md)。
- 本次补丁相对原候选仅改 `src/celestial-observers/sirius-2/{index,planet,style}.mjs`、`tools/celestial-tests/sirius-2/verify.mjs`、`docs/celestial/sirius-2/README.md`、其 `evidence/` 内本索引、清单及上表十张图片（09、10 新增）。测试宿主 `harness.html` 未改；无删除或共享接线变更。

## 门禁

在独立候选工作目录调用开发线原版脚本：

```sh
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 3 --id sirius-2
```

本轮 CLI 的 `status`、`next`、`guard` 都在拉取远端时退出 1：`git fetch: fatal: could not read Username for 'https://github.com': terminal prompts disabled`。**官方 guard 未通过，不能据此算完成。** GitHub 连接器重读开发线 v2 OPEN、队列、旧锁、账本和本槽记录只用于协调核验，不替代在已认证的完整候选 Git 工作树上复跑官方 guard。
