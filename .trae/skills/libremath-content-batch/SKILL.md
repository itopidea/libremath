---
name: libremath-content-batch
description: 为 libremath 数学知识站（Astro 5 内容集合）批量新增概念/定理/公式/数学模型 MDX 页并过门禁。用户要求按教材章节补概念页、定理推导页、辨析页、补充数学模型（几何或非几何），或继续扩充小学/初中/高中内容时使用。不适用于改站点布局、组件或构建配置。
---

# libremath 内容批量扩充

libremath 是 Astro 5 + Tailwind 4 + KaTeX 的数学知识站。内容由 Zod schema 强校验，新增页面必须同时登记概念表并通过五道门禁。本技能固化「登记概念 → 建页 → 排雷 → 门禁」流程。

## 触发判断

- 用户说「补充/继续生成下一批 XX 章节/定理推导/概念页」→ 用本技能。
- 用户说「补充数学模型 / 继续生成下一批 XX 模型」（几何或非几何）→ 用本技能，页面模板见 [references/model-page-template.md](references/model-page-template.md)。
- 用户只改单篇文案、修 typo → 直接改，不必走全流程。
- 改 astro 配置、布局组件、构建脚本 → 不属于本技能。

## 仓库关键路径

- 内容集合：`src/content/{def,theorem,formula,glossary,textbook,story}/*.mdx`
- 概念主表：`src/data/concepts.yaml`（驱动 autolink 内链与知识图谱）
- 课标字典：`src/data/taxonomy.yaml`（curriculum 合法取值来源）
- schema：`src/content.config.ts`
- 门禁脚本：`scripts/validate-content.mjs`、`scripts/check-links.mjs`、`scripts/size-report.mjs`
- 辨析页生成器：`scripts/gen-vs-pages.mjs`（含 EXCLUDE_TITLES 剔除清单），拼音 slug 模块 `scripts/vs-slug.mjs`

## 标准工作流

### 1. 盘点缺口

先 `ls src/content/{def,theorem,formula}` 并读 `concepts.yaml`，对照人教 A 版/人教版教材章节目录，列出「未登记且未建页」的概念。一次批量控制在 10-12 页。

集合选择：普通概念用 `def`；需要证明的命题用 `theorem`；以公式为主体（求根公式、面积公式、弧长公式）用 `formula`；可复用解题模式用 `model`（模板见 references/model-page-template.md，model 页不登记 concepts.yaml）。

### 2. 登记 concepts.yaml

每个新页先在 `concepts.yaml` 追加一条，字段：

```yaml
- name: 概念规范名（正文/frontmatter 命中即内链）
  id: concept_xxxxxxxxxxxx
  aliases: [同义词1, 同义词2]
  slug: 与页面 slug 完全一致
  type: def | theorem | formula | glossary | story
  prereq: [前置概念名，必须已在本表登记，可留空数组]
  curriculum: [领域·主题]
```

硬约束：

- `curriculum` 必须在 `taxonomy.yaml` 的 domains 里存在，且学段 s4（7-9 年级）合法主题只有：数与代数下的「数与式/方程与不等式/函数」、图形与几何下的「图形的性质/图形的变化/图形与坐标」、统计与概率下的「抽样与数据分析/随机事件的概率」。高中 s5 用「函数/几何与代数/概率与统计」。缺主题时先改 taxonomy.yaml。
- 每条必须写 `id: concept_` + 12 位小写十六进制：新概念按 `sha1(规范名)` 前 12 位生成并落盘，落盘后**改名不改 id**；规则 34 校验格式与唯一性，缺 id 会报警告。
- `prereq` 引用的名字必须已登记，否则 validate-content 报警告。
- slug 规范：小写拼音逐字 + 连字符（`zheng-fang-xing`），辨析页用 `vs-slug.mjs` 的 `slugFromTitle()` 生成，不要手写编号 slug。
- 别名若是纯数字样式（如 `0.618`、`3.14`）必须加引号 `'0.618'`，否则 YAML 解析成 number 导致 Zod 报错。

