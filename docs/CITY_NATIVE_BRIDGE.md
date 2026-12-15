# 开发试片 · 发射接驳前厅到原生环轨选择

本轮只接通可验的一道边界：在已有[独立街段](./art-direction/CITY_DEPARTURE_SLICE.md)实际核验、走过实体门并在前厅台确认后，才允许主动打开原生帝国生态母港的「环轨观光」选择。使用现有探索端页面、真实环轨 UI 和原生铁路。不是实际乘交通从城市抵达另一处游戏坐标、不是自动上车，也没有登舰、升空或正式城市入口。

## 运行

只用于本机开发。先构建项目原有独立探索，再生成隔离副本：
```sh
node tools/build-explore.mjs
node tools/city-native/build.mjs
node --test tools/city-slice/journey.test.mjs tools/city-native/boundary.test.mjs
python3 -m http.server 4187 --bind 127.0.0.1 --directory dist/city-native
```
本机访问 `http://127.0.0.1:4187/`。WASD／方向键移动、E 核验和确认。抵达前厅后点击「打开原生环轨选择」，再用原生按钮决定是否上车。「返回前厅」销毁临时 iframe，保持回去前的位置与前厅状态；加载失败也可退出。以上目录不会被正常入口或现有发布脚本引用。

## 保护和刻意留白

生成的临时原生副本固定使用现有 `system=imperial-core` 的等效选项；没有改生产探索脚本、母舰、巨环、新港、H02、生命环境或车体。模组只接受本机路径并校验同包副本 SHA-256，打开时不携带凭据。iframe 是 `srcdoc`、仅 `allow-scripts`，没有同源、顶层跳转、弹窗或表单权限。原生副本的 CSP 不允许 HTTP(S) 脚本、连接、字体或图片，仅可用脚本包里的内联／data／blob 内容；去掉预取，不引用账户或存档 API。父页不接收任何跨文档消息，不交接玩家 ID、坐标、原存档、令牌或凭据。临时会话完成后不写回。此边界未新增正式登舰/发射流程。
