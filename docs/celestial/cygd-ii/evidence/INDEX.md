# Cygnus M2 · Chromium 独立组件证据

八张均为真实 Chromium `158.0.8127.0` 的原始 PNG。截图里的场景和光度是虚构合成模型，不是天文实拍、非完整游戏原生入口、非手机真机。测试仅加载同一候选组件和独立夹具。桌面和窄屏都带范围标识。

- 固定开发基准：`c85a0a4baf34b9b0e36271736892ced74bd9c977984367381f63c1c4a881ee1f`
- V2 领单记录（槽 2）：`ba1bb97a502ca3be9a9b8248207899435bc2f49c9b2e4f514f5b70e7eff5d97b`
- 组件源文件 SHA-256：`b97d775e556a7db8f159625b81867a9b3a34f7c2d4b4b2c627e55906e456f4ac`
- 实测：Node 4/4、Chromium 五组交互全部通过、0 页面异常；原生接线及验收待办。

| 原始图 | 独立状态（合成透过率） | SHA-256 |
|---|---|---|
| [01-dense-ring.png](./01-dense-ring.png) | 初始密环透过率（17.6%） | `46329a166ae2fc2c47a9042bb66da067335a7d295bbedc82db8757d264c809ce` |
| [02-outside-calibration.png](./02-outside-calibration.png) | 环外 100% 校准（100.0%） | `8bbb6be85e6f6960d624c3e9fee89150de8859f83b153f9092b802f1e39b0d86` |
| [03-low-angle-veil.png](./03-low-angle-veil.png) | 低仰角外环薄幕（27.1%） | `35a315b29752d4e78e40544fa940b92ab990da7a4c993cfec96fd7c12abfaafd` |
| [04-gap-recovery.png](./04-gap-recovery.png) | 高仰角环隙恢复（98.8%） | `698e83c885e8faa24093cdd9633deb59687a3eed9743873e5c65dde67ca7d4cc` |
| [05-opaque-disk-geometry.png](./05-opaque-disk-geometry.png) | 母星盘遮挡和几何扫描（0.0%） | `1399a3f3daffacc1f4f5cda7b4a37dc0f9bc6dc1eea746666d7bbb9c767f24ed` |
| [06-optical-depth.png](./06-optical-depth.png) | 密环模型法向光深（32.6%） | `8acd156e45b99d2eeb435ef24efaf34b4a0dabe0c26fa38dc488d566c11bc4ba` |
| [07-egress.png](./07-egress.png) | 离开母星盘后恢复（28.4%） | `ff9b21051491c405bd30eb9d4a0d6c608a22c7482df2766a6539374c47045717` |
| [08-narrow-survey.png](./08-narrow-survey.png) | 390px 模拟窄屏，非真机（98.1%） | `2d649a461dd53b3a8bd3374c2a7e11c32d6a75dba57af704e1fd0ed4121da755` |

[机器可读清单与性能原始结果](./capture.json)

![原始桌面密环组件画面](./01-dense-ring.png)

![原始 390px 窄屏组件实测画面](./08-narrow-survey.png)
