# Re: LibreMath 对接方改进方案（第二轮）—— 落地回复

> 致 paper_question 题库插件团队（worksheets.cn）：
> 感谢第二轮深度使用后的反馈，实测数据（考点覆盖率 73.9%、二上 0/9 全灭等）非常有价值。本轮 7 项建议已按「立即落地 / 部分接受 / 不接受」分类处理，以下为明细。

---

## 已立即落地（6 项，全部在导出层 + 数据层，零页面模板改动）

### 一、新旧教材映射 → 先发布教材章节总账
- 新增 `dist/textbook-map.json`（同时内嵌于 libremath.json 顶层 `textbook_map`）
- 结构：23 册 → 每章含 `no / title / slug / concepts / curriculum`
- **如实说明**：当前为 **2024 新教材总账**，旧版（2012 审定）章节名尚未录入。你们提到的「新旧章节映射表」需等 textbook-map 补充旧版字段后才能生成，届时会以 `former_chapters` 形式发布并另行通知。**不接受维护双版 textbook 内容**——与本站「按新教材组织」的定位和 evidence 审定依据冲突，双版并行会使维护量翻倍且审定依据混乱。

### 二、题型词进词典 → 18 个 pattern 已注册
- concepts.yaml 新增 18 个 `type: pattern` 词条，全部进 concept_index：
  和差问题、和倍问题、差倍问题、归一问题、归总问题、鸡兔同笼、年龄问题、植树问题、盈亏问题、工程问题、行程问题、相遇问题、追及问题、流水行船、列车过桥、浓度问题、利润问题、容斥问题
- 当前 `slug: null`（`planned: true`），题型页尚未创建，但打标词典立即可用
- **暂缓**：新增完整 `pattern` 内容集合（schema + 页面模板 + 内容批次）影响面大，需走专门批次；先低成本进词典是务实路径，预计可把考点覆盖率从 73.9% 向 90%+ 推进

### 三、llms-full 版本对齐标记 ✅
- 头部新增：`<!-- GENERATED: 2026-10-11 FORMAT: 2 -->`
- `GENERATED` 与 libremath.json 的 `generatedAt` 对齐，`FORMAT: 2` 表示含 `<!-- SLUG -->` 分块标记的格式
- 下游可机器校验「语料与条目库同版」、识别 CDN 缓存旧版并重拉
- ETag / Last-Modified 属托管 CDN 层，非数据侧可控，需另行评估

### 四、slug 稳定性 + redirects/tombstones ✅
- libremath.json 顶层新增 `redirects`（{ old-slug: new-slug }）和 `tombstones: []`
- `redirects` 从现有 `src/data/redirects.json` 派生，当前为空（本站暂无 slug 变更记录）
- **承诺**：slug 一经发布不再变更，条目只废弃不删除；确需调整时走 redirects 登记
- `tombstones` 需建立「删除时登记」的维护机制后才有数据，当前为空数组

### 五、concept_index 独立分文件 ✅
- 新增 `dist/concept_index.json`（63KB，含 site/generatedAt/counts/concept_index）
- 词典类场景下载量从 2.2MB 降至 63KB（降约 97%），可支撑更高频的词典同步

### 七、前瞻词条语义明确化 ✅
- concept_index 每项新增 `planned: true/false` 显式标记（`slug` 为 null 时 `planned: true`）
- 下游过滤逻辑从「猜 null 语义」变为「读显式标记」，不再误报数据缺陷
- 全站 874 个概念中 202 个为 planned（含本轮新增的 18 个题型词）

---

## 不接受 / 有条件接受

| 建议 | 立场 | 理由 |
|------|------|------|
| 一·维护旧版 textbook 内容（revision:"2012" 并存） | **不接受** | 与新教材定位 + evidence 审定依据冲突，维护量翻倍 |
| 二·新增完整 pattern 内容集合 | **暂缓** | 影响面大（schema/索引页/layout/校验），需专门批次；先词典化已覆盖打标需求 |
| 六·内联 SVG 进 JSON | **不接受** | 体积暴增 + XSS 清洗负担；**接受**长期方向：改用 figures 引用（已有 public/geo/models/*.svg）+ 公开 SVG 白名单规范，你们的清洗经验可吸收进规范文档 |

---

## 附：本轮产物清单

| 文件 | 说明 |
|------|------|
| `libremath.json` | 全量（新增 textbook_map / redirects / tombstones 顶层字段） |
| `concept_index.json` | 规范概念词典独立分文件 |
| `textbook-map.json` | 教材章节总账（2024 新教材 23 册） |
| `llms-full.txt` | 头部加 GENERATED/FORMAT 标记 |

期待下一轮实战反馈，尤其是题型词进词典后的覆盖率提升数据。
