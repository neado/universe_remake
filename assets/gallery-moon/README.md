# 展厅月球数据

来源为 [NASA Scientific Visualization Studio 的 CGI Moon Kit，作品 4720](https://science.nasa.gov/svs/cgi-moon-kit/)。可视化由 Ernie Wright（USRA）制作，科学顾问为 Noah Petro（NASA/GSFC）。月面色彩来自 LROC WAC / Arizona State University，地形来自 LRO / LOLA。两张地图均采用等距圆柱投影，中央经线为 0°，北向上。

| 本地文件 | 原始数据 | 运行时编码 |
| --- | --- | --- |
| `lroc-4096.webp` | [2025 年 LROC 4K 色彩图](https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/lroc_color_16bit_srgb_4k.tif) | 4096×2048，保留 sRGB 编码，将 16 位通道转换为 8 位 RGB 后无损压缩。极区含低分辨率单色补充数据。 |
| `lola-5760.webp` | [LOLA 16 像素/度高程](https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/ldem_16_uint.tif) | 5760×2880，原始无符号高程每单位 0.5 米。取 `q = round(raw / 16)`，以 `R = q >> 4`、`G = (q & 15) * 17`、`B = 0` 无损存储。量化间距 8 米。 |

着色器直接读取两个纹理的通道值。归一化高程纹理的解码公式为 `h_km = (4080 * r + 15 * g) * 0.008 - 10`，相对基准半径 1737.4 千米。双线性过滤前不可对高程做 sRGB 解码。矿物增强、光照和阴影仅供视觉展示，不能据此测量矿物含量或还原指定日期的月相。

展厅构建复制资源至 `dist/gallery/moon/`，仅打开月球时加载。原始 TIFF 校验值与转换日志保存在本地任务目录的 `color.log`、`data/source-metadata.json` 和 `packing.log`。转换过程对无损 WebP 解码后的数据逐字节比对。
