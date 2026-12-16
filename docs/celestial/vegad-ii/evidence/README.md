# Vega-D2｜原图索引

[返回交接说明与科学边界](../README.md) · [冻结组件 HTML](observer.html) · [所有原图和构建 SHA-256](SHA256SUMS) · [原版主星图构建逐文件 SHA-256](native-build.sha256)

共 **11 张**，均为 Playwright 对独立无头 Chromium 窗口的直接 PNG 截取，未裁切、未拼图、未后期加字。分为两个构建；没有一张是已接线的新原生组件。

## 组件渲染：8 个观测站 + 1 个标记回访

冻结产品提交 `de25fbfc289597e5630e5d020d73cc94e1f690310d183010aabd749ef75812e0`。下载 [observer.html](observer.html)，本地打开后点“进入观测”。单文件构建 SHA-256：`7ddd9c9a0bc7a4938d8173ef5d8ce3a43e0c242cffd59691c65121f3a3db3e15`。Chromium 133.0.6943.0，DPR 1，前八张 1280×800。按数字选择机位，可拖动、滚轮变焦、点选地貌、切换照明与相对高差。

| 独立原图 | 场景与观察重点 | 距离 / 相位 |
| --- | --- | --- |
| [01 双弦断带](station-01.png) | 正面全貌：双带交叉和偏心辐射坑 | 3.82 R / 32° |
| [02 弦眼撞击坑](station-02.png) | 中央峰、内阶地与非均匀抛射扇 | 1.69 R / 59° |
| [03 错切交点](station-03.png) | 窄带覆盖宽带处的脊槽中断 | 1.45 R / 55° |
| [04 掠光剖面](station-04.png) | 沿宽带偏东取景，掠射光分出平行陡坎 | 1.83 R / 78° |
| [05 南侧遗盆](station-05.png) | 背面南侧残留的双层盆缘 | 2.42 R / 27° |
| [06 高差图谱](station-06.png) | 盆侧沟带与低地，虚构地形假色 | 1.70 R / 41° |
| [07 北极坑原](station-07.png) | 从北纬 68° 比较明带两侧的旧坑群 | 2.03 R / 49° |
| [08 薄弦余照](station-08.png) | 逆光下的弧形亮缘与晨昏线附近的弦眼坑 | 3.49 R / 122° |
| [09 标记回访](narrow.png) | 页面重载后召回 10° N、3° E 标记，390×844 窄屏，高差假色；非真机 | 1.23 R / 0° |

![双弦断带全貌，组件渲染](station-01.png)

## 原生游戏实拍：仅旧版基线

同一原版开发基准 `798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc`，`node build.mjs` 生成的 `dist/app.js` SHA-256 为 `7b03ca794b706bc5c22ad38c876a84befbcd355c7231361dfb803ad409b7c550`。Chromium 141.0.7390.0，1000×650，DPR 1，减弱动态。

| 独立原图 | 真实路径与状态 |
| --- | --- |
| [10 原生第一视角](native-first.png) | 原生星图返回参数选择织女星系、Vega d、Vega-D2；G 菜单实际点击 `vegad-ii`。到达“Vega-D2 超级近轨”，见母星与环。 |
| [11 原生星舰追尾](native-chase.png) | V 改变相机，出现星舰。G 菜单当前目标仍为 `vegad-ii`；Esc 关菜单，X 返回“织女星 · Vega 碎屑盘系 · Vega-D2”，提示“已返回Vega-D2轨道观测。” |

![原版主星图第一视角，非候选材质](native-first.png)

核对原件：在本目录执行 `sha256sum -c SHA256SUMS`；复建基线后，从仓库根执行 `(cd dist && sha256sum -c ../docs/celestial/vegad-ii/evidence/native-build.sha256)`。
