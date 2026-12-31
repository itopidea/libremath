# LibreMath · K12 开源教辅（数学）

**定位**：K12 开源教辅——覆盖小学到高中、按课标与教材组织、内容以 CC BY 4.0 开放授权的数学教辅内容库。
人可读、可打印，AI 可引用，第三方可自由二次开发。

- 内容类型：概念辨析、定理推导、公式速查、教材同步、解题模型、经典题与一题多解、思想方法、应用场景、数学故事、家长 / 学生 / 教师导读
- 开放授权：内容 CC BY 4.0，代码 MIT
- 技术栈：Astro 5 纯静态构建，KaTeX 构建期预渲染，frontmatter Zod 强校验；命中题库的知识页挂最多 5 道相关练习，部署于 Cloudflare Pages（Direct Upload）

## 当前覆盖情况（K12 缺口看这里）

全站 1,017 页内容，1,016 页 `status: published`（生产构建只发布 published）、1 页 review。按学段实测（2026-11-18）：

| 学段 | 已发布 | 其中教材同步页 | 状态 |
| --- | --- | --- | --- |
| 小学（1–6 年级） | 416 | 166 | 人教版 12 册 + 北师大版 9 册整册上线（该学段共 167 章，1 章仍在 review）；教材页 `concepts` 能链到已发布页面的占 73.2%，1–2 年级断档最明显（见审查报告 1.1） |
| 初中（7–9 年级） | 449 | 190 | 主力，可用；人教 / 北师大 / 苏科 / 浙教 / 青岛 / 华师大 六版本初中 6/6 册齐（36 册 190 章） |
| 高中（10–12 年级） | 125 | 18 | 人教 A 版必修 2 册 + 选择性必修 3 册共 18 页齐；model 7 页、problem 4 页且全在 11 年级，10 / 12 年级仍为 0；北师大版高中 0 册 |
| 未标年级（guide / idea） | 26 | 0 | 家长 / 学生 / 教师导读与思想方法 |

教材同步共 507 个章节页（12 个版本 90 册），已发布 506 页（1 页 review），与 `src/data/textbook-map.yaml` 总账逐条对账（校验规则 21/22）。

当前价值最高的三块空白（按 ROI，详见 [`docs/content-gap-audit-20261102.md`](docs/content-gap-audit-20261102.md) 1.1/2.2/2.5；该报告是 879 页时的快照，现状以本表为准）：**小学低年级概念页**（1–2 年级仍有 31 个术语未解析到页面）、**北师大版高中整学段**（0 册）、**高中应用层**（model 7 + problem 4，10 / 12 年级为 0）。

- 小学教材同步已按 [`docs/primary-roadmap.md`](docs/primary-roadmap.md) 的三批目录执行完毕，该文档现留作历史依据与选题原则。
- 沿用提醒：小学目录当初是**按人教版实际章节重列**的，不沿用历史素材的 `grade` 值——旧素材里
  「全等三角形 vs 相似三角形」「反比例函数 vs 一次函数」这类初中内容被错标过 5–6 年级。
  复用任何 `grade: 1–6` 的老素材前，必须逐篇重新核对学段。

## 环境

- Node ≥ 22（见 `.nvmrc`）
- pnpm 9（`corepack enable` 后自动可用）
- 同级目录 `../geofigure-astro`（`@geofigure/astro` 是 `file:` 本地依赖，缺了装不上）

构建**不需要任何密钥**：题库读 `src/data/qbank-practice.json` 缓存，动态演示读 `src/data/fjq-demos.json` 缓存，配图读 `public/geo/models/*.svg` 缓存。需要刷新时再在构建环境注入（均可选；题库脚本不自动读 `.env`，需 shell 导出）：

| 变量 | 用途 |
| --- | --- |
| `QBANK_APP_ID` / `QBANK_APP_SECRET` | 从 `club.libremath.cn` 拉取最新题目缓存 |
| `GEOFIGURE_API_KEY` / `GEOFIGURE_BASE_URL` | 按需生成新配图 |
| `PUBLIC_CF_BEACON_TOKEN` / `PUBLIC_51LA_ID` | 访问统计（不配则不启用 / 用内置默认值） |

## 常用命令

```bash
pnpm install        # 安装依赖
pnpm dev            # 本地开发（draft/review 页面可见）
pnpm build          # astro build → GEO 文件 → 导出数据 → 审校包 → pagefind 索引
pnpm build:sync     # 先刷新题库缓存再构建（等价于 pnpm sync:qbank && pnpm build）
pnpm sync:qbank     # 单独刷新题库缓存（缺 QBANK_APP_ID / QBANK_APP_SECRET 或网络失败时沿用缓存）
pnpm sync:fjq       # 单独刷新 fjq.org 动态演示目录缓存（契约校验通过才覆盖，失败保留旧缓存）
pnpm check:fjq      # 校验 fjq 动态演示目录契约（概念 id / 章节 slug / 8 类方法 / 封面）
pnpm preview        # 预览构建产物
pnpm check          # astro check：TypeScript + 模板类型
pnpm validate       # 内容校验（35 条规则，C 级页面阻断）
pnpm check:katex    # 全站公式真实渲染检查（发现红字/裸源码级缺陷即阻断）
pnpm content:ci     # Entropy 跨页概念审计（需 ../entropy 与 PHP 8.4；新增 major 阻断）
pnpm check:links    # dist 死链与锚点检查
pnpm check:size     # 单页 HTML 体积报告（>80KB 警告）
pnpm test           # vitest
```

## 如何新增一个知识页（5 步）

