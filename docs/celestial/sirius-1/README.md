# Sirius I：虚构碳晶岩星的钠双线示意

主图谱「银河」按 G，选择「天狼星」系外跃迁；到系统视图后再按 G 选「Sirius I · 虚构碳晶岩星」，近轨按钮为「Sirius I · 钠双线」。只在 `sirius / sirius-1` 正式近轨显示，不出现在 Sirius A、Sirius B 或其他虚构行星。

- 分别选择 **D₂、D₁、邻近连续谱**三个采样窗，比较同一模型的窄带平均值。
- 把仪器线宽从 **0.12 nm** 加宽至 **0.88 nm**：同样的两个输入峰会混叠，不表示原子谱线消失。滑杆可找出本模型开始难以分辨两峰的过渡。
- 关掉假想钠线看无峰连续谱对照。灯色、线高、线宽和连续背景均为程序设定，不是绝对光度、检出灵敏度或天狼星的真实光谱。

## 数据与边界

- [NIST 原子光谱表](https://physics.nist.gov/PhysRefData/Handbook/Tables/sodiumtable2_a.htm)：Na I 双线的空气波长 **588.9950 nm** 和 **589.5924 nm**。模型只使用线心，不采用表中相对强度进行天体推断。
- [NASA MESSENGER 水星钠尾](https://science.nasa.gov/photojournal/mercurys-sodium-tail/)是实际可见光域钠发射的例子，不是天狼星的证据，也不能把水星外逸层当作该虚构岩星的大气模型。
- [NASA/Hubble：Sirius B](https://science.nasa.gov/missions/hubble/measuring-a-white-dwarf-star/)是观测到的白矮伴星。Sirius I 的星球、碳晶地貌和钠蒸气完全虚构。本观测台只呈现光谱辨认的类比，不测定成分、速度或行星是否存在。

两峰用面积固定的 Gaussian 示例；仪器和内禀宽度在 FWHM 意义下平方求和，再按标准差写入曲线，且不拟合任何观测。窗宽固定 0.16 nm，用梯形积分估计平均。结果为相对任意单位。关闭或离开时复位，不更改星球、路线、镜头或游戏时钟。
