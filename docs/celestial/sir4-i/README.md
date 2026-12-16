# Frostbite · 天狼星 IV 冰月观测

**候选组件，未接入原生游戏。** [原图索引与离线构建](evidence/README.md)分别列明组件截图和原生旧版实拍。

- 唯一登记入口：`atlas-orbit:sir4-i`。恒星系 `sirius` → 母星 `sirius-4` → 卫星 `sir4-i`，名称 Frostbite，导航键 `moon:sirius:sir4-i`。不为别名另建目标。
- 工作基准：`253a9c26044b96cac75ec4cd85dbde6bad4d0d1ad05ebedb049baeaca388c5de`。v2 领单：`38a42192136d55ab4b6dffff50f503418139e162f8f9bc5a98255ecfdea688ec`，工作者 `dot-atlas-6b22410800b483e89ac0919180dba1e9`，槽 3。
- 变更仅在 `src/celestial-observers/sir4-i/`、`tools/celestial-tests/sir4-i/`、`docs/celestial/sir4-i/`。

## 给集成协调员

请在原生近轨观测确认目标为 `sir4-i` 后，为玩家提供独立冰月观测入口。由主程序显式创建有宽高的宿主容器，按需导入：

```js
const { mountFrostbite } = await import('./celestial-observers/sir4-i/index.mjs');
const observer = mountFrostbite(host, {
  onExit: ({ route, id }) => restorePreviousOrbit(route, id),
});
```

`host`、`restorePreviousOrbit` 由协调员提供。挂载期间主程序需暂停原生帧循环及快捷键、解除指针锁、让底层控件失焦；组件不接管全局监听器。退出按钮和 Esc 会先卸载组件，再调用 `onExit`；切换场景时主动调用 `observer.dispose()` 可只卸载，不重复触发返回。请保留父星、卫星、镜头和目录上下文，让玩家能回到 Frostbite 近轨并用 X 返回目录。集成后须从实机入口复测进入、相位角与机位切换、退出、重入和焦点恢复。未修改共享渲染器、目录、存档或入口。

## 科学与虚构边界

- **观测**：[NASA/Hubble 天狼星双星观察](https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/)支持天狼星 A 与白矮星 B 的身份，不是对本游戏行星或卫星的观测。[NASA/Galileo 的木卫二交叉脊与裂隙](https://science.nasa.gov/missions/spacecraft/europas-crisscrossed-ridges-and-fractures/)只作为冰面形态的现实参照；未使用其图像或测量数据生成贴图。
- **推演**：远距单向光源、正交投影和理想不透明球面下，投影亮面比例为 `(1 + cos α) / 2`。相位角 α 是从月心看光向与视向的夹角。此比例针对完整圆盘，不是画框内亮度、实测光变或双星照明解。程序以局部高度差近似法线，加入人工暗面补光；不模拟阴影遮挡、挥发物光谱、真实轨道或年代。
- **虚构**：Sirius IV、Frostbite、撞击盆地、极区与冰裂纹均为游戏设定。颜色、镜头指向、表观比例和构图不用于天体测量。裂隙增强是几何掩码伪彩色，不是温度、成分或生命指示。画面经纬度为虚构球体视轴坐标，左下角不是实测位置。

## 验证

- Node 24，模型测试 4/4；仓库 targeted 对四个组件模块实跑 30/30，缓存 0，跳过 0。为隔离日志，在工作基准的外部快照运行 targeted，输入与该分支源文件一致。未执行全量 quick、探索及战斗构建，也未发布。
- 组件与冻结 HTML 两次独立 Playwright 交互通过，8 张场景截图逐字节一致。包含拖动、键盘转动、视角循环、相位两端、翻转光向与回切、裂隙层、Esc、按钮退出、重入及 390×844 窄屏布局与末项触达。非真机、未验证物理触控和性能预算。
- 原生旧版：从天狼星目录点击 Frostbite，按 4 进入真实近轨，V 切换追尾，X 退出并保留母星及卫星，均已验证。独立 Chromium 133 加载原生场景崩溃；换用 138.0.7204.0 + SwiftShader 后通过。网页异常、请求失败、页面控制台错误均为 0；关闭浏览器时 GPU 进程记录两条 SharedImageManager 清理信息。中英字符清晰，旧目录的卫星前缀符号 ↳ 在默认无头字体回退下显示方框，未改共享样式。独立字体探针限定 DejaVu 与 Noto 后符号可见，未将该探针当原生复验。
- **新组件原生验收未测**：等待协调员接线并以统一构建复验。旧版和组件两项通过不可替代原生验收。

### 复现

在仓库根目录，测试依赖通过独立环境提供 Playwright 1.62.1、esbuild 0.24.2。可传入 `CHROME` 指向已解包的独立 Chromium（实测固定 `@sparticuz/chromium@138.0.2`），每个槽分开设置临时目录和可写 Fontconfig 缓存。以下输出示例都写在工作树外，运行原生测试前须确认浏览器名额。

```sh
node --test tools/celestial-tests/sir4-i/model.test.mjs
node tools/celestial-tests/sir4-i/freeze.cjs ../frostbite-rebuilt.html
node tools/celestial-tests/sir4-i/component.cjs ../frostbite-source
node tools/celestial-tests/sir4-i/component.cjs ../frostbite-frozen --frozen
node tools/celestial-tests/sir4-i/native.cjs ../pristine-dist ../frostbite-native
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22410800b483e89ac0919180dba1e9 --slot 3 --id sir4-i
```
