# 古沙遗迹内星：破环盆地与成组雅丹

**隔离开发构建的原生飞行主景实拍，待协调员在同一构建独立复验和正式接线。** 原认领、队列、旧候选、旧证据均保留；不代表开发线或 main 已上线。不是观测面板、预览或参考图。

[三机位旧版 vs 新版](old-vs-new.jpg) · [新版全景汇总](contact-sheet.jpg) · [连续真实飞行 MP4](flight.mp4) · [逐帧清单与 SHA-256](native-proof.json) · [相机、点击、读值、像素与原始录像时间戳](replay-report.json)

## 玩家会看到什么

1. 冻结的 Explore 打开 `?system=ancient-gate` → **G** → 点**古沙遗迹内星**名称 → **开始实景观测 [G]**。此时默认就有一个有缺口的盆地、一侧倒塌的阶壁、一组起点错开的顺风长脊；不需要先按「切换」。打开前仍是游戏原有抵近镜头，真实改动范围为此登记路线的实景主景。
2. 用**巡飞机位**滑块停在 22%，按**切换实景对照**。覆沙只堆积在受遮挡的低处与脊的背风侧；退去时仍可追踪同一条脊，脊的中段被横节理打断，岩头、背风尾和投影在渐变过程中不换位置。不是替换两张照片。站内高程是实体顶点；对着主恒星追踪遮挡的是同一份高程；细石纹理只影响表面材质，不能伪造几何轮廓。
3. **关闭实景观测** → **G** 重开应回到背风积沙；**返回飞行并接管 [Esc]** 或 Esc 退出，焦点还给 canvas，W 手动推进。本构建仅接此天体，邻居 ori-moon 的导览仍能进入、退出，但不会显示古沙主景。

近掠的第二个盆地单独按省域尺寸缩放陡崖。边缘抗锯齿是在球面几何场上做的，不对验收图作模糊或修饰。固定主脊测线的单元测试还要求迎风段平均坡度至少为背风段两倍。33% 的极斜掠视角仍可见细小的网格台阶；保留完整原图供协调员按实际画质判断。

## 实测，不用截图数冒充视觉变化

**旧 vs 新：** 对照不是把先前旧截图硬贴到新版。把旧候选和修订模型分别接到同一 `4f732aed` 正式游戏宿主，冷构建、重走玩家路线。旧、新两列的巡飞进度、相机世界位置、四元数、40° 视场、1120×720、1× 像素比和 high 画质相同；宿主源码固定曝光 1.0。走游戏的公开返回书签将公转锁在同一初态。逐机位比较原生输出至小数点后六位，见报告。旧版三张仅作参照，不计入新版交图。

|机位|旧完整视口|新完整视口|
|---|---|---|
|入口远景 3%|[旧](old-controls/02-entry-covered.png)|[新](frames/02-entry-covered.png)|
|标志中景 22%|[旧](old-controls/03-middle-covered.png)|[新](frames/03-middle-covered.png)|
|近掠 33%|[旧](old-controls/05-near-covered.png)|[新](frames/05-near-covered.png)|

**新版同机位玩家操作：** [覆沙](frames/03-middle-covered.png) → [转场中](frames/03b-middle-transition.png) → [最终露脊](frames/04-middle-exposed.png)。地貌读数来自实际挂载网格：平均覆沙厚度 **0.18046% R → 0.01444% R**；覆沙深度超过 0.8% R 的面积占比 **5.896% → 0.000%**。受光半球上（恒星高度门限 `dot>0.065`）的模型投影加权覆盖 **7.8743% → 7.3167%**，是对网格光源方向遮挡采样，不是 NASA 测值。

22% 机位的实景地貌矩形 `(590,285) 至 (1050,640)`（左上含、右下不含）共 163,300 个像素；避开 HUD、天空和飞船。8-bit sRGB 平均绝对通道差 **9.730/255**，转场中约 0.37 秒已变化 5.274/255（HUD 显示所选终态，不把 HUD 数字当过渡期间读数），无操作重复 0.001，切回残差 0.009。两个终态及渐变帧相机相同。33% 机位另有[覆沙](frames/05-near-covered.png) / [露脊](frames/06-near-exposed.png)。

