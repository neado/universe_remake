# 星际母港与锚站精细化

把 ATLAS DRIFT 独立探索版的殖民母港和电梯锚站做得更接近两张参考图，采用 EX-27 已验证的网格清理、多视图纹理、PBR 材质与独立结构件流程。延续用户认可的鼠标操舵、键盘微调、固定步长飞控、EX-27 登陆艇和实际手动停靠。

## In scope

- 三联离心居住环与静止中轴。增强环体层次、窗框、检修段、承力肋与远近尺度。
- 生态圆筒。用有厚度的独立玻璃分段和可见内部层次表现水、绿化、建筑与桥梁，保持中央贯通航线。
- 电梯锚站。将当前外侧干船坞样板扩展成与竖直塔、四向干船坞、悬索和行星云海组成的可读整体。
- 两个可到达的观察机位，分别复现参考图的生态母港与电梯锚站构图。
- 继续使用独立探索模块和 Blender 4.2 管线，保留当前 EX-27 登陆艇与主舰作为尺度参照。
- 鼠标左键保持舰首操舵，右键保持自由观察，键盘维持细速、刹停、倒车和登陆艇进坞。

## Done

- 可重现的 Blender 导出和独立离线包。
- 两个场景的实机位截图能辨认主轮廓、结构层次和行星地平线。
- EX-27 可从定位点手动飞至外侧干船坞、低速停稳、锁定和释放。
- 记录页面错误、控制台错误、模型尺寸、最终构建哈希和操作证据。

## Approach

- 先做资产拆分和坐标核对，再细化生态环与筒舱、电梯锚站与悬索，最后校准灯光、地平线和观察构图。
- 近景承力结构、窗框、对接夹具和甲板使用可见实体几何。大面用各自对应的展开贴图、基础色和粗糙度纹理。透明玻璃、水面和内部建筑分开建模和排序。
- 用命名锚点关联模型门平面、泊位、摄影机目标和碰撞代理，避免资产比例、飞控和镜头坐标漂移。
- 保持当前固定 120 Hz 飞控积分，在集成时再按同一输入回放复核帧率一致性。

## Decisions

- 直接完成并集成到现有独立星舰探索版，离线 HTML 是可交付入口。
- EX-27 是登陆艇和泊位的尺寸标尺。
- 母港与电梯图里的构图和结构为验收目标，项目世界里的装饰灯光以可观察结构和进场操作为准。
- 用户授权主会话安排 GPT-6.1 Sol 编写核心代码，主会话负责资产接线、集成和最终验收。
- 当前外侧干船坞已能由 EX-27 实际对接，见 `D:/SolarAtlasLogs/orbital-port-20261204-drydock/result.json`；母港整景仍未满足参考图构图。

## Implementation plan

1. GPT-6.1 Sol 只读检查模型坐标、环结构、场景锚点、材质处理和目标机位，提出核心模块设计及碰撞风险。
2. 用户指定的 GPT-6.1 Sol 负责核心 Blender 几何与必要的探索场景资产接口，按明确文件所有权实施三联环、生态筒内景和电梯塔/索幕。输出局部实现说明和导出路径。
3. 主会话集成模型坐标、材质和观察锚点，更新离线包。
4. 主会话在独立 Edge 检查两张目标构图和实际 EX-27 靠泊路线，并修正可复现的集成问题。

## Open questions

- 无。纹理图集布局、组件拆分、LOD 和便于实现的局部细节由实现者按视觉与性能结果决定。

## Implementation and verification status (2026-12-04)

- Core Blender detail and runtime integration are implemented; the isolated export is copied into `assets/combat/colony-complex.glb`.
- `npm run check:targeted` passed. The offline single-file build was opened in isolated Edge at 800×500; both stable district shots reported zero page and console errors. After the drydock camera settled, actual EX-27 approach, low-speed docking, lock and release passed (pre-lock distance about 0.078 units).
- Evidence and hashes are recorded in `docs/PROJECT_COMPLETION.md` and `D:/SolarAtlasLogs/orbital-port-final-20261204/`.
- This is a geometry and camera improvement, not accepted as a perfect reproduction. The habitat and rings appear in reverse left-right order from the reference, the planet framing differs, and unrelated station structures enter the wide shots. Real GPU performance and real-device coverage remain unmeasured.

