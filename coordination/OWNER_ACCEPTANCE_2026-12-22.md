# 2026-12-22｜剩余18项所有者直接签收及延期复核

## 所有者决定

项目所有者于 2026-12-22 14:42（UTC+8）要求剩余18项全部直接签收，不再等待逐项技术复验。本记录为**所有者行政签收/放行**，不是实机独立技术验收证明；不得用它伪造原始图片、实测值、GPU 性能或正式门禁通过，也不将尚无源码合入的天体称为已合入。

签收以开发线源码提交 `0a73ecb23895746445f6df7161bf97d11575814752c675d1d8e5bcb931ee1c77` 为基线，仍保留原领单账本、原工作分支、历史证据与验收规范。该提交的六项综合源码 59/59 CPU 测试及 Atlas、Explore 双构建通过，但综合构建原生截图为 0。其余技术缺项详见 [OWNER_DEFERRED_REVIEW_2026-12-22.md](OWNER_DEFERRED_REVIEW_2026-12-22.md)。以后使用 6.3 复查时，以届时最新开发提交冻结并复测，不需要把旧观察冒充新验收。

## 直接签收状态

| 目标 | 所有者签收 | 源码／队列状态 |
|---|---|---|
| `bin-comet` | 已签收（owner_direct_signoff，技术未认证） | 已合入源码；integrated（所有者放行） |
| `ori-gas` | 已签收（owner_direct_signoff，技术未认证） | 已合入源码；integrated（所有者放行） |
| `arr-desert` | 已签收（owner_direct_signoff，技术未认证） | 已合入源码；integrated（所有者放行） |
| `arr-moon` | 已签收（owner_direct_signoff，技术未认证） | 已合入源码；integrated（所有者放行） |
| `arr-toxic` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |
| `arr-ice` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |
| `vela-toxic` | 已签收（owner_direct_signoff，技术未认证） | 已合入源码；integrated（所有者放行） |
| `vela-moon` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |
| `vela-ice` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |
| `bet-hotjup` | 已签收（owner_direct_signoff，技术未认证） | 已合入源码；integrated（所有者放行） |
| `bet-belt` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |
| `bet-icegiant` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |
| `bet-comet` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |
| `tr1-comet` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |
| `kep-lava` | 已签收（owner_direct_signoff，技术未认证） | 已合入源码；integrated（所有者放行） |
| `kep-desert` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |
| `kep-belt` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |
| `kep-gas` | 已签收（owner_direct_signoff，技术未认证） | 未确认正式候选源码合入；blocked（延期，不再自动领单） |

## 计数口径

- 216 个固定自然天体：193 项历史 local_verified，原5项 integrated 保持原记录。
- 7 项新所有者放行的 integrated（本次六项源码及此前已合入的 arr-desert），不等于新增7项原生技术通过。
- 11 项所有者签收并延期复查（blocked），未确认正式候选已合入，仍需未来核实/接线，未伪标 integrated。
- 0 项 open。所有18项均获本次所有者行政签收，暂停自动续接；原领单记录继续保留。若以后恢复工作，由协调员明确恢复对应条目的状态，再按同一真实构建复核。
- 旧5项技术验收记录不增加、不重写。正式验收规则、主分支及领单账本不修改。

