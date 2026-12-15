# 安全冻结、备份、复原

每次提交前保留此次验收的 scope。冻结后立即封存：候选 ZIP + 可读差异/重建器 + 快速门禁证据。不要把临时路径、预览标签、构建日志或 Git SHA 当成制品备份。原始可编辑源与较晚编译版底包的身份分别记录。私有 Library 保存收据、版本、SHA-256 和字节数，私有文件权限不变；流程不上传新副本或发布。

```sh
python3 tools/atlas-release-ops/checkpoint.py freeze --base BASE.zip --candidate CANDIDATE.zip \
  --source SOURCE_CHECKPOINT.tar.gz --evidence recovered-test.json --out sealed.json
python3 tools/atlas-release-ops/checkpoint.py restore --manifest sealed.json \
  --restored FRESH_DIRECTORY --base BASE.zip --work FRESH_REBUILD \
  --three THREE_MODULE.js --out recovered.json
```

当前适配 B07 检查点格式：源码包里的 `rebuild-src/rebuild.py` 重建、`rebuild-src/check.mjs` 实跑；`recovered-test.json` 为此前保存的门禁。复原必须从空白工作目录读取确认的版本，先校验原 ZIP 完整字节，再逐成员比较复建。ZIP 的压缩包装时间可不同，不能假称外层 SHA 不变。证据没有手机、真实全航程或实际帧率的通过结论。

本轮从私有备份真正下载两个旧制品，完整 SHA 一致；复建逐字节比对 47 个归档成员；新快速门禁通过。参照 `evidence/checkpoint-recovery.json`。数字只覆盖当前同机检查，不保证以后服务启动时间。
