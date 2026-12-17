# 欧罗巴 II：沿冰间水道飞行

此物体是游戏古星门星系中的虚构冰洋行星，不是木卫二或已观测的系外行星。打开 Explore 的古星门目录，选择「欧罗巴 II · 冰洋巨星」，直接进入真实飞行。抵达时即有一道不规则的主水道，向冰原内分叉又汇合。按 G 定格或移动巡飞滑块，点击「切换实景对照」张开或压实局部断岸，观察两侧冰脊和露出的暗海面。Esc 交还飞行控制。

**自然参照与边界。** [NASA Earth Observatory：Sea Ice](https://science.nasa.gov/earth/earth-observatory/sea-ice/) 介绍地球海冰的冰间水道、碎冰和挤压结构。此作借鉴其形态和雪冰/海水的明暗关系；没有把任何现实照片贴成球面。这里的地理走向、岸宽、脊高和张开量属于可控艺术推演，不是水动力求解、真实高度或星球观测。极光、基础云层、舰体与环境照明沿用游戏。

**版本变化。** 前一候选使用独立缩小的球面多边形。现在先在球面定义主断裂、连接支流与渐止的次级裂隙，再裁出带有实际岸壁的连续冰盖；沿岸附有成簇的倾斜脊块与浮冰，中远离岸的冰原不作整球等比缩放。两档对照改变实际顶点。掠射时岸线会遮挡水面和远岸。轨迹以主缝坐标定位，比较开关不参与相机计算。

[旧交付及原图](evidence/native/README.md)保留不动；本次原生材料见 [修订对照](evidence/native-r2/README.md)。两个冻结构建不可混用。

## 协调员复现

在干净的开发基线 `4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`（含 #51、#56）叠加本目标三个专属目录。候选分支仍从原认领出发并快进追加；不含共享文件修改。隔离 checkout 执行：

    node --test tools/celestial-tests/ori-ice/native.test.mjs
    node tools/celestial-tests/ori-ice/wire-local.mjs .
    node build.mjs && node build-html.mjs && node tools/build-explore.mjs
    ATLAS_BROWSER_DEPS=/path/to/browser-deps node tools/celestial-tests/ori-ice/replay.mjs . /tmp/ori-trial
    python3 tools/celestial-tests/ori-ice/measure.py /tmp/ori-trial/ori-ice

接线手册只在输入文件哈希完全匹配时才应用，需协调员采用：注册目标入口/打开控制前挂载模型；固定冰缝巡飞轨迹；停驻定格时保持渲染场景状态与相机上方向。不会把新画面用作静态背景。以 sourceCommit 中三个目录冷构建，把两件 HTML 放入新证据目录 products/ 对应路径，执行原版 tools/celestial-native-proof.mjs。提交的截图不含文件外链或产品替身。

**旧/新同轨比较：** 在第二个临时 checkout 保留本次相机轨迹、曝光、页面和提案接线，仅检出原证据头 `30c6a46f3c79aeff078d1bba42505d0d507aa53da071bb2977a179c172dff0ae` 下的 `src/celestial-observers/ori-ice/native.mjs`，重建 Explore。旧/新两边均设 ORI_OLD_REFERENCE=1 ORI_MATCH_EPOCH=1；使用游戏内时钟定在 0 倍并重载场景历元，再运行同一 replay.mjs，记录旧渲染在相同四个测量位上的原图和相机姿态。不要把这个可比旧渲染当成旧版轨迹；原始旧轨迹的原图在 evidence/native/。在新版设置 ORI_CONTINUOUS=1 时，从 35% 机位点击继续巡飞，不剪切记录真实浏览器合成器返回的帧和时间戳。SwiftShader 帧率不是实际设备性能。
