# 六天体原生主景返工候选

基线为 atlas/development 的 80f86a62501af65fc75e7d0429319ec6cad476d93fd64c392a7c88041ae7e088。源代码候选仅用于集成和实测，**不是协调员最终验收**。原队列和既有认领不变。现有组件仍保留在原候选，不作为原生实拍。Atlas 旧六个原生观察仪与这里的 Explore 主景是不同工作。

## 重新构建与重放

1. 从本候选源码提交在独立干净工作树装锁定依赖，执行 `node build-html.mjs && node tools/build-explore.mjs`。记录两个产物的 SHA-256。无法访问锁文件的镜像时，可在临时副本改用 npm 公共镜像，不动版本或包完整性摘要。
2. 在独立临时目录安装 `playwright-core@1.51.1`、`@sparticuz/chromium@133.0.0`，以及 Python Pillow；把本目录的四个重放文件复制到同一临时目录。Linux 中文字体需有效。建议同时最多两个浏览器。运行 `node probe-flight.mjs /path/to/frozen-checkout /path/to/captures [target-id ...]`，从独立浏览器打开生成的游戏产物；自动化只用玩家键和 DOM 控件动作，通过只读状态记录位移、镜头和实际对象读值。
3. 人工路径：进入 Explore 星系 → G 天体目录 → 点击卡片正文（不是跃迁的小按钮） → G 原生实景观测 → 切换实景对照。巡飞机位滑块可定格同一区域；可恢复运动或 Esc 回飞船接管。换邻居时无此目标控件。原始帧应独立定格，每组是在同一巡飞机位触发的改变。
4. 证据目录中若不保留大型 HTML 副本，使用 `python make-proof.py /path/to/frozen-checkout/dist SOURCE-COMMIT /path/to/captures/TARGET /path/to/evidence` 由冻结产物把两个原件复制进清单的 `products/`，再跑 `node tools/celestial-native-proof.mjs /path/to/evidence/native-proof.json`。独立重放者要确认重建产品与提交报告中的两个摘要都一致，不能换基础游戏或拿参考图来重放。
5. 原版协调 guard 与本文件的浏览器重放不同。缺认证、正式截图或独立重放仍须标待验收。

## 从全游戏重放旧图对应的「原生观测仪」

这与飞行渲染是两件事。正式 Explore 巡飞目录选中对应天体后，在同一页点「原生观测仪」，进入原截图对应的可玩模拟组件；不另开测试页。显示的是模型读数，不是天文实测或主景材质数据。旧 JPEG 仍然只作溯源，不计验收。

- 用同一版本的双产物运行 `node probe-instruments.mjs /path/to/frozen-checkout /path/to/captures [target-id ...]`。脚本从真正的游戏目录进入，只点原生 DOM 控件；逐项记录两帧画面、读值、焦点和关闭，再按正常流程重放。诊断缺项时，不能先把两张对照截图标作通过。
- 冰巨星测读看双光源照明和取样穿环；冰岩带用原样本测大块筛选；熔岩选波段、点测温与热阈；Vela 改变取样距离，测角是仪器投影；碳晶在固定站换反射／热脉／高程；冰月保持源强和镜头，变模拟相位并确认源线投影不变。
- 仪器长时间停留时飞机巡礼定格、键输入归仪器，离开归还先前机位和焦点。真实主景仍使用独立的原生对象与着色。验收摘要、证据图注须分别标注 `main-renderer` 与 `instrument-renderer`。
