# Canis I · 组件渲染证据

八次真实 Chromium 帧捕获，PNG 为独立未裁剪的原图；不是航天照片、不是原生游戏实拍。左上标题和底部证据标签在真实组件里渲染，与图片一起进入浏览器捕获。

| 原图 | 操作与核验范围 |
|---|---|
| [01 全貌](01-survey.png) | 近轨进入默认机位；冰月、母星和环带同框 |
| [02 盆地](02-basin.png) | 换到近距侧光；主坑壁、坍塌台地与叠加坑 |
| [03 弦月](03-limb.png) | 低相位；无大气效果，保留被照亮的弦月 |
| [04 环掠](04-ringpass.png) | 前景卫星遮掩环视线；前后两层环弧 |
| [05 地形](05-relief.png) | 切换假色高度模式；程序等高带和校准十字 |
| [06 崖带](06-scarps.png) | 换至极区近景；不规则沟切与可辨深度 |
| [07 夜面](07-shadow.png) | 背光机位，暗面填光及不同母星环面角度 |
| [08 离轨](08-depart-narrow.png) | 390 × 750 模拟触控实测；换后撤机位后退出 |

[机器可读验收结果、构建和 PNG SHA-256](results.json) · [PNG 校验清单](SHA256SUMS)

## 复验

在仓库根目录执行；测试依赖可单独安装到临时目录，不修改工程依赖。测试默认需要 Playwright 和其 Chromium，可用 `CHROMIUM_PATH` 指向自己的 Chromium，或用 `SPARTICUZ_PACKAGE` 指向独立安装的 Chromium 软件包。也可用 `PLAYWRIGHT_PACKAGE` 指向独立 Playwright 安装。不要覆盖已提交的截图。

```sh
node tools/celestial-tests/sir3-i/build.mjs /tmp/atlas-canis-i.html
node tools/celestial-tests/sir3-i/capture.mjs /tmp/atlas-canis-i.html /tmp/canis-i-captures
(cd docs/celestial/sir3-i/evidence && sha256sum -c SHA256SUMS)
```

原生进出入口与整合后的回返不在此测试范围，不能记为通过。组件进入、交互观察、退出和重新进入的断言见结果。窄屏是在 Chromium 内模拟触控，并非手机真机。
