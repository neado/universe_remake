# 残骸带掠空彗星 · Vela

`vela-pulsar` → `deep-approach:vela-comet` 是此物理目标唯一登记入口。此分支是独立的 **WebGL 2 游戏组件候选**，不是接线后的原生游戏构建。没有改目录、共享渲染器、分支策略或部署。

## 画面与操作

双瓣彗核由同一张连续表面生成。斜接触颈、陷坑、错层和崩积块共用固定主光和 2048² 深度投影。五个喷口的根部从地表坐标取值；镜头绕到背后时由同一深度缓冲遮挡。气尘轨迹、前景碎屑、主光不跟着屏幕转动。主体使用正交投影，远星使用方向投影。按需重绘，非实时视频。

- 1–8 切换机位；指针拖动或方向键环绕；滚轮或 ＋ / − 变焦；复位恢复当前机位。
- 第 2 站默认开启双尾测角。改变下游取样距离或转动相机，比较两股流迹在画面上的分离。点「增强气尘」调整发光增益；「流动相位」手动拨动纹理和微粒，不是光变时间序列。
- 「观测札记」列出观测、推演和虚构部分。Esc 先收起札记，再退出观测。退出按键与宿主主动关闭均释放 GPU 资源、停止绘制、恢复焦点并通知宿主一次。

## 科学边界

**观测依据**。[NASA / Chandra](https://www.nasa.gov/missions/chandra/vela-pulsar/) 描述了船帆座脉冲星和高能喷流。每秒约 11 圈指中子星自转，不是彗星喷口的工作频率。[ESA 对 67P 的形貌观测](https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Getting_to_know_Rosetta_s_comet)提供双瓣、陡壁与断裂的参照；[Rosetta 对喷发源的分析](https://www.esa.int/Science_Exploration/Space_Science/Rosetta/Summer_fireworks_on_Rosetta_s_comet)将部分喷发与坑壁及地貌交界联系起来。[NASA 对 NEOWISE 双尾结构的说明](https://science.nasa.gov/image-article/apod-2020-july-22-the-structured-tails-of-comet-neowise/)区分太阳风作用下的离子流与受辐射压、轨道运动影响的弯曲尘尾。以上彗星实例都来自太阳系。

**推演**。示意风轴取主光反方向，距离单位 U 只服务模型。取相同轴向位移 d，尘尾横向分量按 0.149 d + 0.04 d² 弯曲，离子尾仅加细小扰动。把两条参考轨迹上的对应点投影后，计算由彗核指向它们的两个向量的夹角。第 2 站默认 8 U 时为 31.6°；这是相机和示意轨迹的几何结果，并非天文测量。

**虚构**。没有把此冰体当作真实发现。脉冲星风环境里能否保存如此活跃的彗核、材料组成、冰霜面积、尘气颜色、喷口、比例、星空和光照都是创作假设。没有拟合 Vela 的辐射场、彗星质量损失或粒子输运，也没有把脉冲星 X 射线喷流直接画成彗尾。

## 协调员接线建议

只在探索端确认当前系统、天体以及已进入的路线三者完全匹配后提供「观测残骸带掠空彗星」按钮。由宿主暂停飞行输入、清除按键状态，在回调中确认路线仍有效后恢复。不要在场景帧循环或其他彗星上自动挂载。

```js
import { openVelaComet } from './src/celestial-observers/vela-comet/index.mjs';
const observer = openVelaComet({
  systemId: 'vela-pulsar',
  targetId: 'vela-comet',
  route: 'deep-approach:vela-comet',
  doc: document,
  onExit: reason => { /* 协调方恢复仍有效的宿主路线与输入 */ },
});
// 切换原生路线前，由宿主执行 observer?.close('route')。
```

不匹配返回 null；同文档重入返回当前会话。snapshot() 供测试读取。只读的宿主约定不是已实现的共享接线。

## 验证与复核

- 组件冻结：esbuild 0.28.2，单文件 ESM / es2022，45,137 字节，SHA-256 `7323aa799d2aea67e22f5fb2667d930f7576818a8d96700ba3a5a469940d6ebd`。源文件逐项哈希和原图 SHA-256 在 [evidence/index.json](evidence/index.json)。不提交构建输出。
- 组件实测：独立 Chromium 158.0.8127.0 + SwiftShader，Playwright Core 1.66.0。从隔离宿主按钮进入，执行 8 机位、测量、气尘增益、相位、拖动释放及模拟取消、滚轮、键盘、札记、按钮退出与焦点恢复、重进、窄屏模拟触摸、横屏布局、Esc、第三次进入及路线销毁。三个错误入口均被拒绝；无页面或请求错误。七份模块语法检查、五项模型与证据测试通过。
- 原生**旧基线**：主协调会话报告在同一开发基准的 Explore 构建 `cedfed983bcb9e77e2b6004c3ed540693fb61fb797321e8fe6b0c5d69612889d` 选中正确目标，自动驾驶、相机改变、画面渲染、停止并重进，无页面错误。此结果只涵盖原有游戏。**候选原生进入、观测、退出、返回和重进尚未接线验证，不计通过**。未测手机真机、物理 GPU、帧率门槛、完整游戏回归和发布。
- 仓库检查：当前环境未登录 Git CLI。官方 status、next、guard 尝试均在导出目录的 git rev-parse 处受阻，**不记通过**。GitHub 连接器只读复核：开发基准 `9d0c4a97b795f89044e7b6b4d45c00bf66b37955bd3a3d4b90de13400f96a7c0`，ATLAS-DOT-READY v2 OPEN，账本核至固定起点，槽 4 唯一在办记录 `7e5db6b0129d9560e63bfe9c034762d5d288bd4dee5f9fd261c209979e0753cd`，无同目标旧锁。提交前须复读远端，协调方在完整 Git 工作树重跑 guard。

仓库根目录复核（Node 24；隔离工具环境提供 esbuild 0.28.2、playwright-core 1.66.0 和 @sparticuz/chromium 158.0.1，或通过 CHROMIUM 指向可用浏览器；本轮未改共享依赖）：

```sh
node tools/celestial-tests/vela-comet/check.mjs --evidence
node tools/celestial-tests/vela-comet/capture.mjs
node tools/dot-coordination.mjs guard --worker dot-atlas-6b22368fa88083eaa62bc98d5a22eee7 --slot 4 --id vela-comet
```

capture 默认不落盘；明确重采才加 --record。只改 src/celestial-observers/vela-comet/ 下 index、survey、nucleus、renderer、optics 五个 mjs，tools/celestial-tests/vela-comet/ 下 check 和 capture 两个 mjs，以及本说明、截图和索引。

## 原图索引

全部为上述同一构建的组件独立实拍，Playwright 直接 JPEG Q94，无裁剪、拼图或后期。01–08 为 1600×900 DPR 1；09 为 390×844 DPR 1 的浏览器模拟，不是真机。

[01 双尾分岔](evidence/01-split.jpg) · [02 双尾角度测量](evidence/02-angle.jpg) · [03 接触带阴影](evidence/03-neck.jpg) · [04 坑缘侧壁](evidence/04-wall.jpg) · [05 喷口增强](evidence/05-source.jpg) · [06 端视遮挡](evidence/06-pole.jpg) · [07 南壁掠光](evidence/07-grazing.jpg) · [08 背光面](evidence/08-nightside.jpg) · [09 窄屏取景](evidence/09-portrait.jpg)

