# libremath B 引擎 · 开发实施规格（Dev Spec v3）

> **本文件是可直接交给 AI 编码工具执行的唯一开发依据。** 自包含，不依赖其他文档。
>
> **版本：v3（2026-09-21）。** v3 依据 v2 评审结论重写，v2 的所有增补已吸收进正文，不再有"补丁章节优先"的双层结构。相对 v2 的关键变更：
>
> 1. 技术栈升级为 **Astro 5 + Tailwind CSS 4 + Node 22 + pnpm 9**（v2 锁定的 Astro 4 / Node 20 已停止维护）；
> 2. 内容装配采用**混合路线**：结构化区块（前提 / 正反例 / 易错 / FAQ）由 frontmatter 唯一承载并自动渲染，正文不得重复；定义 / 对比 / 推导写 MDX 正文，"## 定义"段由 rehype 插件自动卡片化；
> 3. 样例从 3 个补齐为 **6 个**，6 类路由首建即各有 1 页；
> 4. **本期完全不做跨站导流**：删除 matrix 字段、CrossLinkCard 组件、UTM 与域名校验（§12 预留恢复）；
> 5. `llms-full.txt` 改为**从 MDX 源文件生成**（保留 LaTeX 源码），不扫渲染后 HTML；
> 6. 教材依据全部更新为 **2024 审定新版教材**（2025-2026 年陆续启用），evidence 必须含审定年份；
> 7. 修复 v2 的文件树不一致、缺依赖（@astrojs/check / typescript / KaTeX CSS）、组件缺失（RelatedList）、textlint 未入白名单等硬伤。

---

## 0. 给 AI 编码工具的使用说明（先读这段）

1. **本文件即需求来源**。不要自行引入本文件未列出的依赖、框架、服务。
2. **按 §9 任务清单的顺序逐项实施**；每完成一个任务，运行该任务的「验收命令」，通过后再进入下一项。
3. **范围锁定**：本次只做「知识层静态站」。不要实现计算器工具（引擎 A）、跨站导流（matrix）、用户账号、后台管理界面、数据库、任何运行时 API。
4. **技术栈锁定**：见 §2。不得替换为 Next.js / Vue / Nuxt 等框架；不得添加客户端 JS 框架（React/Vue/Svelte）。
5. **遇到歧义**：按 §11 编码守则决策；仍不确定则在代码注释里写 `TODO: 待确认 - <问题>`，不要自行发挥。
6. **内容样例见 §7**，共 6 个，直接创建为真实文件；后续新增内容必须符合 §4 的 schema 与 §4.5 的内容纪律。
7. **不要批量生成内容**。本次任务只搭站 + 写入 §7 提供的 6 个样例页。

---

## 1. 项目概述

**目标**：构建 `libremath.cn` 的「知识层」静态站点——一批固定 URL、结构化、可被搜索引擎与 AI 检索引用的数学知识页。

**内容类型（6 类）**：概念辨析 `/def/`、定理推导 `/theorem/`、公式速查 `/formula/`、教材同步 `/textbook/`、术语中英对照 `/glossary/`、故事页 `/story/`。

**非目标（明确不做）**：

- ❌ 不做题库 / 试卷 / 真题
- ❌ 不做在线计算器、几何绘图工具
- ❌ 不做登录、评论、后台
- ❌ 不做跨站导流卡片与 UTM（姊妹站就绪后按 §12 恢复）
- ❌ 不做「只有一句话定义」的页面（质量门槛见 §4.4）

**部署约束**：无 ICP 备案 → 部署到 Cloudflare Pages，不得依赖中国大陆服务器，不得依赖服务端运行时。国内访问速度风险知悉：Cloudflare 免费节点在大陆不稳定，以 Google / Bing / AI 爬虫为主要收录对象，兜底域名为 `libremath.pages.dev`（§13.5）。

**成功判据（本阶段）**：`pnpm build` 通过、6 个样例页可访问、`astro check` 无类型错误、内容校验 0 错误、Lighthouse 性能 ≥ 95。

---

## 2. 技术栈锁定（版本级）

| 项 | 选型 | 说明 |
| --- | --- | --- |
| 运行时 | **Node 22 LTS** | `package.json` 写 `"engines": {"node": ">=22"}`；提交 `.nvmrc`（内容 `22`） |
| 包管理 | **pnpm 9** | 不使用 npm/yarn；必须提交 `pnpm-lock.yaml` |
| 框架 | **Astro 5.x**，`output: 'static'` | Content Layer（glob loader）；纯静态，默认零客户端 JS |
| 内容 | `@astrojs/mdx` + Content Collections | frontmatter 用 **Zod** 强校验，缺字段即构建失败 |
| 样式 | **Tailwind CSS 4.x**（`@tailwindcss/vite`）+ `@tailwindcss/typography` | CSS-first 配置（`@import`/`@theme`/`@plugin`），**不使用** tailwind.config.mjs |
| 公式 | `remark-math` + `rehype-katex` + `katex` | 构建期预渲染；必须在 BaseLayout 引入 `katex/dist/katex.min.css`（字体随构建打包，同源） |
| 锚点 | `rehype-slug` | h2–h4 自动 id，保留中文 |
| 站点地图 | `@astrojs/sitemap` | 依赖 `astro.config` 的 `site` 字段 |
| 搜索 | `pagefind`（固定版本 devDependency） | 构建后生成静态索引；1.x 内置 CJK 支持，无需中文分词插件 |
| 测试 | `vitest` + 自写 Node 校验脚本 | 见 §8 |
| 部署 | Cloudflare Pages | `pnpm build` → 产物 `dist/` |

**版本策略**：package.json 使用主版本范围（如 `"astro": "^5"`），安装时取该主版本最新，具体小版本由 `pnpm-lock.yaml` 锁定并提交。

**依赖白名单（安装这些，不要更多）**

```
# dependencies
astro @astrojs/mdx @astrojs/sitemap
@tailwindcss/vite tailwindcss @tailwindcss/typography
remark-math rehype-katex rehype-slug katex
pagefind zod
js-yaml gray-matter fast-glob
unified remark-parse remark-mdx unist-util-visit

# devDependencies
typescript @astrojs/check vitest
```

