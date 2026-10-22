# 上线清单（首次部署 · Cloudflare Pages）

生成时间：2026-10-01。对应内容规模：**194 页**（published 158 / review 36）。

---

## 一、已就绪 ✓（无需动作）

| 项 | 状态 | 说明 |
|---|---|---|
| 构建产物 | ✓ | `pnpm build` = astro build → geo-files → export-data → pagefind，一条命令出全 `dist/` |
| SEO 基础 | ✓ | canonical、`meta robots=index,follow`、Open Graph 全套（title/description/url/locale/site_name） |
| OG 图 | ✓ | `public/img/og-default.png`（1200×630，38KB，中文已验证渲染正常）+ SVG 源文件；BaseLayout 已注入 `og:image` 与 `twitter:card=summary_large_image`，绝对 URL 基于 `site` |
| sitemap | ✓ | `@astrojs/sitemap` → `/sitemap-index.xml` |
| robots.txt | ✓ | 已放行主流 AI 爬虫（GPTBot / ClaudeBot / PerplexityBot 等），指向 sitemap |
| AI 接口 | ✓ | `llms.txt` / `llms-full.txt`（geo-files 生成）、`libremath.json` / `libremath.csv`（export-data 生成） |
| 404 页 | ✓ | 列出全部分类入口 |
| about / license | ✓ | about 的覆盖数字改为动态计算（不会随内容增长过期） |
| 安全头 | ✓ | `_headers`：nosniff / DENY / Referrer-Policy / Permissions-Policy；`/_astro/*` 长缓存、HTML 不缓存 |
| 站内搜索 | ✓ | pagefind，生产模式懒加载，无第三方依赖 |
| 统计 | ✓（可选） | Cloudflare Web Analytics，无 cookie；不填 `PUBLIC_CF_BEACON_TOKEN` 则完全不输出 |

## 二、上线前需人工决定

1. **36 篇 `status: review` 是否随首版上线？**
   - 上线：全部改 `published`，重跑 `pnpm build`
   - 不上线：维持 review（不进构建产物，上线页面仍是 158 篇）
   - 建议：抽 5–8 篇人工复核（重点：新写的 36 篇），通过的改 published，其余留 review，不必等全部通过
2. **统计开关**：是否填 `PUBLIC_CF_BEACON_TOKEN`（不填也完全可运行）

## 三、部署步骤

当前仓库**没有 git 历史**，所以只有两条路：

### 方案 A：Direct Upload（最快，今天可上线）

```bash
npm i -g wrangler
wrangler login
wrangler pages project create libremath --production-branch=main
pnpm build
wrangler pages deploy dist --project-name=libremath
```

然后 Cloudflare 控制台 → Pages 项目 → Custom domains → 绑 `libremath.cn`（与 `www`）。
前提：域名 DNS 已托管在 Cloudflare（若是，绑定是自动加 CNAME，几分钟生效）。

### 方案 B：Git 集成（一劳永逸，但前置是先建仓库）

1. `git init` + 首次提交 + 推 GitHub
2. CF Pages → Create project → Connect Git → 选仓库
3. 构建设置：
   - Framework preset: **Astro**
   - Build command: `pnpm build`（CF 会按 `packageManager` 字段自动用 pnpm@9）
   - Output directory: `dist`
   - 环境变量：`NODE_VERSION=22`（或 24），可选 `PUBLIC_CF_BEACON_TOKEN`
4. 绑定自定义域同上

> 方案 B 的第 1 步正是我们反复讨论的「建 git 仓库」。如果走 B，版本管理与部署一次解决；
> 如果坚持不建仓库，就走 A，但每次更新都要手动重新 deploy。

## 四、上线后验证（15 分钟）

- [ ] `https://libremath.cn/` 200，标题与搜索框正常
- [ ] `/sitemap-index.xml`、`/robots.txt`、`/llms.txt`、`/libremath.json` 均可访问
- [ ] 随机开 5 个内容页，源码里确认 `og:image` 是 `https://libremath.cn/img/og-default.png` 绝对地址
- [ ] 把首页与 2–3 个核心页投到 [OpenGraph 调试工具](https://www.opengraph.xyz) 或微信里发给自己，确认卡片出图
- [ ] 站内搜索可用（pagefind 索引随 deploy 一起上传）
- [ ] 访问一个不存在的路径，确认 404 页与分类入口
- [ ] PageSpeed Insights 移动端跑一次基线分（KaTeX CSS 内联较大，属预期）
- [ ] Google Search Console / Bing Webmaster 提交 sitemap（次日再看出索引情况）

## 五、遗留风险（已知、未解决）

1. **无版本管理**：194 篇内容 + 全部配置没有 git 历史。走方案 B 自动消解；走方案 A 则风险继续存在。
2. **`priorConcepts` 81% 为空**（157/194）：知识图谱与「前置缺失」提示大面积失效，
   可用 `concepts.yaml` 的 `prereq` 批量回填——建议作为上线后第一个内容工程任务。
3. **七年级页偏薄**（均 898 字，57% 不足 1000）：见 `docs/junior-audit.md` P0 清单。
4. **review 页与 published 页并存**：若选「部分上线」，注意后续改 status 时别漏。
