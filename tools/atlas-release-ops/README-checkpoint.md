# 可信冻结、备份与只还原数据

每次提交前记录范围和验收证据。冻结后立即封存：候选 ZIP、可读差异/重建器和快速门禁证据。不要把临时路径、浏览器标签或 Git SHA 当制品备份。编辑源与编译版底包各有身份。私有文件收据/访问标识只留在私有交接，不进入源码仓或可提交 QA。

## 先固定合同，再生成并绑定 QA

由审核者在验证已知底包和候选后，提供独立确认的合同文本和合同 SHA-256。合同 schema=2，含 `baseSHA256`、`candidateSHA256`、`sourceSHA256`、`recipeSHA256`、`checkerSHA256`，及 `allowedChanges` 含唯一的 `explore/atlas-explore.html` 的 `beforeSHA256/afterSHA256`。本工具不允许重命名、增删或更改其他成员。不要从待检查的包里顺手生成或读取“期望”签名。

QA 文件须由单独审核过并固定哈希的可信脚本运行；不使用从压缩包自动得到的可执行文件。输出 schema=2、status=PASS、scope=`bounded automatic gameplay checks only`，`inputs` 包含上面协议的 `contractSHA256`、`baseSHA256`、`candidateSHA256`、`sourceSHA256`、`checkerSHA256`、`candidateMembersSHA256`。最后一项对排序后的路径→内容哈希 JSON（ASCII、无空白分隔）计算 SHA-256。checks 为 checkpoint.py 中 CHECKS 的五项真实布尔结果；旧的孤立 PASS，或任何与本合同不一致的 QA 都不能冻结。

```sh
python3 tools/atlas-release-ops/checkpoint.py freeze --contract APPROVED_CONTRACT.json \
  --expect-contract-sha INDEPENDENT_CONTRACT_SHA --base BASE.zip \
  --candidate CANDIDATE.zip --source SOURCE_CHECKPOINT.tar.gz \
  --evidence BOUND_QA.json --out SEALED_MANIFEST.json
python3 tools/atlas-release-ops/checkpoint.py restore --manifest SEALED_MANIFEST.json \
  --expect-manifest-sha INDEPENDENT_MANIFEST_SHA --restored FRESH_DOWNLOAD_DIR \
  --base BASE.zip --evidence BOUND_QA.json --work NEW_RESTORED_DATA \
  --out RESTORE_PROOF.json
python3 tools/atlas-release-ops/tests/checkpoint-negative.py
```

备份收据另存，恢复时用独立保管的 manifest SHA；不从包内文件名或收据推断应执行的代码。工具仅复制候选、受限源压缩包并解开固定六个普通源码/说明/证据文件，不运行脚本、不继承 TAR 执行权限。重复名（含归一化不区分大小写）、越界文件名、额外条目、任意链接/非普通文件先失败再写。若需要复建，只从独立审核和固定哈希的干净 checkout 执行分离的动作，比较全部成员内容；ZIP 外层重新压缩可以有不同 SHA。恢复不启动浏览器和网络。

本轮实际以独立合同重跑了可信仓外检查器并绑定证据；只还原数据的实测及错候选、隐形同名改动、重复 TAR、旧 QA 冒用等负例都在 `evidence/`。此前 47 成品成员一致的重建证据保留作历史，不声称现在的 restore 会执行它。没有实际手机、全航程或帧率的合格结论。