> 说明：`js-yaml` 供插件 / 脚本读取 data/*.yaml；`unified`/`remark-parse`/`remark-mdx`/`unist-util-visit` 供 §5.7 的 llms-full 生成器解析 MDX 源；gray-matter 供校验脚本读 frontmatter。**不引入 textlint**（中文标点检查由校验脚本以轻量正则实现，警告级）。

---

## 3. 仓库结构（完整文件树）

```
libremath/
├── package.json
├── pnpm-lock.yaml              # 必须提交
├── .nvmrc                      # 内容：22
├── astro.config.mjs
├── tsconfig.json
├── README.md                   # 含「如何新增一个知识页」（≤5 步）
├── scripts/
│   ├── validate-content.mjs    # frontmatter + 内容纪律 + 唯一性（T9）
│   ├── check-links.mjs         # 死链检查（T10）
│   ├── geo-files.mjs           # 构建后生成 llms.txt / llms-full.txt / _redirects（T8）
│   └── size-report.mjs         # 单页体积报告（T12）
├── src/
│   ├── content.config.ts       # ★ Zod schema（Astro 5 Content Layer，§4.1）
│   ├── content/
│   │   ├── def/pingfanggen-vs-suanshupingfanggen.mdx
│   │   ├── theorem/wei-da-dingli.mdx
│   │   ├── formula/pingfangcha-gongshi.mdx
│   │   ├── textbook/renjiao-qixia-shishu.mdx
│   │   ├── glossary/hanshu-function.mdx
│   │   └── story/fu-shu-jieshou-shi.mdx
│   ├── data/
│   │   ├── concepts.yaml       # 概念主表：名称 → slug（自动内链用）
│   │   ├── taxonomy.yaml       # 学段 / 领域·主题字典（来源：课标草稿 v0.2，§14.2）
│   │   └── redirects.json      # slug 变更映射（源文件，勿手改产物）
│   ├── components/
│   │   ├── PrerequisiteCard.astro
│   │   ├── ExamplePair.astro
│   │   ├── PitfallList.astro
│   │   ├── CompareTable.astro
│   │   ├── FaqBlock.astro
│   │   ├── FormulaBlock.astro
│   │   ├── StoryBlock.astro
│   │   ├── ClaimTag.astro       # story 段落级「史实/传说/有争议」徽标
│   │   ├── Breadcrumbs.astro
│   │   ├── TocAnchor.astro
│   │   ├── SourceList.astro
│   │   ├── RelatedList.astro
│   │   ├── MetaBar.astro
│   │   └── JsonLd.astro
│   ├── layouts/
│   │   ├── BaseLayout.astro
│   │   └── KnowledgePage.astro  # ★ 知识页装配（§5.2）
│   ├── pages/
│   │   ├── index.astro
│   │   ├── license.astro
│   │   ├── def/[slug].astro
│   │   ├── theorem/[slug].astro
│   │   ├── formula/[slug].astro
│   │   ├── textbook/[slug].astro
│   │   ├── glossary/[slug].astro
│   │   ├── story/[slug].astro
│   │   └── 404.astro
│   ├── plugins/
│   │   ├── section-cards.mjs    # rehype：把「## 定义」段包成 <section class="kc-def-card">
│   │   └── autolink.mjs         # rehype：构建期概念内链（§5.5）
│   ├── utils/
│   │   ├── jsonld.ts            # Schema.org 生成（§5.4）
│   │   ├── grade.mjs            # 质量分级纯函数（页面与校验脚本共用，避免逻辑双写）
│   │   ├── curriculum.mjs       # taxonomy 合法值展开 + grade↔学段映射
│   │   └── slug.mjs             # slug 正则等共享常量
│   └── styles/global.css
├── public/
│   ├── robots.txt
│   ├── favicon.svg
│   ├── _headers                 # 手写：安全头 + 缓存策略
│   └── img/libremath/.gitkeep
└── .github/workflows/ci.yml
```

> `dist/_redirects`、`dist/llms.txt`、`dist/llms-full.txt`、`dist/pagefind/` 均为构建产物，不进 git。

---

## 4. 内容数据模型（权威定义）

### 4.1 Zod Schema —— `src/content.config.ts`（Astro 5 Content Layer）

```ts
import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;   // 小写拼音 + 连字符
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 全类型共用字段 */
const baseFields = {
  title: z.string().min(4).max(60),           // H1，等于用户搜索原句
  slug: z.string().regex(SLUG, 'slug 必须是小写拼音+连字符'),
  aliases: z.array(z.string()).default([]),   // 同义词，用于内链匹配
  summary: z.string().min(20).max(120),       // 首段直答，进 meta description
  tags: z.array(z.string()).default([]),
  grade: z.number().int().min(1).max(9).optional(),  // 义务教育 1-9
  term: z.enum(['上', '下']).optional(),
  concepts: z.array(z.string()).default([]),  // 关联概念名，命中 concepts.yaml 自动内链
  // ↓ 注意区分：prerequisites 是「结论的适用前提/边界」，priorConcepts 是「学习前置概念」
  prerequisites: z.array(z.string()).min(1),        // ★ 适用前提/边界，至少 1 条；只能写前提，不得写结论
  priorConcepts: z.array(z.string()).default([]),   // 前置概念名（知识图谱与「前置缺失」提示）
  curriculum: z.array(z.string()).default([]),      // 课标取值「领域·主题」，字典见 taxonomy.yaml
  pitfalls: z.array(z.string()).min(1),      // ★ 高频误解，至少 1 条
  examples: z.object({
    positive: z.array(z.string()).min(1),    // ★ 正例
    negative: z.array(z.string()).min(1),    // ★ 反例，至少 1 个
  }),
  faq: z.array(z.object({ q: z.string(), a: z.string() })).min(3).max(5),
  related: z.array(z.string()).default([]),
  evidence: z.array(z.string()).default([]), // 依据（教材条目必须含审定年份，§4.6）+ 课标条目
  author: z.string(),
  reviewer: z.string(),
  status: z.enum(['draft', 'review', 'published']).default('draft'),
  updated: z.string().regex(DATE),
};

/** story 类型专用字段 */
const storyFields = {
  persons: z.array(z.string()).min(1),
  era: z.string(),
  claim_type: z.enum(['史实', '传说', '有争议']),   // 页面总体定性；段落级标注用 <ClaimTag>
  timeline: z
    .array(
      z.object({
        year: z.number(),
        event: z.string(),
        claim: z.enum(['史实', '传说', '有争议']).optional(),  // 逐条定性
      }),
    )
    .default([]),
  sources: z.array(z.string()).min(1),              // ★ 史料出处，必填（尽量含版本/页码）
};

const schema = (extra: Record<string, z.ZodTypeAny> = {}) =>
  z.object({ ...baseFields, ...extra });

/** def/theorem/formula 可选引用一个 story 作为内嵌「背后的故事」模块 */
const withStoryRef = { story: z.string().optional() };

const mdx = (pattern: string) =>
  glob({ pattern, base: `./src/content/${pattern.split('/')[0]}` });

export const collections = {
  def: defineCollection({
    loader: glob({ base: './src/content/def', pattern: '**/*.mdx' }),
    schema: schema(withStoryRef),
  }),
  theorem: defineCollection({
    loader: glob({ base: './src/content/theorem', pattern: '**/*.mdx' }),
    schema: schema(withStoryRef),
  }),
  formula: defineCollection({
    loader: glob({ base: './src/content/formula', pattern: '**/*.mdx' }),
    schema: schema(withStoryRef),
  }),
  glossary: defineCollection({
    loader: glob({ base: './src/content/glossary', pattern: '**/*.mdx' }),
    schema: schema({
      en: z.string().min(1),                    // ★ 英文术语（如 function）
      en_aliases: z.array(z.string()).default([]),
    }),
  }),
  textbook: defineCollection({
    loader: glob({ base: './src/content/textbook', pattern: '**/*.mdx' }),
    schema: schema({
      textbook: z
        .array(z.object({ version: z.string(), unit: z.string() }))
        .min(1),
      curriculum: z.array(z.string()).min(1),   // ★ textbook 页课标条目必填（schema 层强制）
    }),
  }),
  story: defineCollection({
    loader: glob({ base: './src/content/story', pattern: '**/*.mdx' }),
    schema: schema(storyFields),
  }),
};
```

### 4.2 字段规则（必填 / 可选 / 校验）

| 字段 | 必填 | 校验 | 渲染位置 |
| --- | --- | --- | --- |
| `title` | ✅ | 4–60 字 | H1 + `<title>` |
| `slug` | ✅ | 小写拼音连字符；与文件名（entry.id）一致；全局唯一 | URL |
| `summary` | ✅ | 20–120 字 | 首段（加粗）+ `<meta description>` |
| `prerequisites` | ✅ | ≥1；只写前提/边界，**禁止把结论当前提** | `PrerequisiteCard` |
| `priorConcepts` | 可选 | 概念名须在 `concepts.yaml` 登记，否则警告 | 前置区块 + 未来 `graph.json` |
| `curriculum` | textbook 必填 | 必须来自 taxonomy 字典，且与 grade 学段一致（§14.2） | 课标徽标 |
| `pitfalls` | ✅ | ≥1 | `PitfallList` |
| `examples.positive/negative` | ✅ | 各 ≥1 | `ExamplePair` |
| `faq` | ✅ | 3–5 条 | `FaqBlock` + `FAQPage` JSON-LD |
| `concepts` | 可选 | 命中 `concepts.yaml` 才加链 | 自动内链 |
| `en` / `en_aliases` | glossary 必填 / 可选 | 英文术语 | 术语页头 + 索引排序 |
| `sources` / `claim_type` / `timeline[].claim` | story 必填 | — | `SourceList` / 徽标 / 时间线 |
| `author` / `reviewer` | ✅ | **仅 `published` 时不得相同**（§8.1） | `MetaBar` |
| `status` | ✅ | 仅 `published` 进生产构建；dev 模式全部可见（§5.1） | 构建过滤 |

### 4.3 `src/data/concepts.yaml` 格式

```yaml
- name: 平方根
  slug: pingfanggen
  type: def
  prereq: []                          # 前置概念（概念名），用于图谱与「前置缺失」提示
  curriculum: [数与代数·数与式]        # 课标取值只有两级：领域·主题。字典见 taxonomy.yaml
