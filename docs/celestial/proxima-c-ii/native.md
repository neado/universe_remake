# 诺托斯：原生观测仪复验

目标 `proxima-c-ii`，唯一登记入口 `atlas-orbit:proxima-c-ii`。此改动交付**游戏内原生观测仪**，不申报飞行主景或发现真实卫星。开发线已有 `src/main.js` → `_coordinator73/sync.js` → `proxima-c-ii/observer.atlas.mjs` 接线；保留近轨主球、原地形、碰撞与相邻天体，不触碰共享入口、认领或队列。

追光 → 星图 → G 选半人马座 α → G 选诺托斯 → 近轨观测。选“05 · 掩光”，移动路径，让前景环穿过金色取样圈。观察低谷、环缝和外缘。按“无环对照”只移除月面前的环，岩冰地形、相机、角度不变。曲线保留含环模型便于对照，金点是当前显示的直透率。方向键或拖动仍改变月面朝向；透光率只与视线模型有关，不是地形颜色或亮度。恢复后试试“02 · 环面”的正负倾角与“03 · 断崖”的斜光。

**建模边界**：[现有参考说明](visual-redo.md)里的卡西尼、哈勃与伽利略资料是形态类比。比邻星 c、诺托斯及其环系不视为已确认。环带半径、12° 视角、光学厚度及采样曲线都是游戏推演。模型按指数消光计算直透率，不等同于包含环散射、月面反射、增益和色调映射的像素亮度。测量孔按 113 个等权位置积分；101 个路径点共享 GPU 读取的 2048 项一维透射表。显示器、分辨率和视口改变可能使像素摘要变化。

**复验**：在干净源码和锁定依赖上运行：
```
node --test tools/celestial-tests/proxima-c-ii/*.test.mjs
node build-html.mjs
node tools/build-explore.mjs
python tools/celestial-tests/proxima-c-ii/native.py <新的私有目录>
node tools/celestial-native-proof.mjs <新的私有目录>/native-proof.json
```
Python 需 Pillow、Playwright、Chromium 和 CJK 字体；可指定 CHROMIUM_PATH 与 CJK_FONT。脚本复制两个冻结产物，不使用页面注入改状态；只通过玩家可见控件操作，读取真实 WebGL 取样区并从游戏保存完整视口。检查掩光切换与回切、退出、焦点、复位和 G → 北风 → G → 诺托斯。汇总板只是索引。清单结构核验不代替协调员对同一构建实际复播，整合后须重建复查。
