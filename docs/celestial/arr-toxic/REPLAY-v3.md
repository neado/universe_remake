# #57 / arr-toxic：斜掠破碎云壁，同版独立复跑

这是正式 **Explore 飞行主景** 的隔离候选接线，不是仪器、组件、照片或独立预览。原 v1/v2 资料、认领和旧审查均保留。画质与原生功能须协调员分别复核；此分支不合并、不发布。

* 本轮目标是让先前几乎连续等宽的双旋臂分解为不同长度、偏转与高度的局部云砧。保留同一只暗眼，保留下层吸收场、近暗处低信号说明和双波段对照。在 550 nm 的默认航线**不按 G**，先看远景断弧；中段不靠数字变焦，绕侧面跟随同一暗眼，透空处有较低暖色层，侧光把不同高度和泄漏位置分开。365 nm 为同一区域的模拟强吸收假彩，不是另一颗行星或几何换皮。
* 三个目标文件：`cloud.mjs` 给局部云砧的非闭合角域/厚度/边沿及低层剪切纹；`native.mjs` 实际细分/置换外壳顶点并渲染透空、照明和投影，玩家切换吸收系数；`flight.mjs` 给中段加侧向/纬向位移，保持原生跟随、停机位重画和接管。没有修改相机曝光来制造材质变化。
* 隔离生产基线 `7d226dbd0af30df4e2f8589aaeac608a4638f258d30f7d74ab76d270cacfe2ae`、目标源码 `c996240c3bfdd0e729118feb63f1eb797c89994c2c90c636e791520010b18b0b`。协调员将 [integration-v3.patch](integration-v3.patch) 对照**合入时**的共享文件局部接线：仅给目标注册默认材质、随体轨迹、保持/返回条件、专属观察时自动背景排除。若共享代码已变，不能以整文件覆盖。原始 claim 的开发基准不是本次冻结运行的开发基准。
* 科学边界：这是虚构天体；波段只是用于可交互比较的可见光和 UV 波段，吸收系数、云厚、切变、颜色和轨迹是程序化假设。使用 ESA 的[金星 365 nm 紫外云影像](https://www.esa.int/media/ultraviolet-view-of-cloud-structures-at-venus)仅作双波段云纹可见性类比，不把 Venus 图像当成游戏证据，不声称对本虚构天体有观测。

## 构建与真实游戏操作
从原认领分支抓全历史，确保目标源码和开发基线可读。以此提交中的 build-v3.sh 在四个全新目录构建；默认 npm ci，离线可用对应 lockfile 的绝对 BUILD_NODE_MODULES。禁止让旧输出混入冻结目录。

~~~sh
s=c996240c3bfdd0e729118feb63f1eb797c89994c2c90c636e791520010b18b0b
t=tools/celestial-tests/arr-toxic
bash "$t/build-v3.sh" "$s" /tmp/q4-fresh-A new
bash "$t/build-v3.sh" "$s" /tmp/q4-fresh-B new
bash "$t/build-v3.sh" "$s" /tmp/q4-old-material old-material
bash "$t/build-v3.sh" "$s" /tmp/q4-old-route old-native
cmp /tmp/q4-fresh-{A,B}/dist/atlas-drift.html
cmp /tmp/q4-fresh-{A,B}/dist/explore/atlas-explore.html
~~~

打开冻结版 Explore，查询参数 `?system=arrakis-dune`。从「天体导览」点「翡翠毒雾外巨星」，在不要按键/拖动的默认巡飞观察暗眼与云墙，从远段到侧面，等待飞掠自然结束。再次从导览进入，G 进入控制；巡飞机位滑块依次实际设 8%、28%、53%、76%，确认机位定格，逐一点击对照从 550→365→550，同一像素区必须可逆。G 关闭和重开时恢复 550 nm，焦点回比较键；分别以退出按钮或 Esc 退出，焦点回画布。1 切追尾，比较相同 12 帧的无键与 W 接管；星系内进入 arr-desert 不能得到 arr-toxic 的渲染状态，返回测试。分别比较三套渲染：V2 自己的默认路线、V2 材质放到 V3 原生路线、V3 新材质/新路线。后两套用于同机位归因，第一套用于分开说明路线改变。

独立无头 Chromium、Playwright、sharp、Fontconfig/Noto CJK、ffmpeg/ffprobe、Python/Pillow/numpy。每次设独立缓存及输出，不借用用户窗口；共用设备时持该项目的游戏锁，一次一个完整浏览器。replay-v3.cjs 仅模拟可见玩家输入，观察 Three 的公开开发工具事件读取绘制矩阵和曝光，不改世界状态。圆盘随体公转导致不同时段绝对宇宙坐标不一致；比较用相对实绘云体的姿态并分别记录真实 FOV、曝光。

~~~sh
export CHROMIUM_BIN=/path/to/isolated/chromium
export FONTCONFIG_FILE="$PWD/tools/celestial-tests/arr-toxic/fonts.conf"
ARR_TOXIC_VARIANT=new node "$t/replay-v3.cjs" /tmp/q4-fresh-A/dist /out/new "$s"
ARR_TOXIC_VARIANT=old-material node "$t/replay-v3.cjs" /tmp/q4-old-material/dist /out/old-material "$s"
ARR_TOXIC_VARIANT=old-native node "$t/replay-v3.cjs" /tmp/q4-old-route/dist /out/old-native "$s"
python "$t/compare-v3.py" /out/old-material /out/old-native /out/new
python "$t/default-film.py" /out/new /out/old-native
python "$t/measure-eye.py" /out/new
node "$t/measure-layers-v3.mjs"
node "$t/remeasure.cjs" /out/new
node --test "$t/native.test.mjs"
node tools/celestial-native-proof.mjs /out/new/native-proof.json
node tools/dot-coordination.mjs guard --worker dot-atlas-quasar-b31f2a7d --slot 4 --id arr-toxic
~~~

[原图、录像、定量与清单](evidence/native-v3/README.md)。控制版真图和缩略比较板不计入新版 10 张原图；软件渲染耗时不代表手机/独显。协调员应从同一产物重放，不以文件检验代替画质或交互判断，合入后还需复建。
