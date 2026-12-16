# 船底座主小行星带 · 原图索引

[接线、来源与复现步骤](../README.md) · [文件摘要](SHA256SUMS) · [旧版原生记录](native.txt) · [组件记录](component.txt)

**8 张组件渲染**：全部来自同一份独立、离线的 [冻结组件 instrument.html](instrument.html)，下载 HTML 后可直接打开。SHA-256：`8d09d83ca18f1bee62e7929195c937b9aaf3edb5fe30db6ce516c8ca76636274`。视口 1440 × 900，基线 12 km，画面均为双站采样完成后的实际交互状态。

**3 张原生游戏实拍**：未接入本组件的旧版 Explore，1120 × 720。基准 `79b1aca78a4cca946de35631362fbd12a6902d5998eafabf936256b267e584e3`，运行 `node tools/build-explore.mjs` 生成 `atlas-explore.html`（14,448,028 字节），[冻结原版构建 SHA-256](stock.sha256)：`e20114ea24246033450ad9454721ca1245df343434737707d8200810233831b5`。原生大文件按固定基准重建，不在候选分支重复存放。

**新组件接入原生后未测。** 以下全部是 Playwright 直接截取的未编辑 PNG 原图；点击文件名可看原尺寸。未使用裁切、拼贴、模拟截图或重复视场。

| 原图 | 来源 | 观察场景 | SHA-256 |
|---|---|---|---|
| [native-01-guide.png](native-01-guide.png) | 原生游戏实拍 | G 导览：船底座主小行星带、标题和跃迁操作 | `afa6ed2cd39ea4e6f52c35bec979faf7ff1f9e902133b0c4de134e6829bf1aa8` |
| [native-02-belt.png](native-02-belt.png) | 原生游戏实拍 | 跃迁结束：chase 追尾，岩带内近景；目标锁和坐标见日志 | `3c1c3c031f5b93df6a97cd6302f3bfcd34132276ab72407131b76b5cffa03cc9` |
| [native-03-tour.png](native-03-tour.png) | 原生游戏实拍 | 标题巡礼：碎岩剪影、主星与巡礼 HUD；Esc 后回追尾 | `e77f87703d18073dcfc84bd2184be5b2e8226ae6aac2cebcf02a3d0ad0c29603` |
| [survey-01.png](survey-01.png) | 组件渲染 | 断脊 · B 站，斜向岩脊与背景尘带，72 km | `e36f960505e5cfda6939037e033434ed88b496f2f831c3162161570f9c64fd2f` |
| [survey-02.png](survey-02.png) | 组件渲染 | 镜门 · A 站，两翼近岩夹住中央目标，141 km | `d52f50213dd8cbe760e0667dff3a96aa7d7bb9546d7cc03fcb8b437b3896927c` |
| [survey-03.png](survey-03.png) | 组件渲染 | 月牙 · B 站，逆光窄亮边，46 km | `84b78905c7d636e37ddb36bb271aecbdc43e334484508fba3371f0ebf480afff` |
| [survey-04.png](survey-04.png) | 组件渲染 | 琥珀湾 · A 站，向外弯折的碎岩流与带环巨星，218 km | `38ba72171c1be840eb419e424263b7b8f43935be84ae3c86284e00074db971e7` |
| [survey-05.png](survey-05.png) | 组件渲染 | 刻痕 · B 站，最近的撞击坑特写，40 km | `7ae7df189b8229d116109341e538ee061f5173af794c667890281d144b2d866a` |
| [survey-06.png](survey-06.png) | 组件渲染 | 远帆 · A 站，薄岩侧影对照远处星环，168 km | `6ba625a223c148927c0d0860fe62647ccbd50e0cd3ac6cf02e4a70e4d995428d` |
| [survey-07.png](survey-07.png) | 组件渲染 | 霜桥 · B 站，近邻岩体掩住星光，93 km | `8e9991d80bf5f2a136cc56d10533934f505dc3e27923020ddc949678811fb314` |
| [survey-08.png](survey-08.png) | 组件渲染 | 回声 · A 站，外缘弧线与最小双站视差，280 km | `f8f6128288bdef58b742f41b3b6241fa6afa499069efa6a3a7ca4b0972590886` |

## 组件渲染 · 八段岩带

**断脊 · B 站，斜向岩脊与背景尘带，72 km**

![组件渲染 · 断脊 · B 站，斜向岩脊与背景尘带，72 km](survey-01.png)

**镜门 · A 站，两翼近岩夹住中央目标，141 km**

![组件渲染 · 镜门 · A 站，两翼近岩夹住中央目标，141 km](survey-02.png)

**月牙 · B 站，逆光窄亮边，46 km**

![组件渲染 · 月牙 · B 站，逆光窄亮边，46 km](survey-03.png)

**琥珀湾 · A 站，向外弯折的碎岩流与带环巨星，218 km**

![组件渲染 · 琥珀湾 · A 站，向外弯折的碎岩流与带环巨星，218 km](survey-04.png)

**刻痕 · B 站，最近的撞击坑特写，40 km**

![组件渲染 · 刻痕 · B 站，最近的撞击坑特写，40 km](survey-05.png)

**远帆 · A 站，薄岩侧影对照远处星环，168 km**

![组件渲染 · 远帆 · A 站，薄岩侧影对照远处星环，168 km](survey-06.png)

**霜桥 · B 站，近邻岩体掩住星光，93 km**

![组件渲染 · 霜桥 · B 站，近邻岩体掩住星光，93 km](survey-07.png)

**回声 · A 站，外缘弧线与最小双站视差，280 km**

![组件渲染 · 回声 · A 站，外缘弧线与最小双站视差，280 km](survey-08.png)

## 旧版原生游戏实拍 · 同一构建

**G 导览：船底座主小行星带、标题和跃迁操作**

![原生游戏实拍 · G 导览：船底座主小行星带、标题和跃迁操作](native-01-guide.png)

**跃迁结束：chase 追尾，岩带内近景；目标锁和坐标见日志**

![原生游戏实拍 · 跃迁结束：chase 追尾，岩带内近景；目标锁和坐标见日志](native-02-belt.png)

**标题巡礼：碎岩剪影、主星与巡礼 HUD；Esc 后回追尾**

![原生游戏实拍 · 标题巡礼：碎岩剪影、主星与巡礼 HUD；Esc 后回追尾](native-03-tour.png)