1. 在 `src/content/{def|theorem|formula|textbook|story|model|idea|application|problem}/` 下新建 `<slug>.mdx`，
   slug 用小写拼音加连字符（如 `er-ci-gen-shi.mdx`），且与 frontmatter 的 `slug` 完全一致。
2. 复制任一同类样例页的 frontmatter，**必填**：title / summary / prerequisites(≥1) /
   pitfalls(≥1) / examples.positive+negative(各≥1) / faq(3–5) / author / reviewer / updated；
   结构化区块只写在 frontmatter，正文不得再写同名 h2（校验会拦截，见 Dev Spec §4.5）。
3. 正文写 `## 定义`（def 必填，自动渲染成卡片）、对比用真 Markdown 表格、推导自由叙述；
   公式一律用 `$...$` / `$$...$$`，禁止图片公式。
4. `curriculum` 只能填 `taxonomy.yaml` 字典中的「领域·主题」；教材 evidence 必须含审定年份。
5. `pnpm check && pnpm build && pnpm validate && pnpm check:katex && pnpm check:links` 全绿后再提交；
   涉及概念或前置关系时再跑 `pnpm content:ci`（需同级 `entropy` 仓库）；
   确认无误把 `status` 改为 `published`（生产构建只发布 published）。

## 内容类型与路由

`src/content.config.ts` 定义 10 个集合（页数按 2026-11-18 实测）：

| 集合 | 路由 | 页数 | 说明 |
| --- | --- | --- | --- |
| def | `/def/{slug}` | 327 | 概念辨析 |
| theorem | `/theorem/{slug}` | 56 | 定理推导 |
| formula | `/formula/{slug}` | 54 | 公式速查（FormulaBlock） |
| textbook | `/textbook/{slug}` | 375 | 教材同步（textbook + curriculum 必填） |
| story | `/story/{slug}` | 50 | 数学故事（sources + claim_type 必填） |
| model | `/model/{slug}` | 103 | 解题模型 |
| idea | `/idea/{slug}` | 19 | 思想方法 |
| application | `/application/{slug}` | 14 | 应用场景 |
| problem | `/problem/{slug}` | 12 | 经典题与一题多解 |
| guide | `/guide/{slug}` | 7 | 家长 / 学生 / 教师 / 学段导读 |

命中题库的知识页（def / theorem / formula / model / idea）正文底部自动附最多 5 道相关练习；答案与解析保留在 club 站点。

## 开放数据文件（第三方接入契约）

`pnpm build` 在 `dist/` 根目录生成以下文件，均可用 `https://libremath.cn/<文件名>` 直接取用：

| 文件 | 内容 | 用途 |
| --- | --- | --- |
| `manifest.json` | `schemaVersion` / `contentVersion` / 各文件 sha256 与字节数 | 判断结构是否变化、是否需要重新拉取、校验下载完整性 |
| `libremath.json` | 全量：entries + concept_index + textbook_map + redirects + changelog | 一次拉全 |
| `concept_index.json` | 956 个规范概念（稳定 id / slug / 别名 / prerequisites / related / methods / examples / misconceptions） | 概念词典、薄弱点诊断 |
| `textbook-map.json` | 90 册 → 507 章，含 `concept_slugs`、`concept_ids`、`anchors`、章节 `methods` 与跨版本 `counterparts` | 按教材章节组织内容 |
| `gaps.json` | 已登记但未建页的概念清单，按被章节引用数排序 | 决定下一篇补什么 |
| `search-index.json` | 轻量前端搜索索引（title / url / summary / grade / type / concepts / aliases / tags） | 站外即时搜索 |
| `libremath.csv` | type / grade / title / url / summary 清单 | 表格类工具快速浏览 |
| `llms.txt` / `llms-full.txt` | 面向 AI 的目录与全文 | RAG 与引用 |

字段约定（接入方最容易踩的两点）：

- **`volume` 不是全局唯一**：`qishang` 等 15 个册次 id 在不同版本重复，请以 `volume_key`（形如 `renjiao/qishang`）作主键，或使用 `edition_slug` + `volume` 复合键。
- **`chapters[].concepts` 是概念名，`concept_slugs` 才是主键**：名 → slug 已由本站完成映射（含别名）。尚未建页的概念只出现在 `concepts` 里、不会出现在 `concept_slugs` 中，可在 `gaps.json` 查看缺口与优先级。
- 所有结构化文件都带 `schemaVersion`（当前 `1.5`）与 `contentVersion`（内容日期）；`schemaVersion` 递增表示字段有不兼容变更。概念主键用 `concept_index[].id`（落盘在 `concepts.yaml`，改名不变）；`examples` / `misconceptions` 的 `source` 标明聚合来源页面。
- `page`（教材起止页）与 `reviewedAt`（复核日期）是数据源可选字段：`textbook-map.yaml` 章节可填 `page: { from, to }`，页面 frontmatter 可填 `reviewedAt: YYYY-MM-DD`；未登记时导出为 `null`，不伪造。

## 部署（Cloudflare Pages）

- 当前走 **Direct Upload**：本地 `pnpm build` 后 `wrangler pages deploy dist --project-name=libremath`
- 不走 Git 集成：`@geofigure/astro` 是 `file:../geofigure-astro` 本地依赖，云端只拉本站仓库会在 `pnpm install` 失败；要切换 Git 集成需先把该插件发包或 vendor 进仓库
- 环境变量 `NODE_VERSION=22`；无需其他密钥（题库与配图均有缓存，见上）
- `public/_headers` 提供安全头与缓存策略；`dist/_redirects` 由构建生成
- 构建产物含 robots.txt / llms.txt / llms-full.txt / sitemap-index.xml

## 许可

内容 CC BY 4.0，代码 MIT，详见 `/license`。