- name: 算术平方根
  slug: suanshupingfanggen
  type: def
  prereq: [平方根, 非负数]
  curriculum: [数与代数·数与式]
```

用途：正文或 frontmatter 中出现 `name` / `aliases` 时，构建期自动加内链；同一页内链上限 **8 条**。

### 4.4 质量分级（构建期自动判定，C 级阻断）

分级纯函数放在 **`src/utils/grade.mjs`**（无 Astro 依赖的纯 ESM），页面与 `scripts/validate-content.mjs` 共同引用，禁止两边各写一份：

```js
// src/utils/grade.mjs
// 第一层只看 frontmatter；「是否有对比表」在渲染后的 HTML 上检测 <table>

/** 构建期：仅依据 frontmatter 判定 */
export function gradeFromData(d) {
  const core =
    d.prerequisites.length >= 1 &&
    d.examples.negative.length >= 1 &&
    d.pitfalls.length >= 1;
  if (!core) return 'C';
  const strong =
    d.pitfalls.length >= 3 && d.faq.length >= 3 && d.evidence.length >= 1;
  return strong ? 'A' : 'B';
}

/** 构建后：用渲染产物校正——无 <table> 的页面不得评为 A */
export function downgradeIfNoTable(level, html) {
  if (/<table[\s>]/i.test(html)) return level;
  return level === 'A' ? 'B' : level;
}
```

**规则**：C 级内容 `pnpm validate` 必须报错并阻断（`status: published` 强制要求 A 或 B）。

### 4.5 混合装配内容纪律（v3 核心，必须严格执行）

frontmatter 结构化字段与 MDX 正文**各管一段，不得重复**：

| 内容 | 唯一来源 | 正文禁令 |
| --- | --- | --- |
| 适用前提 / 边界 | frontmatter `prerequisites` | 不得出现「适用前提 / 前提条件」等同义 h2 |
| 正例 / 反例 | frontmatter `examples` | 不得出现「正例与反例 / 例」h2；例子可在叙述中引用但不得成节 |
| 高频误解 / 易错 | frontmatter `pitfalls` | 不得出现「高频误解 / 常见考题陷阱 / 易错点 / 易错辨析」h2 |
| FAQ | frontmatter `faq` | 不得出现「常见问题 / FAQ / 问答」h2 |
| 定义 | **MDX 正文 `## 定义`**（def 必填） | —（由 section-cards 自动卡片化） |
| 对比表 | **MDX 正文**，必须是真 `<table>` | 禁止用 div 模拟 |
| 推导 / 叙述 / 图形说明 | **MDX 正文** | — |

校验脚本按上表的「正文禁令」扫描 MDX 标题节点（§8.1 规则 5），冲突即报错。`## 定义` 不需要作者包组件：`src/plugins/section-cards.mjs` 在 rehype 阶段把该 h2 到下一个同级标题之间的节点包进 `<section class="kc-def-card">`，卡片样式由 global.css 提供。

### 4.6 evidence 字段纪律（教材事实核对）

- 教材条目字符串格式：**`出版社版本（审定年份）年级册 第X章《章名》（启用时间）`**，例：
  `人教版（2024 审定）七年级下册 第八章《实数》（2025 春起使用）`
- 现行版本（2026-09 已核实，供样例使用；新增条目必须重新核实）：
  - 平方根 / 算术平方根：人教版（2024 审定）**七下第八章**实数（2025 春）；北师大版（2024 审定）**八上第二章**实数（2025 秋）
  - 平方差公式：人教版（2024 审定）**八上第十六章 16.3 乘法公式**（2025 秋）
  - 韦达定理（一元二次方程根与系数的关系，课标**选学**内容）：人教版（2024 审定）**九上第二十五章**一元二次方程（2026 秋）
- 课标条目可直接写：`《义务教育数学课程标准（2022年版）》第四学段 方程与不等式`
- 禁止凭印象填写旧版章号（2012 版人教七下实数为第六章，已失效）；story 页 `sources` 同样必须逐条核对，禁止把流传故事当史实。

---

## 5. 页面与路由规格

### 5.1 路由表与状态过滤

| 集合 | 路由 | 文件 |
| --- | --- | --- |
| def | `/def/{slug}` | `src/pages/def/[slug].astro` |
| theorem | `/theorem/{slug}` | 同上模式 |
| formula | `/formula/{slug}` | 同上模式 |
| textbook | `/textbook/{slug}` | 同上模式 |
| glossary | `/glossary/{slug}` | 同上模式 |
| story | `/story/{slug}` | 同上模式 |

Astro 5 写法：

```ts
// src/pages/def/[slug].astro
export async function getStaticPaths() {
  const entries = await getCollection('def', ({ data }) =>
    import.meta.env.PROD ? data.status === 'published' : true,
  );
  return entries.map((entry) => ({ params: { slug: entry.id }, props: { entry } }));
}
const { entry } = Astro.props;
const { Content } = await render(entry);
```

规则：`entry.id`（即文件名，无扩展名）必须与 frontmatter `slug` 一致；站内 `<a>` 一律不加尾部斜杠；dev 模式下 draft/review 页面可访问（便于预览），生产构建只出 published。

### 5.2 知识页装配顺序（`KnowledgePage.astro` 固定 DOM 顺序）

```html
<article>
  <Breadcrumbs />                       <!-- nav + BreadcrumbList -->
  <h1>{title}</h1>
  <p class="lead"><strong>{summary}</strong></p>
  <TocAnchor />                         <!-- h2/h3 目录，锚点跳转 -->
  <PrerequisiteCard items={prerequisites} />
  <slot />                              <!-- 正文：## 定义（自动卡片）/ 对比真表 / 推导 -->
  <ExamplePair positive={...} negative={...} />
  <PitfallList items={pitfalls} />
  <StoryBlock story={story} />          <!-- 可选 -->
  <FaqBlock items={faq} />
  <SourceList items={evidence ?? sources} />
  <RelatedList items={related} />       <!-- 含 priorConcepts 前置区块（§14.1） -->
  <MetaBar author reviewer updated />
</article>
<JsonLd data={...} />
```

硬性要求：语义标签 `<article>/<section>/<nav>/<table>/<dl>`；对比表必须真 `<table>`；不出现弹窗、cookie 横幅、强制登录。

### 5.3 组件 Props 规格（14 个核心组件）

