# Cen 外轨气巨星：云隙与深层热窗

`alpha-cen-ab` 只指 Atlas 内**虚构**的 Cen 外轨气巨星。它不是确证系外行星，不代表真实的半人马座 A/B 两颗恒星、比邻星 C 或它们的测量，也不更改哪个真实天体属于哪颗恒星。原写定的轨道、球体、三颗虚构卫星、着陆门禁和探索版不变。本观察仅走 `alpha-centauri` 星系里的 Atlas `alpha-cen-ab` 近轨 ID。

### 可观察什么

- 转动盘面找固定的程序云隙、高云和南部涡流；取同一位置比较可见反射、886 nm 强甲烷吸收与 4.7 μm 热窗。空间层次没有互换成三个随机纹理。暖色可见图是艺术配色，另两波段是假色，互不使用同一个色标。
- 可见光反射亮度随示意云厚增大而增大。886 nm 附近以高、低两个反光层的相对贡献示意甲烷的吸收，主要让高云显出；不是吸收光谱拟合。4.7 μm 使用深层背景与较冷上层的一层传输式 `I/I_deep = exp(-τ/μ) + (1-exp(-τ/μ))*B(165 K)/B(225 K)`，黑体值在同一波长求比。温度仅为计算输入，不能从它反推真实高度、表面温度或甲烷柱密度。膜厚滑块改变示意云厚，不改变甲烷丰度。盘面着色使用斜视路径，取样读数标为垂直、各波段归一化相对信号。
- 真实对照只涉及木星。[NASA/JPL Galileo SSI PIA01114](https://www.jpl.nasa.gov/images/pia01114-using-methane-absorption-to-probe-jupiters-atmosphere/) 于 1996-11-05 得到同一赤道区的两套近红外反射拼图（732 nm、886 nm）。右幅的较深云层反光因更强甲烷吸收被压低；不是热辐射测温。另见 [Wong et al. 2020](https://doi.org/10.3847/1538-4365/ab775f) 和 [NASA 的 2018-04-01 Hubble/Gemini 木星大红斑观测](https://science.nasa.gov/asset/hubble/jupiters-great-red-spot/)：其中一些可见暗带在 4.7 μm 为亮区，支持遮挡较少的解释。它们不是同一时刻、不是这里展示的 Galileo 图像的第三波段，也不为虚构行星确认任何大气结构。

### 观测素材

NASA/JPL-Caltech 署名。按 [JPL 使用政策](https://www.jpl.nasa.gov/jpl-image-use-policy/) 保留署名、来源和说明，不暗示背书。原始 [PIA01114 JPEG](https://d2pn8kiwq2w21t.cloudfront.net/original_images/jpegPIA01114.jpg) 为两幅上下排 1000×1700（SHA-256 `ec6a13fdb83f1be07457548c651f2f72fee62f909a4c38920a69aaf20cd9cb12`），裁掉黑边并等比缩小后排成 960×438 左右对比，没有重上色、补画或重新校准（SHA-256 `f0cb85ab49419d00fce1ec17505eab20706c238a154dfd38839766ed2f204482`）。

### 独占与接线

模块自带独占样式、按键与触摸操作；不会为其他天体挂载，不增加天体条目。主会话在原生轨道仪器更新处接线：从 `./celestial-observers/alpha-cen-ab/index.js` 进口 `syncAlphaCenOuterObservation`；在 `syncBinaryObservation` 之后添加一行：

```js
syncAlphaCenOuterObservation(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);
```

运行 `node tools/celestial-tests/alpha-cen-ab/check.mjs` 验证数值、固定路线、投影和观测资产摘要。浏览器证据分开记录实际靠近、操作和退出，以及真实捕获的仪器状态。组件图不是 3D 航行截图，窄屏不代表手机硬件。
