# LibreMath · K12 开源教辅（数学）

**定位**：K12 开源教辅——覆盖小学到高中、按课标与教材组织、内容以 CC BY 4.0 开放授权的数学教辅内容库。
人可读、可打印，AI 可引用，第三方可自由二次开发。

- 内容类型：概念辨析、定理推导、公式速查、思想方法、教材同步、术语中英对照、数学故事
- 开放授权：内容 CC BY 4.0，代码 MIT
- 技术栈：Astro 5 纯静态构建，KaTeX 构建期预渲染，frontmatter Zod 强校验，部署于 Cloudflare Pages

## 当前覆盖情况（K12 缺口看这里）

| 学段 | 已发布 | 素材总量 | 状态 |
| --- | --- | --- | --- |
| 小学（1–6 年级） | 6 | 175 | 素材多为占位符、未过校验，待重写 |
| 初中（7–9 年级） | 118 | 182 | 主力，可用 |
| 高中（10–12 年级） | 22 | 22 | 较薄，12 年级仅 3 篇 |

补齐顺序建议：先把小学素材重写为合格页面（量大且题库刚需），再补高中。

- 小学待写目录见 [`docs/primary-roadmap.md`](docs/primary-roadmap.md)（按人教版教材章节分三批）
- 注意：现有标着 `grade: 1–6` 的 175 篇素材**学段标注不可信**（其中混入了大量初高中选题），
  复用前必须逐篇重新核对学段，不能直接按 `grade` 认定是小学内容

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
pnpm validate       # 内容校验（16 条规则，C 级页面阻断）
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
5. `pnpm check && pnpm build && pnpm validate && pnpm check:links` 全绿后再提交；
   确认无误把 `status` 改为 `published`（生产构建只发布 published）。

## 内容类型与路由

| 集合 | 路由 | 说明 |
| --- | --- | --- |
| def | `/def/{slug}` | 概念辨析 |
| theorem | `/theorem/{slug}` | 定理推导 |
| formula | `/formula/{slug}` | 公式速查（FormulaBlock） |
| textbook | `/textbook/{slug}` | 教材同步（textbook + curriculum 必填） |
| story | `/story/{slug}` | 数学故事（sources + claim_type 必填） |

## 部署（Cloudflare Pages）

- Framework preset：Astro；Build command：`pnpm build`；Output：`dist`
- 环境变量 `NODE_VERSION=22`；无需其他密钥，不安装 `@astrojs/cloudflare`
- `public/_headers` 提供安全头与缓存策略；`dist/_redirects` 由构建生成
- 构建产物含 robots.txt / llms.txt / llms-full.txt / sitemap-index.xml

## 许可

内容 CC BY 4.0，代码 MIT，详见 `/license`。