### 3. 写 MDX 页面

完整字段模板见 [references/frontmatter-template.md](references/frontmatter-template.md)（def/theorem/formula 用）或 [references/model-page-template.md](references/model-page-template.md)（model 用）。要点：

- `title` 4-60 字符；单词条名太短时扩写（如「圆」→「圆的概念与性质」）。
- `summary` 20-120 字符（中英字符同等计数），含 LaTeX 时整串用单引号包裹；用 `\frac` 不用 `\dfrac` 省字符。
- `prerequisites` ≥1 条（这是结论适用前提，不是前置概念；前置概念放 concepts.yaml 的 prereq）。
- `pitfalls` ≥1（实践中写 3 条），`examples.positive/negative` 各 ≥1，`faq` 3-5 条。
- `related` 只能引用已建页的概念名，否则 check-links 报死链；不确定就先不写。
- `evidence` 必须含审定年份，初中格式：`人教版（2024 审定）X年级X册 第X章《...》`。
- 固定署名 `author: 王老师`、`reviewer: 李老师`、`status: published`、`updated` 用当天日期。
- 正文结构：`## 定义` / `## 推导`（定理页必须有完整证明，结尾用 $\blacksquare$）/ `## 典例精析` / `## 对比`（表格收尾）。
- 公式：行内 `$...$`，独占 `$$...$$`。

### 4. 排雷清单（本仓库实测踩过的坑）

提交前逐条自查，命中率最高的错误：

1. **YAML 列表项里的英文冒号空格**：如 `- 比例 2:1 是 A : B`，`: ` 会被当成键值对。改成中文冒号 `：`。
2. **重复 frontmatter 键**：编辑时误留两个 `status:`。
3. **表格内裸竖线**：绝对值 `|a|`、条件概率 `P(B|A)` 在 markdown 表格里被当列分隔符。用 `\lvert a\rvert`、`P(B\mid A)`。
4. **正文裸 `<` `>`**：被 MDX 当 JSX 标签。写 `$<$`、`$>$`，或包进 `$...$`。
5. **frontmatter 字符串含反斜杠**：LaTeX 命令必须用单引号包裹整个值。
6. **positive/negative 写成字符串**：schema 要求数组，必须 `- '...'` 列表形式。
7. **related 死链**：引用了没建的页（如「展开图」「相切两圆的性质」）。删掉或先建对应页。
8. **status 后多空格**：`status:  published` 虽不报错但保持规范单空格。

### 5. 五道门禁（项目根目录依次执行）

```bash
corepack pnpm check 2>&1 | tail -5
corepack pnpm build 2>&1 | tail -3
node scripts/validate-content.mjs 2>&1 | tail -3
node scripts/check-links.mjs 2>&1 | tail -3
node scripts/size-report.mjs 2>&1 | tail -10
```

通过标准：

- check：0 errors / 0 warnings（hints 不阻断）。
- build：成功退出，HTML 页数 = 旧页数 + 新增数（构建前先 `find dist -name '*.html' | wc -l` 记数）。
- validate-content：`0 errors，0 warnings`；注意 concepts.yaml prereq 未登记也在这里报。
- check-links：`✓ 无死链`。
- size-report：超 80KB 仅警告不阻断，可忽略但要知晓数量。

注意：build 较慢（约 50 秒），命令可能自动转入后台任务，等待完成通知后再数 dist 页数；不要在旧构建未完成时重复启动。

### 6. 失败修复优先级

按报错信息定位，常见顺序：schema 类型错误（数字别名、数组写成字符串）→ YAML 解析错误（裸冒号）→ MDX 编译错误（裸尖括号、表格竖线）→ 死链（related）→ curriculum 非法。修完重跑对应门禁，最后五道全绿再汇报。

## 汇报格式

完成后给出：新增页数与分类表（页面绝对路径链接）、登记的概念数、修复的问题、五个门禁的数字结果（页数、内链数）。