| 组件 | Props | 说明 |
| --- | --- | --- |
| `PrerequisiteCard` | `items: string[]` | 有序列表，标题固定「适用前提与边界条件」，中性色边框 |
| `ExamplePair` | `positive: string[]; negative: string[]` | 两栏；正例前缀 ✅，反例前缀 ❌（暖色左边框） |
| `PitfallList` | `items: string[]` | 标题固定「高频误解与考试易错」，警示色 |
| `CompareTable` | `slot` | 包一层可横向滚动容器；正文写真 table 时可不显式使用 |
| `FaqBlock` | `items: {q,a}[]` | `<dl>` 结构；页面同时输出 FAQPage JSON-LD；`<details>` 折叠（唯一允许的运行时 JS 之一） |
| `FormulaBlock` | `latex: string; plain: string` | MDX 正文中手写；KaTeX 渲染 +「复制 LaTeX / 复制纯文本」按钮 |
| `StoryBlock` | `story: string` | 按 slug 拉取 story 摘要折叠展示；标题旁显示 `claim_type` 徽标 |
| `ClaimTag` | `type: '史实'\|'传说'\|'有争议'` | story 正文段落级行内徽标，三色 |
| `Breadcrumbs` | `items: {name,href?}[]` | 输出 nav + BreadcrumbList |
| `TocAnchor` | 无（从 slot 外传入 headings 或构建期收集） | 只收 h2/h3；桌面展开、移动折叠、打印隐藏 |
| `SourceList` | `items: string[]` | 标题「依据与出处」；story 页消费 `sources`，其余消费 `evidence` |
| `RelatedList` | `items: string[]; prior?: string[]` | 相关链接 + 前置概念分组；空数组不渲染 |
| `MetaBar` | `author; reviewer; updated` | 审校信息（E-E-A-T） |
| `JsonLd` | `data: object` | 输出 `<script type="application/ld+json">` |

> v2 的 `DefinitionCard` 取消：定义段由 `section-cards.mjs` 自动包装（§4.5），避免两套机制。`CrossLinkCard` 取消（本期不做跨站导流）。可选组件 `CiteBlock`、`PrereqLinks` 见 §16。

### 5.4 JSON-LD 生成规则（`src/utils/jsonld.ts`）

| 页面类型 | `@type` | 附加属性 |
| --- | --- | --- |
| 全部 | `Article` + `BreadcrumbList` | `author`、`reviewedBy`、`datePublished`、`dateModified`、`inLanguage: "zh-CN"` |
| 有 `faq` | 追加 `FAQPage` | `acceptedAnswer` 必须等于页面可见文本 |
| theorem / formula | 追加 `LearningResource` | `learningResourceType: "Theorem"` / `"Formula"`、`educationalLevel` |
| textbook | 追加 `Course` | `educationalLevel: "grade-N"` |
| story | 追加 `Article.about` | `about` = `persons` |
| glossary | `Article` + `about` 为英文术语 | — |

禁止使用 `MathSolver`（Google 专用扩展，仅适用解题器页）；审校信息走 JSON-LD `reviewedBy`，不使用 `<meta name="reviewer">`；JSON-LD 内容必须与页面可见内容一致。

### 5.5 构建期内链（`src/plugins/autolink.mjs`，rehype 插件）

1. 构建启动时读取 `concepts.yaml`，建立 `name/alias → {slug, type}` 索引；
2. 作为 rehype 插件遍历 hast：未链接的命中文本替换为 `<a href="/{type}/{slug}">`；
3. 每页上限 8 条；标题、`code/pre`、已有 `a`、KaTeX 输出节点（`.katex` / `annotation`）内不替换；
4. 输出内链报告（命中数 / 跳过数）供校验脚本检查。

### 5.6 站内搜索（pagefind）

- pagefind 以 devDependency 固定安装，构建命令中在 `astro build` **之后**执行 `pagefind --site dist`（顺序反了索引为空）；
- `BaseLayout` 引入 Pagefind UI，脚本懒加载（仅用户点击搜索框时加载 `/pagefind/pagefind.js`）；
- pagefind 1.x 内置 CJK 索引，无需额外分词插件，T11 以搜索「平方根」实测为准；
- dev 模式无索引（不跑 build），搜索框显示「构建后可用」提示，不算缺陷。

### 5.7 GEO 与收录文件

| 文件 | 产生方式 | 要点 |
| --- | --- | --- |
| `robots.txt` | 手写（`public/`） | 放行 `GPTBot`、`ClaudeBot`、`Bytespider`、`PerplexityBot`、`OAI-SearchBot`、`Google-Extended`；声明 `Sitemap: https://libremath.cn/sitemap-index.xml` |
| `dist/llms.txt` | `scripts/geo-files.mjs` 生成 | 只含 published；首行 `# libremath.cn`，第二行 `> 一句话说明`（含 CC BY 署名要求，§15），按 6 分类 `## 分类名` 分节，每行 `- [标题](绝对URL)：summary`；无重复 URL |
| `dist/llms-full.txt` | 同脚本，**从 MDX 源生成** | gray-matter 取 frontmatter，`remark-parse` + `remark-mdx` 解析正文 mdast 转纯文本：**保留 `$...$`/`$$...$$` 源码**、链接取文本、图片取 alt、表格线性化、JSX 组件标签剥离（children 文本保留）；随后把 frontmatter 的前提 / 正反例 / 易错 / FAQ 追加到对应页文本末尾；不含导航页脚 |
| `sitemap-index.xml` | `@astrojs/sitemap` | >500 条自动分片；`lastmod` 取 frontmatter `updated`；依赖 `site: 'https://libremath.cn'` |
| `public/_headers` | 手写 | 见 §13.2 |
| `dist/_redirects` | geo-files 从 `src/data/redirects.json` 生成 | 格式 `/old /new 301`，不写域名；空映射生成空文件；上限约 2100 条 |
| `404.html` | `src/pages/404.astro` | 含分类导航与搜索框；CF Pages 自动以 **HTTP 404** 返回，`_headers` 无法设置状态码 |

---

## 6. 样式与设计规范（Tailwind 4 CSS-first）

- `src/styles/global.css` 顶部固定：

```css
@import "tailwindcss";
@plugin "@tailwindcss/typography";

@theme {
  --color-warn: #e5484d;
  --color-neutral-border: #d9d9d9;
  /* 其余设计令牌在此扩展，不新建 tailwind.config.mjs */
}
```

- 通过 `@tailwindcss/vite` 接入（`astro.config.mjs` 的 `vite.plugins`），正文排版使用 `prose` 类并做中文覆盖；
- 中文正文 `font-size: 17px`、`line-height: 1.8`、段间距 `1em`；正文字宽 ≤ 72ch；
- 字体栈（正文无 Web 字体，不引入外部字体文件）：

```css
font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans SC", sans-serif;
```

- **KaTeX 例外**：`import 'katex/dist/katex.min.css'` 后，其 woff2 数学字体由 Astro 构建打包到 `dist/_astro/`（同源加载，符合 §11），不属于「外部 Web 字体」；
- 公式块居中、可横向滚动，移动端不溢出；
- 反例块暖色左边框（`border-left: 3px solid var(--color-warn)`），前提块中性色，易错点警示色；`## 定义` 段（`.kc-def-card`）用浅色底卡片；
- 必须实现 `@media print`：隐藏导航 / 搜索 / 按钮，正文单栏；
- 断点 `640px / 1024px`；无深色模式（可保留 CSS 变量）。

---

## 7. 内容样例（6 个，直接创建为真实文件）

> 所有样例 `status: published`、`updated: 2026-09-21`，author/reviewer 不同。

### 7.1 `src/content/def/pingfanggen-vs-suanshupingfanggen.mdx`

