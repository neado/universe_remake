# Keel Ice / 龙骨冰，水冰波段测绘

只为 `atlas-orbit:care-i` 启用。天体是船底座系统虚构冰巨星 Carina e 的虚构冰卫星，目录名 Keel Ice；不是 Carina e 自身、不是木卫二，也没有 Explore 别名。共享对话框保持原样；主程序只增加本模块的导入与同步调用。

## 玩法与物理边界

- 固定同一虚构半球，切换 1.30 µm 近连续谱、1.50 µm 与 2.00 µm 强吸收对比，再看 2.00 µm 带深。全部使用固定 0–100% 色标（假色），不是肉眼可见颜色，也不是照相亮度。
- 选 A 霜原、B 冰脊、C 暗纹，看同一点的反射与带深。可用按钮或点击图上标记。先增大冰粒的等效光程，再加暗色杂质覆盖：后者可压低亮度，但会稀释归一化吸收。真实任务需要多波段、实验校准和表面散射模型，不能只看单幅亮暗。
- 假想模型：水冰端元用指数衰减作简化；与较暗且只有轻微谱坡的端元仅按可见面积做混合。带深 = 1 − 本波段反射 / 示意连续谱。调整为相对、无量纲，不是实际粒径或确定的成分比例，不解算温度，也不复现混合物多次散射。采样点和半球全部程序生成，无着陆地形声称。
- `真实观测` 独立面板展示真实木卫二的 NASA/JPL **PIA00834**：左是旅行者号可见光，右是 Galileo/NIMS 1.5 µm 波段成像，不是去连续谱带深图。不是模型输入，不把右图的暗亮当成特定颗粒的证据。

## 资料与授权

- Clark (1981), [Water frost and ice](https://ntrs.nasa.gov/citations/19810048188)；[论文 DOI](https://doi.org/10.1029/JB086iB04p03087)。实验支持 1.50、1.65、2.00 µm 吸收及粒径影响，只取常见宽水冰吸收示意，不做温标。
- Dalton et al. (2012), [Europa's icy bright plains and dark linea](https://doi.org/10.1029/2011JE003909)：Galileo/NIMS 与实验端元探讨亮平原、暗纹的组成和粒度，不转移其成分判定到虚构卫星。
- [NASA/JPL PIA00834](https://www.jpl.nasa.gov/images/pia00834-nims-g1-observation-of-europa/) 与 [JPL 图像使用条款](https://www.jpl.nasa.gov/jpl-image-use-policy/)。只内联 JPL 下载的原始 JPEG（双图版，未裁切、未重新上色），保留指定原始来源 NASA/JPL；不带 NASA/JPL 标志，也不暗示背书。原始 JPEG SHA-256: `b68362878e3c54b576d4993a1af63f6b5e5f4124df127daa7da2d0590cb8ae0b`。

## 复核

```sh
node tools/celestial-tests/care-i/check.mjs
npm run build:main && npm run build:html
# Freeze exact Atlas HTML with unchanged Explore and snapshot the three modules + shared shell.
python tools/celestial-tests/care-i/capture.py --freeze PATH --chromium PATH --output PATH
python tools/celestial-tests/care-i/accept.py PATH/capture-report.json PATH/acceptance-input.json
node tools/celestial-acceptance.mjs --evidence=PATH/acceptance-input.json --out=PATH/acceptance-result.json
```
