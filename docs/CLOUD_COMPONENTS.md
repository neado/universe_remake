# 地球云层组件库

从游戏的「场景」下拉框选择「云层组件库 · 地球」，或在本地预览地址后加 `?cloudLab=1#fly=cirrus`。首次进入时可以先看到轨道云图，显卡完成近景程序后才会出现局部云体。面板和正常飞行共用相机、时钟与材质。

## 实景调试

1. 在「卷云之上 · 12 km」先看合成画面，再单看积雨云。镜头右侧有一座带砧顶的对流塔。
2. 把低云调到 50%，切到「平流层 · 32 km」观察云街和天气系统的空隙。切换起点会重置航行位置并保留配比。
3. 选择「无云」核对地面、云影和地平线。选择「全部恢复」恢复四个通道。退出面板也会恢复默认值。单击面板标题可以收起面板，保留配比。

这里的风、云量和照明是程序模拟。云街的方向性和断续分布参考 [NASA 的哈德逊湾观测](https://science.nasa.gov/earth/earth-observatory/cloud-streets-pave-hudson-bay-6061/)。模型没有接入实时卫星云图，层高是该场景的预设。

| 通道 | 模型 | 有效范围与观察建议 |
| --- | --- | --- |
| `low` | 低云、层积云 | 640–2260 米。包含沿风排列的云街、湿润云团和地面云影。 |
| `middle` | 高积云、高层云 | 2720–6020 米。湿区成片，山地下风侧可见波状结构。 |
| `cirrus` | 卷云 | 9280–10020 米。也控制冰晶晕及极地示例的高空冰云。 |
| `storm` | 积雨云 | 局部对流塔和砧顶，随视角、距离和遮挡变化。 |

高空轨道简化为 1480 米和 9650 米两层代表高度。低于 88 公里后才逐渐引入逐段积分的局部体积。单看某一层时，当前视野可能没有该类云。

## 接入另一台地球相机

公共入口为 [clouds/index.js](../src/scene/clouds/index.js)。普通飞行使用 `flightCloudMix`。独立观察窗应单独创建混合向量，避免改变主视图。

```js
import { createCloudUniforms, setCloudLayers } from './clouds/index.js';
import { worldShader } from './earth-moon-view.js';
import { flightProfile } from './earth-moon-flight.js';

const uniforms = createCloudUniforms();
setCloudLayers(uniforms.cloudMix.value, { low: 0.6, storm: 0 });
const fragmentShader = worldShader(flightProfile('earth'));
```

将这些 uniform 合入 [createEntryDome](../src/scene/entry-view.js) 的地球材质。片段程序依赖宿主提供的球面半径、位置、太阳方向、地表深度、噪声纹理与相机参数，不能单独赋给任意平面。多个材质可以共享同一个混合向量，每台相机拥有自己的三维纹理对象，销毁相机时一并释放。底层只读像素复用。权重范围为 0–1，未知通道或非法权重会抛出异常，整次设置不会部分生效。

| 入口 | 用途 |
| --- | --- |
| `cloudComponents` | 按职责提供球壳求交、天气场、噪声、照明、云体、轨道与合成片段。 |
| `cloudShader('orbit')` | 用于 `EARTH_ORBIT`，保留天气分布和球面光照，省去局部体积积分。 |
| `cloudShader('flight')` | 以 `EARTH_BASE` 绘制地表和轨道云，以 `EARTH_BANKS` 合成近云。两次绘制共享 uniform。 |

天气场以降落点切平面为基准，坐标和高度用米，`cloudElapsed` 用秒。先加风的采样偏移，再转到轨道公里坐标。不能随相机高度缩放天气坐标。按真实渲染视口计算像素角宽。合成时先按距离排序，分别保留对流塔前方的光学厚度及总厚度，使用预乘颜色，最终输出前恢复直通透明度。

## 回归

- `node tools/check-cloud-components.mjs` 检查组件拼装、控制值、时钟与材质隔离。
- `node tools/check-earth-cloud-model.mjs` 检查三维噪声、纹理过滤与采样边界。
- `node tools/check-earth-flight-passes.mjs` 检查冷启动、低空混合及像素采样预算。
- 构建单文件后用 `node tools/capture-cloud-descent.cjs <本次目录名>` 进行独立浏览器飞行，再用 `node tools/check-cloud-transition.mjs <flight.json路径>` 复核同构建的输入、相邻画面和高度变化。采样从近云可见后开始，首屏耗时与完整就绪耗时分别记录。另测直接从轨道降落，检查编译期间的过渡。