```mdx
---
title: 平方根和算术平方根的区别
slug: pingfanggen-vs-suanshupingfanggen
aliases: [算术平方根和平方根区别, √a 的取值范围]
summary: 一个正数有两个平方根（互为相反数），算术平方根只取非负的那一个；0 的平方根与算术平方根都是 0。
tags: [初中, 七年级, 实数, 易错]
grade: 7
term: 下
concepts: [平方根, 算术平方根]
prerequisites:
  - 在实数范围内讨论，被开方数 a ≥ 0
  - 已知乘方运算，知道开方与乘方互为逆运算
pitfalls:
  - 误以为 √a 一定是正数，忽略 a = 0 的情况
  - 把 (√a)² 与 √(a²) 当成同一个式子
  - 解方程 x² = 9 时只写 x = 3，漏掉 x = -3
examples:
  positive:
    - "9 的平方根是 ±3；9 的算术平方根是 3"
    - "√0 = 0，0 的平方根也是 0"
  negative:
    - "√(-4) 在实数范围内无意义：被开方数不能为负"
    - "把 √9 写成 ±3 是错的：√9 只表示算术平方根 3"
faq:
  - q: 算术平方根可以是负数吗？
    a: 不可以。算术平方根是非负的，√a ≥ 0。
  - q: 0 有平方根吗？
    a: 有。0 的平方根和算术平方根都是 0。
  - q: 平方根和算术平方根记号分别是什么？
    a: 平方根记作 ±√a；算术平方根记作 √a。
related: [二次根式, 实数]
curriculum: [数与代数·数与式]
evidence:
  - 人教版（2024 审定）七年级下册 第八章《实数》（2025 春起使用）
  - 北师大版（2024 审定）八年级上册 第二章《实数》（2025 秋起使用）
author: 王老师
reviewer: 李老师
status: published
updated: 2026-09-21
---

## 定义

设 $a \ge 0$。

**平方根**：若 $x^2 = a$，则 $x$ 称为 $a$ 的平方根，记作 $\pm\sqrt{a}$。

**算术平方根**：其中非负的那个，称为 $a$ 的算术平方根，记作 $\sqrt{a}$。

## 对比

| 概念 | 记号 | 取值范围 | 个数（a > 0） |
| --- | --- | --- | --- |
| 平方根 | $\pm\sqrt{a}$ | 正负都有 | 两个（互为相反数） |
| 算术平方根 | $\sqrt{a}$ | $\ge 0$ | 一个 |

## 典例精析

判断题「$\sqrt{a}$ 一定是正数」：**错**，$a = 0$ 时 $\sqrt{a} = 0$。解 $x^2 = 9$ 必须写 $x = \pm 3$，不能只写 $3$。
```

### 7.2 `src/content/theorem/wei-da-dingli.mdx`

```mdx
---
title: 韦达定理的推导与适用条件
slug: wei-da-dingli
summary: 一元二次方程 ax²+bx+c=0（a≠0）有实根时，两根之和为 -b/a，两根之积为 c/a；使用前必须先验证判别式 Δ≥0。
tags: [初中, 九年级, 一元二次方程, 选学]
grade: 9
concepts: [一元二次方程, 判别式]
prerequisites:
  - a ≠ 0（二次项系数不为零）
  - 方程有实根，即判别式 Δ = b² - 4ac ≥ 0
pitfalls:
  - 忘记先验证 Δ ≥ 0 就套用根与系数的关系
  - 把 -b/a 写成 b/a（符号错误）
examples:
  positive:
    - "x² - 5x + 6 = 0 的两根为 2 和 3，和为 5 = -(-5)/1，积为 6 = 6/1"
  negative:
    - "方程 x² + x + 1 = 0 的 Δ = -3 < 0，无实根，不能套用韦达定理"
faq:
  - q: 使用韦达定理的前提是什么？
    a: 二次项系数 a ≠ 0，且判别式 Δ ≥ 0（方程有实根）。
  - q: 韦达定理适用于没有实根的方程吗？
    a: 在实数范围内不适用。Δ < 0 时无实根，谈不上两根之和与积。
  - q: 两根之和的公式是 -b/a 还是 b/a？
    a: 是 -b/a，符号容易写错。
related: [判别式]
curriculum: [数与代数·方程与不等式]
evidence:
  - 人教版（2024 审定）九年级上册 第二十五章《一元二次方程》（2026 秋起使用；根与系数的关系为课标选学内容）
  - 《义务教育数学课程标准（2022年版）》第四学段 方程与不等式
author: 王老师
reviewer: 李老师
status: published
updated: 2026-09-21
---

## 定理陈述

设一元二次方程 $ax^2+bx+c=0\ (a \ne 0)$ 的两根为 $x_1, x_2$，当 $\Delta = b^2-4ac \ge 0$ 时：

$$x_1 + x_2 = -\frac{b}{a}, \qquad x_1 x_2 = \frac{c}{a}$$

## 推导

从求根公式出发，逐步推导：

| 步骤 | 式子 | 依据 |
| --- | --- | --- |
| 1 | $x_1 = \frac{-b+\sqrt{\Delta}}{2a},\ x_2 = \frac{-b-\sqrt{\Delta}}{2a}$ | 求根公式 |
| 2 | $x_1 + x_2 = \frac{-2b}{2a} = -\frac{b}{a}$ | 分子相加，$\sqrt{\Delta}$ 相消 |
| 3 | $x_1 x_2 = \frac{b^2-\Delta}{4a^2} = \frac{c}{a}$ | 代入 $\Delta = b^2-4ac$ |
```

### 7.3 `src/content/formula/pingfangcha-gongshi.mdx`

```mdx
---
title: 平方差公式的推导与套用
slug: pingfangcha-gongshi
aliases: [平方差, (a+b)(a-b)]
summary: 平方差公式 (a+b)(a-b)=a²-b²：两数和与这两数差的积，等于它们的平方差；关键是找准“相同项”与“相反项”。
tags: [初中, 八年级, 整式乘法, 公式]
grade: 8
term: 上
concepts: [整式的乘法, 乘法公式]
prerequisites:
  - 已掌握多项式与多项式相乘的法则
  - 公式中的 a、b 可以是数、字母或任意代数式
pitfalls:
  - 套公式时漏掉括号，如把 (2x+3)(2x-3) 算成 2x²-9
  - 与完全平方公式混淆，误写成 a²-b²=(a-b)²
examples:
  positive:
    - "(x+2)(x-2) = x²-4"
    - "99×101 = (100-1)(100+1) = 10000-1 = 9999"
  negative:
    - "(a+b)(a+b) 不能用平方差公式：两项不是一同一反，应用完全平方公式"
faq:
  - q: 平方差公式的语言表述是什么？
    a: 两个数的和与这两个数的差的积，等于这两个数的平方差。
  - q: 公式里的 a 和 b 只能是单个字母吗？
    a: 不是，可以是数、字母或代数式，需整体识别。
  - q: (a-b)(a+b) 还等于 a²-b² 吗？
    a: 等于，乘法满足交换律，顺序不影响结果。
related: [完全平方公式, 因式分解]
curriculum: [数与代数·数与式]
evidence:
  - 人教版（2024 审定）八年级上册 第十六章 16.3《乘法公式》（2025 秋起使用）
author: 王老师
reviewer: 李老师
status: published
updated: 2026-09-21
---

import { FormulaBlock } from '~/components/FormulaBlock.astro';

## 定义

<FormulaBlock latex="(a+b)(a-b)=a^2-b^2" plain="(a+b)(a-b)=a²-b²" />

**结构特征**：两个二项式相乘，一项**完全相同**（$a$），另一项**互为相反数**（$+b$ 与 $-b$）。

## 推导

按多项式乘法展开：

$$(a+b)(a-b)=a^2-ab+ab-b^2=a^2-b^2$$

其中 $-ab$ 与 $+ab$ 合并为 $0$。
```

### 7.4 `src/content/textbook/renjiao-qixia-shishu.mdx`

