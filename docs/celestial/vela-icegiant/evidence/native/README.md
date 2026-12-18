# 暗涡伴云 · 原生游戏证据

[新版原图总览](contact-sheet.jpg) · [旧/新同角度](matched-sheet.jpg) · [连续巡飞 WebM](survey.webm?raw=true)

|机位|高凝结|低凝结|HUD 外平均亮度（高→低）|最大通道差 >12 的像素|
|---:|---|---|---:|---:|
|8%|[整图](01-high.png)|[整图](01-low.png)|115.49 → 109.27|21509 / 86000|
|32%|[整图](02-high.png)|[整图](02-low.png)|115.48 → 103.16|59933 / 154375|
|59%|[整图](03-high.png)|[整图](03-low.png)|110.96 → 94.06|111166 / 223300|
|86%|[整图](04-high.png)|[整图](04-low.png)|118.08 → 101.75|119495 / 205200|

同一冻结 Explore，8 张 1600×900 原生 PNG；非抓图贴片。对照使用同一相机、质量、冻结时刻，旧图还原原装行星、云壳与环，不加入新版几何；摄影路径和控制 UI 对齐，不是对早期镜头的评分。四次恢复的测区阈值残差为零。图注、各 SHA、两份 HTML 的可复现哈希见 [native-proof.json](native-proof.json)，相机、输入和 HUD 外矩形见 [trial.json](trial.json)；[摄影匹配](matched.json)。

G 前有 8 道三维云脊；关闭 G 后继续显示高态。Esc 回焦，W 接管后位移 1.45 U；邻体 vela-toxic 无串扰，浏览器脚本/渲染错误 0。连续运行原生采样 56 帧/18.16s，船体位移 78.69 U，在 896×504 原生视口直接录制，未补帧或剪接；[时码记录](flight.json)。软件 SwiftShader 渲染，不推断真机帧率。

候选源码 b8081d42a09f3424fea02bb970bc9c527f103c7e109a312db0a9e8bec0b8972d；原版 proof 验证时将两份冷建产物分别放回本目录 products/ 对应路径（不提交 HTML），再运行 `node tools/celestial-native-proof.mjs docs/celestial/vela-icegiant/evidence/native/native-proof.json`。私库 Git CLI 未认证，guard 遇到非 Git 工作树，**未通过**；连接器核对不是替代。此分支未自行合并或发布。
录影使用源码中同一 replay 控制流程：将录影用页面与 CDP 采集尺寸都设为 896×504，从 26% 定格，点击继续巡飞至大于 67% 后停止；按浏览器合成器返回的墙钟时间戳将 JPEG 帧 VFR 编为 VP9，25 Hz 封装时间基，未模拟中间帧。8 张验收原图仍为 1600×900 直接 PNG，两者不混计。
