# 城市出发控制：独立可玩样片

- 鼠标按住画面拖动、手机滑动画面，都能转身和抬低头，不会锁定鼠标。Q/R 或 PgUp/PgDn 也能转向。
- V 或「第一人称／第三人称」切换视角；「视角回正」重新朝向闸口，位置和行程不变。
- W/A/S/D、方向键和触摸方向键都跟随当前位置的画面方向；E 或操作按钮核验、确认。第三人称摄像机遇到墙、闸门或屋顶会缩近，必要时贴近到眼位；不穿墙，身体朝向不跳变。
- 真实闸门、步行碰撞、接驳台确认仍是原独立样片；未连接正式发射或城市线路。改动不进入主游戏入口。
- 窄屏时方向键独占一排。长按前进通过闸门，松手不会因操作文案换行而触发「重新出发」。
- 需要试验前厅与环轨选择的衔接时，另用[本机隔离构建](CITY_ORIGIN_CONNECTION.md)，下方的普通单页不包含该入口。

```sh
node --test tools/city-slice/journey.test.mjs tools/city-slice/controls.test.mjs
node tools/city-slice/build-standalone.mjs ~/city-departure.html
```