**连续飞行：** 录像在独立原生游戏、正常 1× 公转与实时浏览器时钟下，从 0% 的定格机位点「继续巡飞」，直到游戏结束巡飞。53.0 秒，保留 138 个浏览器合成帧和原始时间间隔；软件渲染的录像不是恒定帧率或硬件性能保证。没有拼接、放大、插帧或生成图。另一次静态复测实测退出后 W 操作飞船位移 4.170 场景单位。

## 冻结与协调复跑

- 共同开发基准：`4f732aed371798d7c6f10759e11b07b26a3fae9623aab4db795ee92bb047d303`；原候选 `3e1d53a`；新版地貌源 `91e4bf88f186c55c8e7b894b5c2640447bf4608c9f0467bddd08273411132cad`。旧版重新接入相同宿主的完整源码 `5902a9717eabe73fd866e4507bdafab68c565d4b82bbb9a56a2be99d19be5d52`；新版完整试接源码 `582107b98727f2881ca0b493a4f427a15a38019389d7e672cd76ae06bde80d8d`。
- 新版双产物构建 ID：`bf6fd85fd6d50e124d1cde498e8445e9e1be0c092627628f224e97a06cf18dbd`。Atlas `09694ed8ec6d996049815a702faf6ca9041812c82fe8c83f02b56660c1771625`；Explore `4a65f0fa500c49eabf943c6bc1382a7556e9f5c9fc7c69c5dc46a282811b3ae3`。旧试接 Explore `7fc2f582d23bc63903d9d2310c094d922fe81be2e0a44e7abf1c7a25a53d3489`。
- [只供协调员审阅的两行登记](coordination-registration.patch)。候选没有写共享文件。在独立、完整的本地开发工作树中运行 `git fetch /绝对路径/isolated-trials.bundle HEAD`，切到上述新版源码。安装锁定依赖后 `node build-html.mjs && node tools/build-explore.mjs`。用同一 bundle 的旧试接源码可重建旧版 Explore。
- 用独立 cache/fontconfig 的 Chromium 138、Playwright、固定 1120×720。候选工作树中 `node --test tools/celestial-tests/ori-desert/terrain.test.mjs`；设置 `CHROMIUM` 后，`node tools/celestial-tests/ori-desert/replay-v2.mjs <Explore-HTML> <独立输出> new`。旧比较将最后参数改成 `old`；连续录像改成 `movie`，之后 `python tools/celestial-tests/ori-desert/encode-flight.py <录像输出目录> <视频.mp4>`。实测时严守共享机器两台整游浏览器上限。
- 在当前开发工具运行 `node tools/celestial-native-proof.mjs docs/celestial/ori-desert/evidence/visual-v2/native-proof.json`。这是结构与内容哈希核验，不是协调员画质结论。原版 guard 必须在原锁/原候选分支单独运行。

在候选根目录可以逐字节复核本地原件并重算矩形读数：

```sh
E=docs/celestial/ori-desert/evidence/visual-v2
(cd "$E" && sha256sum -c SHA256SUMS)
python tools/celestial-tests/ori-desert/measure.py "$E/frames/03-middle-covered.png" "$E/frames/04-middle-exposed.png" "$E/controls/noise-middle.png" "$E/controls/undo-middle.png" 590 285 1050 640
```

## 证据边界

[HiRISE 火星层状雅丹](https://science.nasa.gov/resource/layered-yardangs-3-d/)是 NASA/JPL-Caltech/University of Arizona 对真火星退化撞击坑内顺向脊和局部积沙的观测。这里只参考地貌关系，**没有**从该图取样作高程、贴图或验收图。盆地布局、风向、岩层、着色、夸张高程、两种沉积状态和时间均为游戏推演/虚构，不是该虚构星球的观测或侵蚀时标。没有推主线/开发线、没有协调员独立复跑、没有测真机触摸、全游戏性能或其它正式路线。
