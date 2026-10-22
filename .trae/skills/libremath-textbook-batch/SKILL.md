---
name: libremath-textbook-batch
description: libremath 教材批次同步自动化——核实新版教材节目录、重写 textbook-map 总账、批量迁移 evidence 章号、补登挂靠概念、写 textbook 学习指南页并跑白名单排雷与六条门禁。用户要求继续进入 B 批次、按册章同步教材或迁移到新版章号时使用。不适用于知识点散页批量新建（用 libremath-content-batch）或站点布局改动。
---

# libremath 教材批次同步（B 批次工作流）

libremath 是 Astro 5 数学知识站，内容受 Zod schema 强校验。本技能固化「按人教 2024 新版教材的册/章做批次同步」的完整流程：节目录核实 → 总账重写 → evidence 章号迁移 → 挂靠概念补登 → textbook 页编写 → 白名单排雷 → 六条门禁 → review 转 published。

与姊妹技能分工：知识点散页（def/theorem/formula）的批量新建用 `libremath-content-batch`；本技能面向**整册/整章的教材对齐与 textbook 同步学习指南页**。

## 触发判断

- 用户说「继续进入 B5/B6」「九上 X 章」「按新版教材同步某册」→ 用本技能。
- 任务涉及章号迁移（如 2024 版章号重排、章拆分/后移/前移）→ 用本技能。
- 只补几个概念页 → 用 libremath-content-batch；改布局/组件/构建配置 → 不属于本技能。

## 关键路径

- 章节总账：`src/data/textbook-map.yaml`（**顶层是数组**，每项一个 volume，章 slug 与 textbook 文件一一对应；未开建章 slug 写 `null`）
- 概念主表：`src/data/concepts.yaml`（允许多个 name/alias 指向同一 slug 做「挂靠」；prereq 必须引用已登记名）
- 课标字典：`src/data/taxonomy.yaml`（curriculum 合法值 = domains 的 `领域名·主题名`，s4 初中主题见姊妹技能）
- textbook 集合：`src/content/textbook/renjiao-{qishang|qixia|bashang|baxia|jiushang|jiuxia}-<拼音章名>.mdx`
- 已发布页 evidence 格式：`人教版（2024 审定）X年级X册 第X章《章名》（YYYY 秋/春起使用[；定位]）`

## 六阶段流程

### 阶段 1 核实节目录（必须双源，禁止凭记忆写节号）

1. 先读 `textbook-map.yaml` 该册现状，标记旧版章号结构。
2. WebSearch 至少两个独立来源交叉验证新版节目录到「节/子节」级：
   - 首选 pep.com.cn（注意其页面可能仍是旧版，标题含「义务教育教科书」老版本时不可用）
   - 次选新版教辅目录（学科网 zxxk.com、教习网 51jiaoxi.com 当学年「新教材」课件目录，会列出如「34.1.1 随机事件 / 34.1.2 概率」的子节）
   - 人教社官方修订解读文章用于确认章名变化与章的移册（如「概率初步」改名「随机事件的概率」并移到九下统计之后）
3. 输出章号变迁表：旧章号 → 新章号/新册、章拆分归属、章名改动、启用学期（`in_use: YYYY 秋起/春起`）。
4. 结构变迁要逐章确认前移/后移（2024 版九上 25-30、九下 31-34；反比例前移到九上、圆拆为 29+30、概率移九下）。

### 阶段 2 盘点与总账

1. 读 `concepts.yaml` 相关段 + Glob/Grep 已有页，按章清点：已登记且有页 / 已登记无页（存量挂空，忽略）/ 完全空白。
2. **挂靠优先，零空页**：教材节标题（如「二次函数的图象」「弧」「弦」「随机事件」）若内容已被某页完整覆盖，在 concepts.yaml 追加 `- name: 节标题, slug: 已有页 slug` 的挂靠条目，不要新建无内容页面。一批次通常 0 个新概念页、20-30 个挂靠名。
3. prereq 只引用已登记名；拿不准的通用名（如「全等图形」）换成已登记近义词（「全等三角形」）。
4. 重写 textbook-map 对应 volume 块：`no/title/slug/concepts/curriculum`；本批开建章写完整 slug（`renjiao-jiushang-<拼音>`），未开建章 slug 保持 `null` 且 concepts 不强制登记。
5. curriculum 随章迁移改领域（如投影与视图在新版属「图形与几何·图形的变化」而非旧的「图形与坐标」）。

### 阶段 3 evidence 章号批量迁移（改动面最大，用脚本不用手改）

复制 `assets/evidence-migrate.template.mjs` 到 /tmp，按本批映射表配置后执行。铁律：

