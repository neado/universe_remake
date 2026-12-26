# 水晶庭院试玩与验收

从主站进入地球地表，或用本地地址末尾的 #courtyard 直接落在草坪。正常进近仍使用 #fly=entry。左上角切换场景，右上角相机切视角，手柄打开完整操作，省略号进入声音和设置。点目标标题查看说明和支线，U 可隐藏或恢复界面。

### 运动与视角

- K 引导到西侧训练道。向前接近矮台和高台时分别按空格撑越和攀上。贴近侧墙腾空时按住 W 沿墙跑，再按空格蹬离。Ctrl 低速蹲行，Shift 疾跑，R 闪移，Z 滑铲。空中可二段跳或长按空格推进。
- G 在地面收放双板，W 蹬地，A/D 刻滑，S 制动。空格腾板，按住 Z 抓板。空中 G 开合滑翔翼。下落时落点圈按当前速度和重力估算，变青后按 Z 缓冲翻滚。转向和碰撞会改变落点。T 原有浮台计时单独计分。
- V 切第一和第三人称，B 切跟拍，O 换肩，滚轮或双指调距，N 复位。降低动态效果可抑制视角滚转、视野脉冲和跑动起伏。声音由玩家开启。移动端用左摇杆，向外推至边缘疾跑，右侧按键可同时操作。
- 运动仅在地球庭院室外启用。训练道上的矮台、高台与长墙有对应动作。双板在原有草坡上运行。滑翔耗能。动作在现有角色骨骼上叠加，第一人称保留举书与手部反应。

### 探索与飞行

1. E 交互、Q 扫描，完成调查。移动或起跳会打断查验。F 打开风车手记，1 到水渠，2 到检修台。移动可取消引导。
2. 查验后可复现灯序，或连跳三台校准风向标。Q 召回到已到达的平台。先修任一路即恢复灌溉，另一条可补做。路线以远征发现记录保存，手记可选航线。
3. X 返舰，抵达舱口后 X 登舰，M 接管。空格升高，Z 下降，W 推进，S 制动，A/D 转向，Q/E 横移，P 悬停，V 切三种机位。K 换航线或返航。穿越航点须满足距离和目标高度。回到停机坪停稳后按 X 离座。

### 实现和排查

- aurora-motion.js、traveller-sports.js 共用分步运动和单向落台检测。训练道实体、脚下支撑、人物姿态与镜头使用同一套坐标。traveller-gear.js 绘制双板和翼面，traveller-pose.js 在骨架混合后叠加动作，traveller-view.js 负责近景手部。
- windmill-task.js 管理地点、读条复核、校准和归档。windmill-play.js 连接调查和地面引导。courtyard-farm.js 在修复后让叶轮回转启动、水渠渐满。earth-wind-route.js 管理本次驾驶的航点与返航。远处的固定角度容差可能超出目标半径，garden-helm.js 根据横向偏差收紧直行提示。
- 远景裁剪曾切断仪表板。earth-cockpit.js 用独立近景深度绘制双弧与舷窗。驾驶包装节点曾使用全局场景选择器 data-view，截走悬停等按钮点击，现改用 data-camera。field-hud.js、field-hud.css 和 field-touch.css 只在地表收起低频操作，摇杆与硬件键盘分别跟踪输入，取消、失焦、暂停和换场时释放。
- 操作布局参考 [Apple 游戏控件](https://developer.apple.com/design/human-interface-guidelines/game-controls)、[战神 HUD](https://www.playstation.com/en-si/games/god-of-war-ragnarok/accessibility/) 和 [地平线动态界面](https://www.gamepressure.com/horizon-forbidden-west/hud/z6f628)。动作参考 [滑雪落地](https://www.ubisoft.com/en-ca/help/riders-republic/gameplay/article/landing-modes-in-riders-republic/000098980)、[全向移动](https://www.callofduty.com/guides/blackops6/training/call-of-duty-guides-black-ops-6-multiplayer-training-movement)、[探索和体力](https://zelda.nintendo.com/breath-of-the-wild/assets/pdfs/ExplorersGuide.pdf#page=19) 与 [跑酷衔接](https://www.ea.com/amp/news/movement-in-mirrors-edge-catalyst-the-basics)。

### 验收范围

本地证据目录为 D:/SolarAtlasLogs/drift-traveller-01a2b1e6/。live1/identity.json 记录端口和进程，live1/verify.log 记录真实页面、GPU、地表移动和训练道实测。各阶段 checks.json 记录退出码、用时和文件标识，浏览器子目录保存 result.json 和原图。触屏为 Edge 触摸模拟，音效验证了声音开启和静音时的音源触发次数，未做扬声器听感评审。

- live1 通过 build、offline。
- checks-04 通过 traveller-sports、aurora-motion、aurora-follow、aurora-control、aurora-trial、traveller-pose、ground-camera、courtyard-play、courtyard-guide、farm-task、wind-route、cockpit、earth-free-flight、earth-flight-motion。
- live-verify 通过 edge:touchhud（16 张）。

早期阶段 wind-01-high、helm-03b、field-04b 分别覆盖高台修复和召回、低空航线、运动与低动态模式。hud-01-d、hud-01-m 覆盖新版桌面菜单、横竖屏触控和离座。各阶段按自己的构建留证。仅本地改动，未提交、发布或替换共享 dist。