## Follow-up refinement and verification status (2026-12-04)

- Expanded `tools/blender/build_colony_complex.py` and `tools/blender/orbital_port_detail.py` in Blender 4.2: added outer ring-to-ring longitudinal trusses, forward antenna needles, multi-tiered biosphere terraces/waterfalls/central white conical pavilion (with narrowed exterior spine rails), 3rd lower elevator dock tier with vertical inter-tier trusses, warm recessed hangars, yellow dockyard cranes (clear of `ai == 0` outer berth), lower cable spreaders, and a `R=44` circular cloud-sea base ring (`colony-complex.glb`: `1,765,476 B`, SHA256 `CE73B2C08541A1B3749335EA0B21482A74FFF243152C8BEA507EA11EFBFD44D4`, `drydockGeometryChanged: false`).
- Updated `src/explore/explore-scene.js`: expanded `imp-ecum` radius to `420` (`systemScale: 0.038`) while keeping `elevAnchor` and `drydockBerth` unchanged, corrected `col-biosphere` left-to-right framing (rings left, biosphere right, planet horizon lower-right, zero unrelated structures), leveled `col-elevator` upright framing, upgraded to 48 taut cables and three-point warm/cool lighting, and removed `Port_Glazing` white clearcoat glare.
- Rebuilt `dist/explore/atlas-explore.html` (`11,096,635 B`, SHA256 `99D769C956EAFADDB5F516C5F84E1B5256DC5E74A0C248F83F9FB18D9A98C6F2`). Isolated Edge (`1280×800`, SwiftShader) stable screenshots, EX-27 drydock launch/low-speed approach/lock/release (`distance: 0.566`), and `npm run check:targeted` all passed with 0 page/console errors. Evidence saved in `D:/SolarAtlasLogs/orbital-port-followup-20261204-1054/`.
- Remaining gaps: far-wall interior still shows simplified terrace bands compared to the concept art's dense cityscapes, and volumetric cloud-sea layers are not yet modeled; SwiftShader results do not measure real GPU frame rates.

## Sci-fi arcology city refinement (2026-12-04)

- Added `tools/blender/orbital_port_city_prototypes.py` (6 sci-fi prototypes `Proto_ArchA..F` + 2 Hero landmarks `Hero_AtriumPavilion` & `Hero_MaglevSkybridge`) and updated `tools/blender/orbital_port_detail.py` (`colony-complex.glb`: `1,759,852 B`, SHA256 `A86E4224F4B337DE733E0A03D07E5B822484178C5F12E06F8E3358AE169B1B24`, `drydockGeometryChanged: false`).
- Added `src/explore/orbital-port-city.js` and integrated into `src/explore/explore-scene.js`: `720` instanced sci-fi buildings (`r >= 25.8` hard clearance from `R = 24` corridor), `1,350` tri-color tree canopies, `3` conical atrium pavilions, `12` parabolic maglev skybridges, `100` animated maglev shuttle streaks, `1024px` facade PBR atlas, `PMREMGenerator` orbital env map, custom Fresnel glazing shader, and `col-city-closeup` camera preset.
- Generated and integrated Hunyuan3D-sourced hero port subassemblies: `assets/combat/port-dock-arm.glb` via `tencent/Hunyuan3D-2.1` (`1,581,784 B`, 7,500 polys, full PBR textures) and `assets/combat/port-bearing-hub.glb` via `tencent/Hunyuan3D-2mini-Turbo` + Blender 4.2 UV projection (`558,308 B`, 16,532 polys), mounted externally at `R >= 41.0` without obstructing the `R = 24` corridor.
- Rebuilt `dist/explore/atlas-explore.html` (`14,077,403 B`, SHA256 `AA1B604690E9B0E6719B744953E511009E468201E5B0B7DDDDAD80F04330BDAA`). Isolated Edge (`1280×800`, SwiftShader) screenshots (`biosphere-stable.png`, `biosphere-city-closeup.png`, `elevator-stable.png`), EX-27 drydock docking (`distance: 0.078`), and `npm run check:targeted` all passed with 0 errors. Evidence saved in `D:/SolarAtlasLogs/orbital-port-hydr-20261204-1442/`.
