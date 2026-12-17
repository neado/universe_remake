# 欧罗巴 II · 张裂浮冰群（正式 Explore 入口的隔离接线候选）
    
《ATLAS DRIFT》古星门系统中的虚构天体，不是木卫二，也非已发现系外行星。路线 deep-approach:ori-ice。从古星门目录选「欧罗巴 II · 冰洋巨星」，G 开启实景观测，拖动巡飞机位，然后点「切换实景对照」。球面上冰筏的顶面、脊缘、侧壁同时向各自中心收拢，透出暗色水道，连天际线也由真实几何绘制。恢复对照可逐块比对，按 Esc 回到飞行，G 重开回默认压实态。
    
**观测依据：** NASA 的[地球观测图集](https://earthobservatory.nasa.gov/ContentFeature/earth-book-2019/downloads/249517_EARTH%20BOOK-TAGGED.pdf#page=159)记录了海冰破裂形成可见开水面的冰间水道；[海冰与反照率](https://earthobservatory.nasa.gov/blogs/eokids/wp-content/uploads/sites/6/2020/11/EOKids_Ice508.pdf)解释了海水与雪冰的亮度反差。这些是地球实测，不是本虚构星球的照片。
    
**模型与边界：** 球面种子点的凸包对偶划分冰筏。两种面积端元改变顶点覆盖范围，不改变视角、曝光或恒星方向，不模拟质量守恒、潮汐力学或真实冰厚。起伏和水道宽度经艺术夸张；云层、大气、极光和飞船沿用游戏，未把它们算作本交付新增效果。窗口读值为归一化模型参数，不是真实观测。
    
**复验：** 候选分支从原认领 2e547cb0 出发，仅携带本 ID 的代码、测试和文档。先新建干净的开发线 29821064365e7c0d31f222cbea56c541025b853e1ba8b355d2861c7cc6c01adb 临时 checkout，从清单 sourceCommit 检出 src/celestial-observers/ori-ice、tools/celestial-tests/ori-ice 和 docs/celestial/ori-ice 三个目录，再从证据提交检出 evidence/native。然后执行下列命令。共享入口的两处建议仅在临时构建里应用；接线前对共享输入做 SHA-256 检查，不应覆盖正在进行的集成。
    
    node --test tools/celestial-tests/ori-ice/native.test.mjs
    node tools/celestial-tests/ori-ice/wire-local.mjs .
    node build.mjs && node build-html.mjs && node tools/build-explore.mjs
    ATLAS_BROWSER_DEPS=/path/with/browser-deps node tools/celestial-tests/ori-ice/replay.mjs . /tmp/ori-replay
    python3 tools/celestial-tests/ori-ice/measure.py /tmp/ori-replay/ori-ice
    
浏览器依赖 playwright-core、@sparticuz/chromium；提供可显示中文及拉丁字母的系统字体。在 evidence/native/products/ 下放入刚构建的 atlas-drift.html、explore/atlas-explore.html，再执行 node tools/celestial-native-proof.mjs docs/celestial/ori-ice/evidence/native/native-proof.json。产品体积大不重复入库。脚本验证本构建的原件，不替代协调员的独立复跑。
