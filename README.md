# LibreMath · K12 开源教辅（数学）

**定位**：K12 开源教辅——覆盖小学到高中、按课标与教材组织、内容以 CC BY 4.0 开放授权的数学教辅内容库。
人可读、可打印，AI 可引用，第三方可自由二次开发。

- 内容类型：概念辨析、定理推导、公式速查、思想方法、教材同步、术语中英对照、数学故事
- 开放授权：内容 CC BY 4.0，代码 MIT
- 技术栈：Astro 5 纯静态构建，KaTeX 构建期预渲染，frontmatter Zod 强校验，部署于 Cloudflare Pages

## 当前覆盖情况（K12 缺口看这里）

全站 864 页内容，863 页 `status: published`（生产构建只发布 published）、1 页 review。按学段实测：

| 学段 | 已发布 | 其中教材同步页 | 状态 |
| --- | --- | --- | --- |
| 小学（1–6 年级） | 342 | 166 | 人教版 12 册 + 北师大版 9 册整册上线（该学段共 167 章，1 章仍在 review）；缺口在概念层——章节页引用的概念约半数还没有知识页（见审查报告 2.1） |
| 初中（7–9 年级） | 381 | 130 | 主力，可用；人教 / 北师大 / 苏科 / 浙教 四版本初中 6/6 册齐 |
| 高中（10–12 年级） | 140 | 18 | 人教 A 版必修 2 册 + 选择性必修 3 册共 18 页齐；model（0 页于 10/12 年级）与 problem 层最薄 |

教材同步共 315 个章节页（5 个版本 50 册），与 `src/data/textbook-map.yaml` 总账逐条对账（校验规则 21/22）。

当前价值最高的三块空白（按 ROI，详见 [`docs/content-audit-20261024.md`](docs/content-audit-20261024.md) 2.1/2.3/2.4）：**小学概念页**（先补 entropy 判 major 的 7 条）、**北师大版高中整学段**、**高中建模与一题多解**。

- 小学教材同步已按 [`docs/primary-roadmap.md`](docs/primary-roadmap.md) 的三批目录执行完毕，该文档现留作历史依据与选题原则。
- 沿用提醒：小学目录当初是**按人教版实际章节重列**的，不沿用历史素材的 `grade` 值——旧素材里
  「全等三角形 vs 相似三角形」「反比例函数 vs 一次函数」这类初中内容被错标过 5–6 年级。
  复用任何 `grade: 1–6` 的老素材前，必须逐篇重新核对学段。

## 环境

- Node ≥ 22（见 `.nvmrc`）
- pnpm 9（`corepack enable` 后自动可用）

## 常用命令

```bash
pnpm install        # 安装依赖
pnpm dev            # 本地开发（draft/review 页面可见）
pnpm build          # astro build → GEO 文件 → pagefind 索引
pnpm preview        # 预览构建产物
pnpm check          # astro check：TypeScript + 模板类型
pnpm validate       # 内容校验（33 条规则，C 级页面阻断）
pnpm check:katex    # 全站公式真实渲染检查（发现红字/裸源码级缺陷即阻断）
pnpm content:ci     # Entropy 跨页概念审计（需 ../entropy 与 PHP 8.4；新增 major 阻断）
pnpm check:links    # dist 死链与锚点检查
pnpm check:size     # 单页 HTML 体积报告（>80KB 警告）
pnpm test           # vitest
```

## 如何新增一个知识页（5 步）

1. 在 `src/content/{def|theorem|formula|textbook|story}/` 下新建 `<slug>.mdx`，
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

`src/content.config.ts` 定义 10 个集合（页数按 2026-10-24 实测）：

| 集合 | 路由 | 页数 | 说明 |
| --- | --- | --- | --- |
| def | `/def/{slug}` | 252 | 概念辨析 |
| theorem | `/theorem/{slug}` | 56 | 定理推导 |
| formula | `/formula/{slug}` | 54 | 公式速查（FormulaBlock） |
| textbook | `/textbook/{slug}` | 315 | 教材同步（textbook + curriculum 必填） |
| story | `/story/{slug}` | 38 | 数学故事（sources + claim_type 必填） |
| model | `/model/{slug}` | 99 | 解题模型 |
| idea | `/idea/{slug}` | 19 | 思想方法 |
| application | `/application/{slug}` | 14 | 应用场景 |
| problem | `/problem/{slug}` | 10 | 经典题与一题多解 |
| guide | `/guide/{slug}` | 7 | 家长 / 学生 / 教师 / 学段导读 |

## 部署（Cloudflare Pages）

- Framework preset：Astro；Build command：`pnpm build`；Output：`dist`
- 环境变量 `NODE_VERSION=22`；无需其他密钥，不安装 `@astrojs/cloudflare`
- `public/_headers` 提供安全头与缓存策略；`dist/_redirects` 由构建生成
- 构建产物含 robots.txt / llms.txt / llms-full.txt / sitemap-index.xml

## 许可

内容 CC BY 4.0，代码 MIT，详见 `/license`。