```mdx
---
title: 人教版七年级下册第八章《实数》教材同步学习指南
slug: renjiao-qixia-shishu
summary: 按人教版（2024 审定）七下第八章《实数》编排，梳理平方根、立方根、实数及其简单运算的学习顺序、重点与易错点。
tags: [教材同步, 七年级下, 实数, 人教版]
grade: 7
term: 下
concepts: [平方根, 算术平方根, 立方根, 无理数, 实数]
prerequisites:
  - 已学完七年级上册有理数及其运算
  - 本页按教材小节顺序组织，不替代教材原文
pitfalls:
 - 把无限循环小数当成无理数（它是有理数）
 - 认为带根号的数一定是无理数（如 √4 = 2 是有理数）
examples:
  positive:
    - "8.1 平方根 → 8.2 立方根 → 8.3 实数及其简单运算，按此顺序学习"
  negative:
    - "跳过平方根直接学实数运算：新概念没有支撑，容易混淆"
faq:
  - q: 这一章在教材中的位置？
    a: 人教版（2024 审定）七年级下册第八章，含 8.1 平方根、8.2 立方根、8.3 实数及其简单运算。
  - q: 本章最重要的考点是什么？
    a: 平方根与算术平方根的区别、无理数的识别、实数与数轴上点的一一对应。
  - q: 学完本章接哪一章？
    a: 第九章《平面直角坐标系》，实数是坐标表示的基础。
related: [平方根和算术平方根的区别]
curriculum: [数与代数·数与式]
textbook:
  - version: 人教版（2024 审定）
    unit: 七年级下册 第八章《实数》（2025 春起使用；含 8.1 平方根 / 8.2 立方根 / 8.3 实数及其简单运算）
evidence:
  - 人教版（2024 审定）七年级下册 第八章《实数》（2025 春起使用）
author: 王老师
reviewer: 李老师
status: published
updated: 2026-09-21
---

## 定义

本章的学习主线：**开方运算 → 无理数 → 实数系扩充 → 实数的简单运算**。

## 学习顺序

| 小节 | 核心任务 | 关键产出 |
| --- | --- | --- |
| 8.1 平方根 | 理解平方根、算术平方根 | $\sqrt{a}\ (a\ge0)$ 的双重非负性 |
| 8.2 立方根 | 类比平方根学习 $\sqrt[3]{a}$ | 立方根本身的符号与被开方数一致 |
| 8.3 实数及其简单运算 | 有理数扩充到实数 | 实数与数轴上的点一一对应 |
```

> 注意：上面 pitfalls 使用了 YAML 折叠写法时缩进必须合法；实现时以「每条 `- ` 后一个空格」为准（本样例 pitfalls 两条）。

### 7.5 `src/content/glossary/hanshu-function.mdx`

```mdx
---
title: 函数（function）中英对照与词义辨析
slug: hanshu-function
aliases: [function, 函数的英文]
summary: 函数的英文是 function，起源于拉丁文 functio（履行、执行）；数学上指两个非空数集之间，自变量与因变量的单值对应关系。
tags: [术语, 中英对照, 函数, 八年级]
grade: 8
concepts: [函数, 一次函数]
en: function
en_aliases: [mapping]
prerequisites:
  - 已知常量与变量、直角坐标系的初步知识
  - 本页解释术语本身，具体函数性质见各函数专题页
pitfalls:
  - 把 function 按日常词义直译为「功能」
  - 以为函数必须有解析式（图象、表格给出的单值对应也是函数）
examples:
  positive:
    - "y = 2x + 1 是 x 的函数：每个 x 对应唯一的 y"
  negative:
    - "y² = x 中 x=4 对应 y=±2 两个值，y 不是 x 的（单值）函数"
faq:
  - q: function 的词源是什么？
    a: 源自拉丁文 functio，与动词 fungi（履行职责）同源；17 世纪由莱布尼茨引入数学。
  - q: 中文为什么译成「函数」？
    a: 清末李善兰译著中以「函」有「包含」之意，译为函数，后沿用至今。
  - q: mapping 和 function 有区别吗？
    a: 中学阶段常互换；严格语境中 mapping（映射）更宽泛，函数专指数集到数集的映射。
related: [一次函数]
curriculum: [数与代数·函数]
evidence:
  - 北师大版（2024 审定）八年级上册 第四章《一次函数》§1 函数（2025 秋起使用）
author: 王老师
reviewer: 李老师
status: published
updated: 2026-09-21
---

## 定义

**函数（function）**：在一个变化过程中，设有两个变量 $x$ 与 $y$，如果对于 $x$ 在其取值范围内的**每一个**值，$y$ 都有**唯一确定**的值与之对应，那么就说 $y$ 是 $x$ 的函数，$x$ 称为自变量。

## 术语对照

| 中文 | 英文 | 记号示例 |
| --- | --- | --- |
| 自变量 | independent variable | $x$ |
| 因变量 | dependent variable | $y = f(x)$ |
| 定义域 | domain | 如 $x\ge0$ |
| 值域 | range | 对应值的集合 |
```

### 7.6 `src/content/story/fu-shu-jieshou-shi.mdx`

```mdx
---
title: 为什么负负得正——负数的接受史
slug: fu-shu-jieshou-shi
summary: 负数并非一开始就被接受；从《九章算术》的「负算」到欧洲的「荒谬之数」，人们花了一千多年才习惯它。
tags: [数学史, 有理数]
grade: 7
concepts: [负数, 有理数]
prerequisites:
  - 已知负数的定义与数轴表示
  - 本页讨论的是「历史上人们如何接受负数」，不是严格证明
pitfalls:
  - 把流传故事当成史实（如笛卡尔与蜘蛛的故事）
  - 认为负数一直理所当然地存在
examples:
  positive:
    - "中国《九章算术》已用「正负术」处理负数，早于欧洲约千年"
  negative:
    - "「笛卡尔病床上看蜘蛛想到坐标系」是流传故事，史料无据，不能当史实"
faq:
  - q: 负数最早出现在哪里？
    a: 中国《九章算术》中已有系统的正负数运算记载。
  - q: 欧洲为什么长期不接受负数？
    a: 与当时的几何化数学观有关，负数被视为「荒谬之数」。
  - q: 本页内容算史实吗？
    a: 每条均标注「史实 / 传说 / 有争议」，时间线逐条标注，正文段落有徽标，请以此为准。
related: [负数, 有理数]
curriculum: [数与代数·数与式]
persons: [刘徽, 秦九韶]
era: 公元 1 世纪—13 世纪
claim_type: 有争议
timeline:
  - year: 100
    event: 《九章算术》记载正负数运算（「正负术」）
    claim: 史实
  - year: 263
    event: 刘徽注《九章算术》，以红黑算筹区分正负
    claim: 史实
  - year: 1600
    event: 欧洲数学界逐步接受负数
    claim: 史实
sources:
  - 《九章算术》方程章（中华书局点校本）
  - 钱宝琮主编《中国数学史》，科学出版社（具体页码待补）
evidence:
  - 人教版（2024 审定）七年级上册 第一章《有理数》（2024 秋起使用）
author: 王老师
reviewer: 李老师
status: published
updated: 2026-09-21
---

import { ClaimTag } from '~/components/ClaimTag.astro';

## 故事

<ClaimTag type="史实">史实</ClaimTag> 《九章算术》「方程章」在解线性方程组时提出「正负术」，给出正负数加减法则；刘徽注以红算筹表正、黑算筹表负。

<ClaimTag type="传说">传说</ClaimTag> 「笛卡尔病床上观察蜘蛛织网而发明坐标系」流传甚广，但未见可靠史料支撑，只能作为轶事。

<ClaimTag type="有争议">有争议</ClaimTag> 「负负得正」在不同文明中的具体接受时间与路径，数学史界仍有不同解释。

## 与数学的关系

这段历史有助于理解规则的合理性：有理数乘法符号法则不是人为规定，而是为了保持运算律（分配律）在扩充后的数系中依然成立。
```

---

## 8. 测试与校验

### 8.1 校验脚本（`scripts/validate-content.mjs`）

失败时 `process.exit(1)`；警告不阻断：

