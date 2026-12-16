# Boreas · Chromium 独立组件实测与原始截图

使用 Chromium `158.0.8127.0` 对候选源码和独立组件 fixture 实际交互并截取。测试未加载原生游戏，没有使用天文照片。每张截图包含入口隔离说明；第 08 张为 390px 模拟窄屏，不是真机。此组浏览器截图和上级目录的离屏 Canvas PNG 分开保存。

- 组件源码固定自 `b849af5763499609dbef33339d9525033fa9469ec2530c214de51e5ca96dbe6e`，SHA-256：`f05190ef5eb51227479bb10ab4bdfcf56dd249a4150804602d91bfc92bc6cb1c`。
- 浏览器以隔离 headless profile 运行；输入为本组件与 fixture，外部网络请求均被阻断。
- 实际页面异常：**0**。进入、观测、复位、Escape/按钮退出及焦点归还均已观察；原生入口未测。

## 已通过的检查

- Mount, initial channel, readable slider value, and rendered nonempty Canvas 2D pixels
- Phase endpoints and cosine fractions, terrain marker toggle, ArrowRight/ArrowLeft phase control
- Survey channel, separate shadow vs phase telemetry, progressing penumbra
- Reset, keyboard exit, focus restoration, repeated mount and button exit
- 390px emulated narrow viewport without horizontal overflow

## 八张浏览器原始 PNG

| 原图 | 区分特征 | Original PNG SHA-256 |
|---|---|---|
| [01-natural-64.png](./01-natural-64.png) | Desktop, natural channel and initial 64° geometry | `98a4699bb6682c6a948befef69cfe3543ae70f2c7f2598d8bf97b6135fd2dfd7` |
| [02-natural-full.png](./02-natural-full.png) | Desktop, full-phase orthographic ice face | `ebfffad045c840deb15b14e844238657f417fd3f875982d13aa691158a35e794` |
| [03-quarter-labels.png](./03-quarter-labels.png) | Desktop, half disk illuminated with named terrain markers | `913b9c8cbd62308ee963475a4c954f23d7eadcee1371e9a7fbb1fc65427a0e81` |
| [04-natural-crescent.png](./04-natural-crescent.png) | Desktop, 150° thin crescent after keyboard phase adjustment | `72fc6428d6dd203ff03fd411473f5803bb90ebf1a7eda59eaf3f5026fe40ff1e` |
| [05-survey-labels.png](./05-survey-labels.png) | Desktop, mapped relief in synthetic survey false color | `20f9f2762232ca6145a534065b70b4c132f076ea81cc1f54e32e5033c335e5af` |
| [06-occultation-core.png](./06-occultation-core.png) | Desktop, modelled deep shadow while geometric phase remains near 50% | `9b4ea93974df4f132b6f63e183be9ccf8a67920e9965b62017201a1e6a516806` |
| [07-occultation-egress.png](./07-occultation-egress.png) | Desktop, penumbra egress with intermediate attenuation | `4b0e63302d0fc5e75b564cff54773065668f19d440aeba41666a207ffc858704` |
| [08-narrow-survey.png](./08-narrow-survey.png) | 390px emulated desktop browser, no horizontal overflow; not a physical phone | `905c834623b12b92a59b972c22b775e7b5f0e0103fd06e702143be335296db26` |

另见 [机器可读截图清单](./capture.json)。

![Boreas 可见光组件首帧](./01-natural-64.png)

![Boreas 390px 模拟窄屏测绘](./08-narrow-survey.png)
