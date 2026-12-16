# Carina e · 甲烷线翼光谱仪

`carina-e` 只指 ATLAS 船底座星域里的**虚构深蓝冰巨星**，入口是 `atlas-orbit:carina-e`。它不是一颗确认或候选的系外行星，也不是独立探索版的 `car-icegiant`。虚构卫星 Keel Ice（`care-i`）独立。原版光环、轨道、温度设定、不可着陆规则和场景地图不改。

## 操作和模型

在近轨打开观测台，先固定柱量和霾光，改变相对压力。高压力让归一化洛伦兹截面的心部变浅、翼部增强；随后用“匹配合成参考线心”让两组参数具有同样的未模糊线心，移探针到 ±1.20，观察仍有差异的线翼。再用分辨率模式比较同一条谱线到达低分辨仪器后变圆、变浅的变化。谱条来自同一组计算点，不是另一数据集。

- 单条归一化线：`L(Δν)=γ/[π(Δν²+γ²)]`，`γ=0.145+0.32P`，`P` 是任意的相对模型参数；面积随展宽不变，不是实验中某一条线的参数。
- 单层幅度 `F = h+(1-h) exp(-N L)`，`h` 是不走完整吸收光路的散射份额，`N` 是任意单位的有效甲烷柱量。真实气溶胶的反照率、频率依赖、温度、层状辐射转移和碰撞诱导吸收远比此式复杂；未模拟真实谱线重叠、多普勒展宽、线移、颗粒相函数和真实仪器噪声。
- “相同线心”仅用于说明合成数据有歧义；解是 `N=-ln[(Fref(0)-h)/(1-h)]/L(0)`。霾光或柱量绝对值不是大气检索结果；等效宽仅在 `[-2.6,2.6]` 相对绘图窗口内比较。模糊档采用单位面积高斯核，无真实分辨率、波长标定或确证。

## 真实依据

- [H₂ 致 3.3 μm CH₄ 展宽实验](https://doi.org/10.1016/j.jqsrt.2019.106649) 证明氢压力变化可改变仪器观测到的甲烷谱线。实验的特定温度和系数没有用作 Carina e 的输入。
- [Irwin et al. (2022), Hazy Blue Worlds](https://doi.org/10.1029/2022JE007189) 分析真实天王星、海王星的 HST/STIS、IRTF/SpeX、Gemini/NIFS 光谱，说明多波段数据才能约束本来相互混淆的甲烷和气溶胶影响。[NASA 科学解读](https://science.nasa.gov/solar-system/planets/neptune/why-uranus-and-neptune-are-different-colors/) 另述真实冰巨星的蓝绿外观和霾。真实观测与单条合成线不共享波长范围或绝对刻度。
- 独立实测页展示原论文 Fig. 1（© Irwin et al. 2022，HST/STIS + NASA IRTF/SpeX）并保留原图横纵轴、图例和 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。取[作者机构存档 PDF](https://research-information.bris.ac.uk/ws/portalfiles/portal/335047934/JGR_Planets_2022_Irwin_Hazy_Blue_Worlds_A_Holistic_Aerosol_Model_for_Uranus_and_Neptune_Including_Dark_Spots.pdf) 第四页对应边界 (190,79,555,324) pt，光栅化为 913×613 PNG。未放入模拟运行，未重算或改写；上图彩线为人眼响应参考。原 PDF SHA `c714a344b77895bde6497cc4eb13fafe0df663247b40c9d0cf8f729f5ac23c90`，PNG SHA `c072dcccf3c235ae2a60d43e5ff177018d94e1cfb4a4a4c555077455f4c7cc9a`。

## 权限和验证

复用不修改 `../_shared/shell.js` 的独占原生弹窗。主会话在 `src/main.js` 导入 `syncCarinaESpectrum`，路径 `./celestial-observers/carina-e/index.js`，在近轨观测更新处调用
`syncCarinaESpectrum(app, observationPrimary ? state.systemSpec?.id : null, observationPrimary ? state.orbitBody?.id : null, resetNavigationInput);`

`node tools/celestial-tests/carina-e/check.mjs` 验证精确身份、归一化展宽、同线心反例、霾光、分辨率。真浏览器冻结运行使用实际 G→G 近轨和 Escape / X 返回，截图分开标明组件与游戏实机；390px 截图不宣称实测手机性能。