1. 每个 `.mdx` 的 frontmatter 通过 Zod（由 `astro check` 覆盖）；
2. `slug` 全局唯一，且与文件名（entry.id）一致；
3. **仅当** `status: published` 时要求 `author !== reviewer`；
4. `status: published` 的页面分级必须为 A 或 B（C 级 exit 1；表格降级扫描 `dist/**/*.html`）；
5. **内容纪律（§4.5）**：frontmatter 已承载的区块，正文不得出现同义 h2（标题节点扫描，含「定义 / 适用前提 / 正例 / 反例 / 常见考题陷阱 / 易错 / 常见问题 / FAQ」等映射表）；def 页正文必须含 `## 定义`；
6. story 页 `sources` 非空且含 `claim_type`；`timeline[].claim` 取值合法；
7. 正文公式使用 `$...$` / `$$...$$`，不得使用图片公式；
8. 中文标点混排检查（脚本轻量正则：中文语境下半角逗号 / 句号 / 括号），**警告级**；
9. 表格检测在渲染产物上做：无 `<table>` 的页不得评为 A；
10. `llms.txt` / `llms-full.txt` 中每个 URL 必须能在 `dist/` 找到对应文件，且无重复 URL；
11. `dist/_redirects` 的每个目标必须是 `dist/` 中真实存在的路径；
12. 同一页面内不得出现重复的标题锚点 id；
13. 图片缺 `alt` → 警告；`alt=""` → 报错；
14. `curriculum` 每条必须在 taxonomy 字典合法值全集内；textbook 页缺 `curriculum` → 报错；页面 grade 与条目主题所属学段不一致 → 报错；
15. `priorConcepts` 与 concepts.yaml 的 `prereq` 中出现的概念名必须已登记，否则警告；
16. glossary 页 `en` 非空（由 Zod 强制，脚本复查）。

### 8.2 死链检查（`scripts/check-links.mjs`）

- 扫描 `dist/` 中所有内部链接与锚点，确认目标文件存在；
- 不实际请求外网，保证 CI 稳定。

### 8.3 package.json scripts 与验收命令

```json
{
  "scripts": {
    "dev": "astro dev",
    "build": "astro build && node scripts/geo-files.mjs && pagefind --site dist",
    "preview": "astro preview",
    "check": "astro check",
    "validate": "node scripts/validate-content.mjs",
    "check:links": "node scripts/check-links.mjs",
    "check:size": "node scripts/size-report.mjs",
    "test": "vitest run"
  }
}
```

| 命令 | 期望 |
| --- | --- |
| `pnpm check` | 0 error |
| `pnpm build` | 构建成功，输出 6 个知识页 + 首页 + license + 404 |
| `pnpm validate` | 0 error，C 级页面数 = 0 |
| `pnpm check:links` | 无死链 |
| `pnpm check:size` | 单页 HTML >80KB 仅警告（KaTeX HTML 计入，pagefind 不计） |
| 站内搜索 | 搜「平方根」命中样例页 |
| Lighthouse（移动端） | Performance ≥ 95，SEO ≥ 100 |

---

## 9. 任务清单（可勾选执行）

> 执行顺序即依赖顺序。每项完成后必须跑「验收」。先完成 T0–T4 打通最小链路，再铺开。

- [ ] **T0 · 初始化**：`package.json`（§8.3 scripts、engines≥22）、`.nvmrc`（22）、`astro.config.mjs`（`site`、`output:'static'`、mdx/sitemap 集成、`@tailwindcss/vite`、remark-math + rehype-slug + section-cards + rehype-katex + autolink 插件顺序）、`tsconfig.json`、安装 §2 白名单依赖。
  - 验收：`pnpm install && pnpm check` 通过。
- [ ] **T1 · 内容模型**：`src/content.config.ts`（§4.1 全部 6 集合）、`src/data/concepts.yaml`、`taxonomy.yaml`（按课标草稿 v0.2 落库）、`redirects.json`（`[]`）、`src/utils/{grade,curriculum,slug}.mjs`。
  - 验收：删掉任一必填字段，`pnpm build` 报错，随后恢复。
- [ ] **T2 · 基础布局**：`BaseLayout.astro`（§13.1 head 全部标签 + `import 'katex/dist/katex.min.css'` + Pagefind UI 懒加载占位）、`global.css`（§6 Tailwind 4 三件套 + 中文排版 + 打印样式）。
  - 验收：`pnpm dev` 首页可访问，KaTeX 字体请求为同源 `/_astro/`。
- [ ] **T3 · 组件**：实现 §5.3 的 14 个组件（先做 PrerequisiteCard / ExamplePair / PitfallList / FaqBlock / CompareTable）。
  - 验收：在样例页中全部渲染正常。
- [ ] **T4 · 最小链路**：`KnowledgePage.astro` 按 §5.2 装配 + section-cards 插件 + §7.1 样例。
  - 验收：`/def/pingfanggen-vs-suanshupingfanggen` 可访问，KaTeX 正常，定义段有卡片样式，打印单栏，正文与卡片无重复内容。
- [ ] **T5 · 全部路由与 6 样例**：6 个 `[slug].astro`（§5.1 写法 + status 过滤）、`404.astro`、`index.astro`（六分类与页面列表）、创建 §7.2–§7.6 五个样例。
  - 验收：6 个路由各生成 1 页；`pnpm preview` 逐页可访问。
- [ ] **T6 · JSON-LD**：`utils/jsonld.ts` + 各页注入（§5.4）。
  - 验收：Rich Results Test 验证 def 页 FAQPage 无错。
- [ ] **T7 · 内链引擎**：`plugins/autolink.mjs`（§5.5）。
  - 验收：def 页出现指向其他概念页的内链，同页 ≤ 8 条，`.katex` 节点内不被替换。
- [ ] **T8 · GEO 文件**：`public/robots.txt`、`scripts/geo-files.mjs`（llms.txt / llms-full.txt 从 MDX 源生成 / _redirects）。
  - 验收：`dist/` 中文件齐全；llms-full.txt 中公式仍为 `$...$` 文本；无重复 URL。
- [ ] **T9 · 校验脚本**：`validate-content.mjs` + `size-report.mjs`，实现 §8.1 全部 16 条。
  - 验收：`pnpm validate` 输出分级报表，C 级 = 0；故意制造正文重复 h2 时报错。
- [ ] **T10 · 死链检查**：`check-links.mjs`。验收：`pnpm check:links` 通过。
- [ ] **T11 · 站内搜索**：pagefind 串联构建 + UI 懒加载。验收：搜「平方根」命中。
- [ ] **T12 · 质量门禁**：打印样式复核、性能预算。验收：Lighthouse Performance ≥ 95；`check:size` 出报表。
- [ ] **T13 · CI**：`.github/workflows/ci.yml` 依次 `pnpm check` → `build` → `validate` → `check:links` → `test`，失败即阻断。
  - 验收：故意提交一个 C 级页面，CI 失败。
- [ ] **T14 · 部署**：按 §13 配置 Cloudflare Pages。验收：线上 6 样例 + robots/llms 可访问。
- [ ] **T15 · 可选增强**（§16：CiteBlock / glossary-index / changelog / version / 移动 TOC）。
- [ ] **T16 · 部署后验证**（§13.6）。
- [ ] **T17 · 前置概念与课标**：concepts.yaml 补 prereq/curriculum；前置区块；§8.1 规则 14/15。
  - 验收：textbook 缺 curriculum 报错；前置区块正确渲染。
- [ ] **T18 · 许可声明**：`/license` 页、页脚、llms.txt 顶部 CC BY 说明（§15）。
  - 验收：`/license` 可访问。

---

## 10. Definition of Done

