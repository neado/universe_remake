# Argos II · 11 张原始截图

[交接与模型边界](../README.md) · [全部校验和](SHA256SUMS) · [源码指纹](source.json)

**8 张组件渲染 + 3 张旧原生游戏实拍。** 新组件原生接线未完成，未做集成验收。以下都是隔离无头 Chromium 逐场景直接保存的 PNG，没有合成、裁切或重绘。点击缩略图或标题可打开原图。

## 01–08　组件渲染

[冻结单页 argos-ii.html](argos-ii.html)（下载后用支持 WebGL 2 的浏览器打开） · [读数与测试记录](component.json)

冻结构建 SHA-256：`1191cab3fe2760ad3a850f9cbcaf3f7abe93fae82dccb610f8341a32bed3c4db`。八个视点在同一份文件中通过可见控件触发。读数属于虚构的局部环影推演。

### [01 · 初入环影](01-first-light.png)

取样点落在密环投影；左下与右上明暗带连续越过裂隙。 探针透光率 10.7%，相对直射通量 0.104。

[![01 · 初入环影](01-first-light.png)](01-first-light.png)

1440 × 900　·　SHA-256：`9a47ed5d107f7db2bdbfd7c07ab18614057442f9433014b844cdee37ddaa31ca`

### [02 · 西缘细环](02-fringe.png)

11° 低开角，放大上缘比较相邻细环。 探针透光率 25.9%，相对直射通量 0.239。

[![02 · 西缘细环](02-fringe.png)](02-fringe.png)

1440 × 900　·　SHA-256：`1d9ade3212a63b590731707da988905377d9ab24abd56063e6d1ade182b3fb34`

### [03 · 穿过主带](03-umbra.png)

主带内部；透射率与表面环境补光分别处理。 探针透光率 33.5%，相对直射通量 0.302。

[![03 · 穿过主带](03-umbra.png)](03-umbra.png)

1440 × 900　·　SHA-256：`027c242ccd749efcd9b9f4865646931e90e3347dd5aa8596ca50d5dea3cbf899`

### [04 · 明隙剖面](04-window.png)

透光率伪彩：金色亮窗处法向光深为零。 探针透光率 100.0%，相对直射通量 0.867。

[![04 · 明隙剖面](04-window.png)](04-window.png)

1440 × 900　·　SHA-256：`e99afa36dfedd4e65e83a21b37824704f492f752fb6b51e32239f02cee6f2fe8`

### [05 · 远侧弯月](05-night-pass.png)

夜侧探针有透光率，但没有直射通量。 探针透光率 80.4%，相对直射通量 0.000。

[![05 · 远侧弯月](05-night-pass.png)](05-night-pass.png)

1440 × 900　·　SHA-256：`f9a6bda82d8099d8779bcf1684d97993335859060e8d2f18188cb8a48cba7b7d`

### [06 · 断崖斜照](06-scarp.png)

80° 相位角下的近距断壁、撞击坑与斜照。 探针透光率 58.3%，相对直射通量 0.362。

[![06 · 断崖斜照](06-scarp.png)](06-scarp.png)

1440 × 900　·　SHA-256：`a245c83cbccf669cafdd4a0061f9d6f991b855504af0d08949b9470fdf05ddca`

### [07 · 南极光栅](07-south-grid.png)

窄屏伪彩：主带内的窄透光峰；非手机实机。 探针透光率 41.1%，相对直射通量 0.321。

[![07 · 南极光栅](07-south-grid.png)](07-south-grid.png)

412 × 880　·　SHA-256：`febee7af10016cdca6e83e760401d9540a77cac9830b915bbbe877a7ca94ad0f`

### [08 · 离影回望](08-egress.png)

移开投影后的直射参照，剖面回到 100%。 探针透光率 100.0%，相对直射通量 0.946。

[![08 · 离影回望](08-egress.png)](08-egress.png)

1440 × 900　·　SHA-256：`2db7d3e419bcc5c59d144c62aada67f1340d3c02dbf55ce20cb64b7016b32bfc`

## 09–11　原生游戏实拍（旧基线）

仅验证 `atlas-orbit:card-ii` 的旧版路线，不含新测光组件。[21 个文件的冻结清单与进出记录](native.json)；按路径排序的 SHA-256 清单摘要：`34d524582b340a74c45dbd570d6fb2daefe6d8b85eb3cdc8654c2165d436b299`。

### [09 · 进入近轨](09-native-entry.png)

从船底座星图选择 Argos II，点轨道进入第一视角。

[![09 · 进入近轨](09-native-entry.png)](09-native-entry.png)

1280 × 800　·　SHA-256：`e827c7a231df11410a452928be45e32e16826b01d6d9d524e457821029a056c0`

### [10 · 追尾观测](10-native-observe.png)

按 V 切换为星舰追尾观测，仍为 card-ii。

[![10 · 追尾观测](10-native-observe.png)](10-native-observe.png)

1280 × 800　·　SHA-256：`9fbcfcf79e480c373317092b2139b5bc7945e1ed2a1b155e138735c230ab3281`

### [11 · 退出恢复](11-native-return.png)

按 X 返回星图，保持 Argos II 与母星选中；随后再入再退。

[![11 · 退出恢复](11-native-return.png)](11-native-return.png)

1280 × 800　·　SHA-256：`6cdb20884e906a86a4cd3434f3c71a4ae0e3aa27a85d74f538afa6a753c1d51b`