- **每处替换串在文件中必须恰好命中 1 次，否则 throw**（脚本内置 count 断言），杜绝误伤。
- 章拆分（如圆→29 圆 / 30 直线与圆）按内容归属逐文件指定新章：圆自身性质（垂径/圆周角/弧弦/弧长扇形/点圆）→29；切线/切线长/内切圆/正多边形→30；拓展模型按主题归。
- **括号后缀去重陷阱**：部分 model 页原 evidence 已带定位后缀（如 `（垂径定理）`），新串又追加一次会变成 `（秋起使用；垂径定理）（垂径定理）`。迁移后跑一次去重正则（模板内置），并 grep `秋起使用；[^）]*）（|春起使用；[^）]*）（` 复检（YAML 单引号结尾为误报，逐行确认）。
- model 页 evidence 是**单引号 YAML 字符串**，替换串不含外层引号即可命中；含「（定位）」原文时在新串中合并而不是追加。
- 同文件多条 evidence（跨章模型）用 pairs 列表逐条替换。
- 顺手 grep 相邻章旧错（如一元二次方程页误标 24 章应为 25 章）。
- 连带检查：①页面 `term: 上/下` 随章移册更新；②已发布 textbook 页正文中的前瞻引用（「九上《概率初步》」「下一章第 X 章」）grep 同步改；③本批触达文件 `updated` 统一为当天。

### 阶段 4 写 textbook 页

体例与完整模板见 `references/textbook-page-template.md`，样板可读本批最近一个 `renjiao-baxia-*.mdx`。要点：

- 结构固定五段：`## 定义`（学习主线）→ `## 学习顺序`（小节表 + `### 逐小节精讲`）→ `## 本章的三条主线结论` → `## 自测`（6 题自答）→ `## 学完本章之后`。
- frontmatter 必须有 `textbook[0].unit`（含启用学期与全部节/子节目录，与阶段 1 核实结果一致）、`evidence`、`concepts`（与总账该章 concepts 对齐）。
- 新页一律 `status: review`，署名王老师/李老师，`updated` 当天。
- **examples/pitfalls/faq 含 LaTeX 反斜杠时整条用单引号**包（双引号 YAML scalar 遇 `\s \t \d` 报 unknown escape sequence）；不含反斜杠的中文条目用双引号。
- 表格内数学绝对值用 `$\lvert a\rvert$`；比较符号写 `$<$`；blockquote 的行首 `>` 不是裸尖括号。

### 阶段 5 白名单排雷（构建前自检）

复制 `assets/batch-check.template.mjs` 到 /tmp，填入本批白名单（全部触达文件，含被改 evidence 的已发布页）后执行。检查项：frontmatter 可解析、slug 一致、署名/日期/status、curriculum 合法、concepts/related 已登记、examples 引号成对、禁⽤ h2（易错/正例/反例/FAQ）、表格裸竖线、裸尖括号、textbook 五段结构、总账 slug 双向一致、已挂 slug 章的 concepts 已登记。

脚本中已知误报处理（模板已内置，勿回退）：

- blockquote 行首 `>` 触发裸尖括号 → 探测前先剥 `/^\s*>\s?/`；GeoFigure 等大写组件标签整体剔除。
- gray-matter 会把 `updated: 2026-10-06` 解析成 **Date 对象**，日期校验必须对**原始 raw 文本**跑正则，不能看 data.updated。
- `js-yaml.load(textbook-map.yaml)` 返回**顶层数组**，取 `Array.isArray(doc) ? doc : doc.volumes`。
- concepts.yaml 历史存量重名/挂空 slug 非本批引入，不报；只校验本批新登记名存在、白名单文件引用合法。
- 总账 concepts 登记校验只过滤 `slug != null` 的章，未开建章的缺名属后续批次。

### 阶段 6 六条门禁与两步发布

构建由用户自跑，汇报时给六条命令与预期 HTML 页数（构建前先确认基线，预期 = 基线 + 新 textbook 数）：

```bash
corepack pnpm check
corepack pnpm build
find dist -name "*.html" | wc -l
node scripts/validate-content.mjs
node scripts/check-links.mjs
node scripts/size-report.mjs
```

新页保持 `review`；用户回报门禁全绿后，再批量把本批新页 `status: review` → `published`（仅此一项改动），不提前发布。

## 汇报格式

- 结构变迁表（旧章号→新章号/册）+ 本批覆盖的 textbook 页表（绝对路径链接）
- 三类改动数字：新建 textbook 页数、补登挂靠名数、evidence 迁移页数（含双 evidence/前瞻页特例）
- 排雷实修问题清单（引号转义、日期、真错误）与脚本误报说明
- 六条门禁命令 + 预期页数，提示用户 review→published 两步走
