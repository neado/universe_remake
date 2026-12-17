# 冰幕观测 · 截图索引

**九张均为隔离游戏组件直接渲染，不是原生游戏实拍或真实天文图像。** Chromium 158.0.8127.0、SwiftShader、1600 × 900、DPR 1、Playwright 直接截取 JPEG 质量 94。未裁切、修图、合成或重编码。净景由组件 H 键切换。03 和 04 是固定几何、粒子和时间、只改变光源的对照实验。

| 原图 | 机位与观察线索 |
|---|---|
| [01 冰幕初升](01-curtain.jpg) | 01　看逆光下的蓝色冰幕、暖色母星与月缘。 |
| [02 整月净景](02-transit.jpg) | 02　左上月缘的微弱羽流；前景冰月遮住母星的环带。 |
| [03 逆光对照](03-backlight.jpg) | 03　相位角 158°，源线褶皱对应密度峰。 |
| [04 侧光对照](04-quadrature.jpg) | 03　相位角 90°，亮度变化而源线投影保持不变。 |
| [05 俯视裂隙](05-vents.jpg) | 04　关闭冰幕，显露交叉双脊与撞击坑。 |
| [06 月缘遮挡](06-hidden.jpg) | 05　净景，低处冰粒被月面遮住。 |
| [07 追光剖面](07-oblique.jpg) | 06　斜视近侧喷发与远侧冰幕的错位。 |
| [08 远侧冰原](08-farside.jpg) | 07　净景，转向有日照的另一面。 |
| [09 横越源区](09-low-pass.jpg) | 08　近距观察喷流、裂隙和坑缘。 |

## 构建与复验

- 本组件为直接加载的 ES 模块，不走整游戏打包。冻结六个运行模块及预览 HTML。构建 SHA-256 = `b4882b7f163cbd0f10971844cbf512e4e9f899dc5c81bf6f86601b63a3e28279`，即 [build-files.sha256](build-files.sha256) 的完整 UTF-8、LF 字节摘要。测试在内存中固定同一份输入并在退出后复核磁盘字节。
- [逐张 SHA-256](images.sha256) · [机器可读索引与构建](index.json) · [科学依据与原生验证边界](../README.md)。
- Node 单测 6/6；隔离浏览器测试通过：首次进入、八机位、H 净景、相位与源线对照、切换羽流、拖动、滚轮、键盘修改、复位、依据面板、播放与暂停、Esc 退出并还原焦点、390 × 844 重入及仪表宽度、按钮退出。页面和请求错误 0。窄屏测试不是手机真机。尚未完成新组件原生接线、guard 和整游戏验收。

从仓库根目录运行：

```sh
E=docs/celestial/kep-gas-moon/evidence
sha256sum -c "$E/build-files.sha256"
sha256sum "$E/build-files.sha256"
(cd "$E" && sha256sum -c images.sha256)
node --test tools/celestial-tests/kep-gas-moon/model.test.mjs
# 依赖装在仓库外；Linux 复测用 Playwright Core 1.66.0、Sparticuz Chromium 158.0.1。
D=$(mktemp -d)
npm install --prefix "$D" --no-audit --no-fund playwright-core@1.66.0 @sparticuz/chromium@158.0.1
KEP_DEPS="$D" node tools/celestial-tests/kep-gas-moon/verify.mjs "$D/results"
```

以上验证脚本只向本地临时端口提供冻结构建的七份文件。可设置 `KEP_CHROMIUM` 为兼容的本机浏览器路径。需中文字体；软件光栅性能、字体和编解码环境可影响复测画面，原图摘要用于校验归档字节。
