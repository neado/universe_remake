# 比邻星 d 的径向速度观测

只为主图谱 alpha-centauri/proxima-d 近轨加一个独立交互台。原地貌、光照、数值、行星分布、登陆与图谱导航保留。开关切换有/无信号的简化模型，滑尺和四个相位键依次比较接近、远离与过零。色带只是半振幅拟合不确定度，非单点误差或原始观测。模型取 v=K sin(2πphase)，例示的 700 nm 刻线取非相对论位移 Δλ≈λv/c，不暗示元素身份或仪器单刻线已直接测到这段摆动。出版参数、最小质量与推演的外观、环境分开。

来源：[NASA 系外行星档案](https://exoplanetarchive.ipac.caltech.edu/overview/Proxima%20Centauri%20d)当前把该行星列为确认；[Faria 等 2022](https://www.aanda.org/articles/aa/full_html/2022/02/aa42337-21/aa42337-21.html)原始论文报告 5.12±0.04 日与 0.39±0.07 m/s；后续[Suárez Mascareño 等 2025](https://www.aanda.org/articles/aa/pdf/2025/08/aa53728-25.pdf)的分析支持该信号。此处复用明确标记的 Faria 参数，不把后续论文的观测与其混为同一组。游戏地貌不是观测，不以 m·sin i 当作真实质量或由已知周期推出表面外观。

单元测试：node tools/celestial-tests/proxima-d/check.mjs
