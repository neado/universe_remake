# Canis III：开发版原生复验
基线 `e8743bf3792831f774fcdc4dfb47d89fc4b5d8112b0cf9a893f680befa91547f`，构建标识 `2ab67a1fec154c20ef459abff2264d895211dc0a1bd18b6cbb46588588fc3190`。这是原生观测仪复验，不是飞行主景升级。相对高程是游戏中的虚构地形模型；天狼星双星背景参考 [NASA Hubble](https://science.nasa.gov/mission/hubble/)；没有声称真实观测过 Canis III。

- [汇总图](sheet.png) · [逐图 SHA 与双产物清单](native-proof.json) · [真实路线、区域和实测报告](replay.json)
- 明暗→高程只改变该模式：同机位截取坐标 `(650, 270, 1040, 600)` 的地貌区，128338/128700 像素变化。切回后 0 像素差异；G 仍打开跃迁菜单，关闭后重进仪器回到原机位/原模式。Esc 和退出按钮分别恢复近轨与焦点；Canis II 不串线。
- 10 张不同的全视口原图。控制用两张 PNG 仅用于证明复位，不计入 10 张。两份冻结产物见清单；真实静态宿主运行，不是独立组件。
- 已关闭完整游戏浏览器。待协调员按同一构建独立复跑；不改旧队列记录。未验证触屏或全量游戏回归。

## 协调员复跑
使用上方固定源码，在独立工作区执行 `node build-html.mjs`、`node tools/build-explore.mjs`；也可使用清单下已冻结的 HTML。测试环境准备 Playwright、Chromium 138 与 Noto CJK。设置 `ATLAS_BASE` 为上述源码提交、`CHROMIUM` 为独立浏览器、`OUTPUT` 为本目标独立目录后，用 `node tools/celestial-tests/sir3-iii/native-recheck.mjs` 复跑（服务默认读取 `dist/`）。配套封装脚本为 `tools/celestial-tests/sir3-iii/seal-native-recheck.py`（Pillow、NumPy，默认读 README 所在目录中的复跑文件）。最后运行仓库原版 `celestial-native-proof.mjs`。
这是历史复验专用证据分支，无新认领，未改原候选、旧验收记录或游戏代码。不把原槽生产 guard 冒报为本分支通过。