- [ ] §8.3 全部命令通过；
- [ ] 6 类路由可访问，`status: draft` 不进生产构建、dev 可见；
- [ ] 每个已发布页面含：summary 首段、前提、正例、至少 1 个反例、易错点、3–5 条 FAQ、出处；
- [ ] 结构化区块与正文零重复（§4.5）；
- [ ] JSON-LD 通过 Rich Results Test；打印样式可用；
- [ ] 无客户端 JS 框架、无第三方统计脚本（CF Web Analytics 除外）、无 cookie；
- [ ] README 写明「如何新增一个知识页」（5 步以内）。

---

## 11. 编码守则与禁止事项

**必须**

- 所有面向用户文案使用简体中文；代码注释可用中文。
- 组件 props 用 TypeScript 类型标注；`src/utils/*.mjs` 用 JSDoc 标注类型。
- 提交前跑 §8.3 命令。
- 构建期能做的事（公式、Schema、内链、sitemap、llms）绝不放运行时。
- 站内链接 `target="_self"`；仅第三方史料等外部链接用 `target="_blank" rel="noopener noreferrer"`。
- 核心内容构建期静态产出；运行时 JS 仅限搜索 UI 与 FAQ/Story 折叠。

**禁止**

- 引入 React/Vue/Svelte/Nuxt/Next；添加服务端 API、数据库、账号体系；
- 使用图片渲染公式；用 div 模拟表格；添加弹窗、cookie 横幅、强制登录；
- 使用 GA 等含 cookie 的统计；批量生成内容页；
- 内联 base64 图片（图片放 `public/img/libremath/` 同源文件）；从第三方 CDN 加载图片或字体；
- 使用 MathSolver 结构化数据；依赖 Astro `redirects` 配置做 301（走生成的 `_redirects`，见 §5.7）；
- 用运行时 JS 修改核心内容；
- 本期恢复任何 matrix / 跨站导流 / UTM 代码（§12 预留）。

---

## 12. 后续扩展预留（本次不实现）

- 引擎 A：`/calc/{slug}` 计算器矩阵 + 结果永久页 `/s/...`；
- 跨站导流：matrix 字段与 CrossLinkCard（worksheets / geofigure 就绪后恢复，需先确定域名与 URL 规范）；
- 机器可读端点：`/{type}/{slug}.json`、`/knowledge.jsonl`、`/graph.json`（数据源为 priorConcepts，无需另建图谱文件）、`/openapi.json`；
- `/story` 索引页、数学史时间线聚合页；Service Worker 离线阅读（P3）。

> 设计保证：**内容文件本身就是数据源**，上述扩展只新增渲染目标，不重构内容。

---

## 13. Cloudflare Pages 部署细则

### 13.1 BaseLayout `<head>` 必备标签

```html
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{title} - libremath</title>
  <meta name="description" content={summary} />
  <link rel="canonical" href={`https://libremath.cn${pathname}`} />
  <meta name="robots" content="index,follow,max-image-preview:large" />
  <meta name="author" content={author} />
  <meta property="og:type" content="article" />
  <meta property="og:title" content={title} />
  <meta property="og:description" content={summary} />
  <meta property="og:url" content={`https://libremath.cn${pathname}`} />
  <meta property="og:locale" content="zh_CN" />
</head>
```

`description` 必须来自 summary；canonical 自引用绝对 URL；不加 `<meta name="generator">`。

### 13.2 `public/_headers` 完整示例

```nginx
/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=()

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/*.html
  Cache-Control: public, max-age=0, must-revalidate
```

`X-Frame-Options: DENY` 只限制他人嵌入本站。

### 13.3 项目配置

| 项 | 值 |
| --- | --- |
| Framework preset | Astro |
| Build command | `pnpm build`（已串联 geo-files 与 pagefind） |
| Build output directory | `dist` |
| Node | 环境变量 `NODE_VERSION=22` + 提交 `.nvmrc` |

必须提交 `pnpm-lock.yaml`；除 `NODE_VERSION` 外不需要环境变量或密钥；**不安装** `@astrojs/cloudflare`，不引入 Pages Functions / KV / D1 / R2。

### 13.4 `_redirects` / 404

- `dist/_redirects` 由 geo-files 从 `src/data/redirects.json` 生成，勿手改；语法 `/old-page /new-page 301`，上限约 2100 条；
- `404.astro` → `dist/404.html`，CF Pages 自动以 HTTP 404 返回；不要试图用 `_headers` 设状态码。

### 13.5 自定义域（最可能卡住，P0 并行处理）

1. 在国内注册商完成 `.cn` 实名，将 NS 改到 Cloudflare；
2. CF Pages 添加 `libremath.cn` 与 `www`，SSL 自动签发；
3. NS 生效需要等待，站点开发期间并行启动；
4. 兜底：先用 `libremath.pages.dev`，并注册 `.com` 备份。

### 13.6 部署后验证（T16）

- `curl -I https://libremath.cn/` 含 §13.2 安全头；
- `curl -I https://libremath.cn/no-such-page` 返回 404；
- `/llms.txt`、`/llms-full.txt`、`/sitemap-index.xml`、`/robots.txt` 均 200 且内容合法；
- 开启 Cloudflare Web Analytics（免费、无 cookie；不用 GA）；Bing Webmaster 提交 sitemap。

### 13.7 部署方式

Git 集成：`main` → 生产，其他分支 → 预览；备用 `wrangler pages deploy dist --project-name libremath`。

---

## 14. 概念前置与课标对齐

### 14.1 `priorConcepts` 与 `prerequisites` 的语义分界

- `priorConcepts`：学习本页**之前**应掌握的概念（知识图谱边），数据以 `concepts.yaml` 的 `prereq` 为准，frontmatter 同名字段用于补充；
- `prerequisites`：本页**结论成立的适用前提 / 边界**（如 $a \ne 0$、$\Delta \ge 0$）；
- 二者语义不同，不得混用；RelatedList 中前置概念分组展示。

### 14.2 `curriculum` 课标对齐

- 依据《义务教育数学课程标准（2022 年版）》，取值只有两级 `{领域}·{主题}`；字典文件 `src/data/taxonomy.yaml` 按课标草稿 v0.2 落库；
- textbook 页必填；def/theorem/formula 页建议标；glossary/story 按需；
- `src/utils/curriculum.mjs` 提供：合法值全集展开（由 domains 结构生成，含「综合与实践」）、`grade → stage` 映射、`validate(entry)`；
- 六三 / 五四学段换算只登记在字典（stages_wusi），本期页面 grade 按六三制；
- forbid 列表（2011 版主题名）在 CI 中作为拒绝值。

---

## 15. 许可证

| 对象 | 许可 | 要求 |
| --- | --- | --- |
| 站点内容（正文、结构化数据） | **CC BY 4.0** | 使用者署名 + 链接回原页 |
| 站点代码 | **MIT** | 保留版权声明 |

落地点：页脚声明 + `/license` 页（T18）；`llms.txt` 顶部写明许可与署名要求；`robots.txt` 不设内容限制；教材 / 教辅原文不得抄袭，史料引用注明出处；未来对外授权训练数据集另立商业条款。

---

## 16. 可选增强（T15，建议但非强制）

| 增强 | 内容 | 价值 |
| --- | --- | --- |
| `CiteBlock` | MetaBar 上方输出 GB/T 7714 文本引用 + BibTeX | 被引信号与 E-E-A-T |
| `/glossary-index` | 按拼音（`Intl.Collator('zh-CN')`，Node 自带 ICU，不加依赖）排序全部术语 | 抓取入口 + 内链枢纽 |
| `changelog` | frontmatter 可选 `changelog: [{date, note}]`，MetaBar 折叠 | 持续审校信号 |
| `version` | frontmatter 可选 `version`，重大修订配 301 | 版本治理 |
| 移动端 TOC | 折叠 / 展开，打印隐藏 | 移动体验 |
| `PrereqLinks` | 前置概念区块独立组件（不并入 RelatedList 时使用） | T17 可选实现 |
