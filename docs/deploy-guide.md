# LibreMath 部署教程（详细版）

更新时间：2026-11-18。对应内容规模：**1,115 个 HTML 页面（1,016 篇 published）**，构建产物约 **123 MB**。

本教程面向首次部署与日常更新发布，涵盖三种部署方式：

- **方案 A：Cloudflare Pages 直接上传（推荐，最快）**
- **方案 B：Cloudflare Pages Git 集成（需要先处理一个本地依赖，见 §5）**
- **方案 C：传统 Linux 服务器 + Nginx 自托管**

> 静态站没有后端、没有数据库，部署的本质只有一件事：**把本地构建出的 `dist/` 目录放到任何能提供静态文件的地方。**

---

## 1. 项目形态与部署前提

| 项 | 说明 |
| --- | --- |
| 技术栈 | Astro 5 纯静态（`output: 'static'`），无服务端运行时 |
| 产物目录 | `dist/`（构建后生成，约 123 MB，1,115 个 HTML；2026-11-18 实测） |
| 正式域名 | `https://libremath.cn`（写死在 `astro.config.mjs` 的 `site`，**换域名必须改这里后重新构建**） |
| 内容发布机制 | frontmatter `status: published` 才进生产产物；`review` / `draft` 页面只在 `pnpm dev` 可见 |
| 站内搜索 | Pagefind，索引在构建期生成于 `dist/pagefind/`，无第三方服务 |
| 统计 | 51.La（已内置站点 ID，生产构建自动输出）；可选 Cloudflare Web Analytics |
| 版本管理 | Git 仓库，远程 `github.com/itopidea/libremath`；首次部署前先确认工作区干净、`dist/` 未被提交 |

---

## 2. 环境要求

### 2.1 运行时

| 工具 | 版本 | 说明 |
| --- | --- | --- |
| Node.js | **22**（≥22 均可） | 见 `.nvmrc`；建议用 nvm：`nvm use 22` |
| pnpm | **9.15.9** | 见 `packageManager` 字段，用 corepack 自动安装 |

启用 corepack（一次性）：

```bash
corepack enable
corepack prepare pnpm@9.15.9 --activate
pnpm -v   # 应输出 9.15.9
```

### 2.2 ⚠️ 关键：本地文件依赖 `@geofigure/astro`

`package.json` 中几何图形插件是一个**本地目录依赖**：

```json
"@geofigure/astro": "file:../geofigure-astro"
```

它解析到仓库的**兄弟目录** `../geofigure-astro`。本机构建正常是因为该目录已存在：

```
/home/itopidea/文档/
├── libremath/          ← 本站
└── geofigure-astro/    ← 本地插件包（必须存在）
```

**这直接决定部署方式：**

- 采用**方案 A（本地构建后上传 dist）**：无影响，依赖只在本机构建时需要。
- 采用**方案 B / GitHub Actions（云端拉代码构建）**：云端只有 `libremath` 一个仓库时会因找不到 `../geofigure-astro` 而 `pnpm install` 失败。必须先按 §5 处理。

### 2.3 环境变量（`.env` 与构建环境）

统计与配图变量可写在项目根目录的 `.env`（Astro 构建期读取）：

```bash
cp .env.example .env
```

题库同步脚本是独立 Node 进程，**不会自动读 `.env`**，需要在 shell 导出，或前置到命令。

| 变量 | 必需性 | 作用 | 注入方式 |
| --- | --- | --- | --- |
| `QBANK_APP_ID` / `QBANK_APP_SECRET` | 可选 | 从 club 题库拉取最新练习缓存；不配则沿用 `src/data/qbank-practice.json` | shell 环境 |
| `QBANK_API_BASE` | 可选 | 题库 API 地址，默认 `https://club.libremath.cn/api/v1` | shell 环境 |
| `QBANK_PER_CONCEPT` | 可选 | 每个概念同步题数，默认 5，范围 1–10 | shell 环境 |
| `GEOFIGURE_API_KEY` | 可选 | GeoFigure 服务密钥，用于按需生成新配图。**现有配图已全部缓存到 `public/geo/models/*.svg`，不配置也能离线构建本站。** | `.env` / shell |
| `GEOFIGURE_BASE_URL` | 可选 | GeoFigure 服务地址 | `.env` / shell |
| `PUBLIC_CF_BEACON_TOKEN` | 可选 | Cloudflare Web Analytics token；留空则不输出该统计 | `.env` |
| `PUBLIC_51LA_ID` | 可选 | 51.La 站点 ID，**代码已内置默认值 `LLV12Sod5nTbbc9i`，留空即使用默认值**；显式设为空字符串 `PUBLIC_51LA_ID=` 可关闭 | `.env` |
| `PUBLIC_51LA_CK` | 可选 | 51.la 的 ck，默认与 id 相同 | `.env` |

示例：

```bash
QBANK_APP_ID=xxx QBANK_APP_SECRET=yyy pnpm build:sync
```

> `.env.example` 目前只列统计变量；题库 / 配图变量可直接按上表注入。
> 所有统计脚本**只在生产构建中输出**（`astro dev` 本地预览不会加载任何统计）。

---

## 3. 本地构建（三种方案共同的第一步）

### 3.1 安装依赖

```bash
cd /home/itopidea/文档/libremath
pnpm install
```

> 若报错找不到 `../geofigure-astro`，确认 §2.2 的兄弟目录存在。

### 3.2 先过本地质量门禁（建议，不要省）

```bash
pnpm check          # astro check：TypeScript + 模板类型，0 errors
pnpm build          # 完整生产构建（见 3.3）
pnpm validate       # 内容校验：1,017 页 0 errors / 82 warnings（2026-11-18；存量告警不阻断）
pnpm check:katex    # 公式渲染检查，发现缺陷即失败
pnpm check:links    # dist 死链与锚点检查，应输出「✓ 无死链」
pnpm test           # 单元测试
pnpm check:size     # 单页体积报告，>80KB 仅警告不阻断
```

### 3.3 构建

```bash
pnpm build
```

该命令依次执行（已在 `package.json` 串联）：

1. `astro build` — 生成静态 HTML/CSS/JS 到 `dist/`
2. `node scripts/geo-files.mjs` — 生成 `dist/llms.txt`、`dist/llms-full.txt`、`dist/_redirects`
3. `node scripts/export-data.mjs` — 生成 `dist/libremath.json`、`dist/libremath.csv`、`dist/concept_index.json`、`dist/textbook-map.json`
4. `node scripts/build-review-packs.mjs` — 生成 `dist/fuxi/data/g{7,8,9}*.json` 复习卡数据
5. `pagefind --site dist` — 生成站内搜索索引 `dist/pagefind/`

题库缓存同步不再默认放进 `pnpm build`（避免外部接口波动影响构建可复现性）：日常直接用 `src/data/qbank-practice.json` 缓存；需要刷新时显式运行 `pnpm sync:qbank && pnpm build`，或使用 `pnpm build:sync`。未配置 `QBANK_APP_ID` / `QBANK_APP_SECRET` 或网络失败时，同步脚本会自动沿用旧缓存。

成功标志：结尾出现 `Finished in x.x seconds`，无报错退出。

### 3.4 构建后本地验证

```bash
pnpm preview                # 本地起生产预览（默认 http://localhost:4321）
```

另开终端抽查：

```bash
# 页面数量
find dist -name "*.html" | wc -l            # 当前应为 1,115（2026-11-18）

# 关键文件存在
ls dist/_headers dist/robots.txt dist/llms.txt dist/libremath.json \
   dist/concept_index.json dist/textbook-map.json dist/fuxi/data/g7.json \
   dist/sitemap-index.xml dist/pagefind/

# 统计代码已注入（生产构建应有输出，dev 模式无）
grep -o 'LA.init({id:"[^"]*"' dist/index.html
```

### 3.5 把 review 页转正式（按需）

新建内容的 `status` 默认是 `draft`，不进生产产物。人工复核通过后，将该 `.mdx` 文件 frontmatter 的 `status` 改为 `published`，然后**重新执行 §3.3 构建**，页数才会增加。

---

## 4. 方案 A：Cloudflare Pages 直接上传（推荐）

本地构建好 `dist/` 后直接推送，绕开云端构建的本地依赖问题。

### 4.1 安装并登录 wrangler

```bash
npm i -g wrangler
wrangler login          # 浏览器弹出授权，登录你的 Cloudflare 账号
```

### 4.2 创建 Pages 项目（仅首次）

```bash
wrangler pages project create libremath --production-branch=main
```

### 4.3 部署

```bash
cd /home/itopidea/文档/libremath
pnpm build                                    # 确保 dist 最新
wrangler pages deploy dist --project-name=libremath
```

命令结束会给出一个 `*.pages.dev` 的临时访问地址，打开确认。

### 4.4 绑定自定义域名

Cloudflare 控制台 → **Workers & Pages → libremath → 自定义域 → 设置**：

- 添加 `libremath.cn` 与 `www.libremath.cn`
- 前提：域名 DNS 已托管在 Cloudflare；绑定会自动加 CNAME，通常几分钟生效
- HTTPS 证书由 Cloudflare 自动签发与续期，无需操作

### 4.5 缓存与安全头（已内置，无需配置）

`public/_headers` 会随 dist 上传，Cloudflare Pages 原生识别：

- 全站：`X-Content-Type-Options: nosniff`、`X-Frame-Options: DENY`、`Referrer-Policy`、`Permissions-Policy`
- `/_astro/*`：一年强缓存（文件名带哈希，可安全 immutable）
- `*.html`：不缓存，每次回源校验（保证内容更新即时生效）

---

## 5. 方案 B：Cloudflare Pages Git 集成（一劳永逸，但需先处理依赖）

连接 Git 仓库后，每次 push 自动云端构建。但云端构建机会因 `file:../geofigure-astro` 失败，**必须先三选一解决依赖：**

### 5.1 解决本地依赖（三选一）

1. **vendoring（最简单、无需发 npm 包）**：把 `geofigure-astro` 整体拷进本站仓库，例如 `vendor/geofigure-astro/`，把 `package.json` 改为 `"@geofigure/astro": "file:./vendor/geofigure-astro"`，重新 `pnpm install` 更新 lockfile 后提交。
2. **monorepo**：把 `libremath` 与 `geofigure-astro` 放进同一个 Git 仓库的子目录（pnpm workspace），云端整体检出。
3. **发布为 npm 包**：把 `@geofigure/astro` 发布到 npm（可私有），`package.json` 改用版本号依赖。

> 处理前可先验证：把仓库拷到一台没有 `../geofigure-astro` 的机器执行 `pnpm install --frozen-lockfile`，能成功才说明方案有效。

### 5.2 仓库与推送

仓库已初始化并关联远程（`main` 跟踪 `origin/main`）：

```bash
cd /home/itopidea/文档/libremath
git remote -v      # origin  git@github.com:itopidea/libremath.git
git status         # 确认工作区干净；dist/ 与 .env 不应出现在待提交列表
git push           # 推送 main
```

> `.gitignore` 已忽略 `node_modules/`、`dist/`、`.astro/`、`.env*`（`.env.example` 除外。`.env` 含密钥，**切勿提交**）。

### 5.3 Cloudflare 连接 Git

控制台 → Workers & Pages → 创建 → Pages → 连接到 Git → 选仓库，构建设置：

| 配置项 | 值 |
| --- | --- |
| Framework preset | Astro |
| Build command | `pnpm build` |
| Build output directory | `dist` |
| 环境变量 | `NODE_VERSION=22`（或 24） |
| 环境变量（可选） | `PUBLIC_CF_BEACON_TOKEN=...`；51.la 无需配置（已内置） |
| 环境变量（可选，刷新题库） | `QBANK_APP_ID=...`、`QBANK_APP_SECRET=...` |
| 环境变量（如构建需要新图） | `GEOFIGURE_API_KEY=...`、`GEOFIGURE_BASE_URL=...` |

之后向 `main` 推送即自动部署；分支推送生成预览地址。自定义域绑定同 §4.4。

### 5.4 关于现有 GitHub Actions

`.github/workflows/ci.yml` 目前同样假设单仓库可独立构建，在 §5.1 完成前，该 CI 的 `pnpm install --frozen-lockfile` 会因本地依赖失败。采用方案 B 时一并处理即可。

---

## 6. 方案 C：Linux 服务器 + Nginx 自托管

适合使用自己的云服务器（阿里云/腾讯云等）。只传静态文件，不需要 Node 进程常驻。

### 6.1 本地打包产物

```bash
cd /home/itopidea/文档/libremath
pnpm build
tar -czf libremath-dist.tar.gz -C dist .
```

### 6.2 上传到服务器

```bash
# 本地执行；替换为你的服务器与目标目录
scp libremath-dist.tar.gz user@YOUR_SERVER_IP:/tmp/

# 登录服务器
ssh user@YOUR_SERVER_IP
sudo mkdir -p /var/www/libremath
sudo tar -xzf /tmp/libremath-dist.tar.gz -C /var/www/libremath
```

### 6.3 配置 Nginx

`/etc/nginx/conf.d/libremath.conf`（Nginx 不识别 Cloudflare 的 `_headers`，安全头在此等价配置）：

```nginx
server {
    listen 80;
    server_name libremath.cn www.libremath.cn;
    root /var/www/libremath;
    index index.html;

    # 字符集
    charset utf-8;

    # gzip 压缩（文本类资源）
    gzip on;
    gzip_types text/plain text/css application/javascript application/json
               image/svg+xml application/xml text/xml;
    gzip_min_length 1024;

    # Astro 输出为 /path/index.html 目录结构
    location / {
        try_files $uri $uri/ $uri.html /404.html;
    }

    # 带哈希的静态资源：一年强缓存
    location /_astro/ {
        expires 1y;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # HTML 不缓存，保证更新即时
    location ~* \.html$ {
        add_header Cache-Control "public, max-age=0, must-revalidate";
    }

    # 全站安全头（等价 public/_headers）
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=()" always;

    # 静态资源直接由 sendfile 发送
    sendfile on;
    client_max_body_size 10m;
}
```

启用并重载：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

### 6.4 配置 HTTPS（推荐 certbot 免费证书）

```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d libremath.cn -d www.libremath.cn
# 按提示选择「自动跳转 HTTPS」；证书自动续期由 certbot.timer 完成
sudo systemctl status certbot.timer
```

### 6.5 更新（自托管日常发布）

```bash
# 本地
pnpm build && tar -czf libremath-dist.tar.gz -C dist .
scp libremath-dist.tar.gz user@SERVER:/tmp/

# 服务器（原子替换：解压到新目录再切换软链，可快速回滚）
ssh user@SERVER '
  set -e
  REL=/var/www/releases/$(date +%Y%m%d-%H%M%S)
  mkdir -p $REL && tar -xzf /tmp/libremath-dist.tar.gz -C $REL
  ln -sfn $REL /var/www/libremath
  '
# 将 Nginx root 指向 /var/www/libremath 软链即可，无需 reload（文件路径不变）
```

---

## 7. 上线后验证清单（约 15 分钟）

- [ ] `https://libremath.cn/` 返回 200，首页标题、导航、搜索框正常
- [ ] 随机开 5 个内容页，排版、公式（KaTeX）、几何配图（SVG）正常
- [ ] 抽查最新批次：`/textbook/edition/qingdao/qishang/`、`/textbook/edition/huashida/jiuxia/` 与任一对应章节页
- [ ] 知识页题库区：`/def/bai-fen-shu-de-yi-yi/` 底部「相关练习」显示题目与选项，答案按钮指向 club
- [ ] 站内搜索：搜一个词（如「角」），Pagefind 能出结果
- [ ] 查看网页源码，`</head>` 前有 51.la 两段脚本（`LA_COLLECT` 与 `LA.init`）
- [ ] 登录 [51.la 后台](https://www.51.la/) 确认收到访问数据（可能有数分钟延迟）
- [ ] `/sitemap-index.xml`、`/robots.txt`、`/llms.txt`、`/llms-full.txt`、`/libremath.json` 均可访问
- [ ] 源码中 `og:image` 为 `https://libremath.cn/img/og-default.png` 绝对地址
- [ ] 把首页链接发到微信/用 [OpenGraph 调试](https://www.opengraph.xyz) 确认分享卡片出图
- [ ] 访问一个不存在的路径，确认 404 页与分类入口正常
- [ ] 响应安全头：`curl -I https://libremath.cn/ | grep -iE 'x-frame|nosniff|referrer|permissions'`
- [ ] Google Search Console / Bing Webmaster 提交 `sitemap-index.xml`
- [ ] PageSpeed Insights 移动端跑一次基线（KaTeX CSS 内联较大属预期）

---

## 8. 日常更新发布流程（SOP）

```bash
# 1. 改内容/代码
# 2. 本地门禁
pnpm check && pnpm build && pnpm validate && pnpm check:katex && pnpm check:links && pnpm test
# 3. review 页确认无误后把 status 改为 published，再重新 build
# 4. 部署（按所选方案之一）
wrangler pages deploy dist --project-name=libremath     # 方案 A
# git commit && git push                                 # 方案 B
# scp + 软链切换                                         # 方案 C
# 5. 按 §7 抽查线上
```

更新 `.mdx` 后别忘了更新其 frontmatter 的 `updated: YYYY-MM-DD`。

---

## 9. 回滚

| 部署方式 | 回滚手段 |
| --- | --- |
| Cloudflare Pages（A/B） | 控制台 → 项目 → Deployments → 选历史部署 → **Rollback to this deployment**，秒级生效 |
| Nginx 自托管（软链方案） | `ln -sfn /var/www/releases/<上一个时间戳目录> /var/www/libremath` |
| 紧急下线单页 | 把该页 frontmatter `status` 改为 `review`/`draft`，重新构建部署（该页立即从产物消失） |

> 仓库已有 Git 历史；内容层面优先用 `git revert` 回滚，紧急下线仍按上表改 `status` 后重建。

---

## 10. 常见问题排错

| 现象 | 原因与处理 |
| --- | --- |
| `pnpm install` 报 `ERR_PNPM_NO_MATCHING_VERSION` 或找不到 `../geofigure-astro` | 本地插件目录缺失。确认 `../geofigure-astro` 存在；云端构建见 §5 |
| 构建内存溢出（JS heap out of memory） | build 已带 `--max-old-space-size=3072`；机器内存过小则在更大内存机器构建，或加大该值 |
| 页面上几何位置空白、图不显示 | 对应 SVG 未缓存。检查 `public/geo/models/<slug>.svg` 是否存在；`<GeoFigure slug="...">` 的 slug 需与文件名一致。缺失时配好 `GEOFIGURE_API_KEY` 拉取，或手工补 SVG |
| 统计没数据 | 统计只在 `pnpm build` 产物中输出，`dev` 看不到；确认线上源码有 `LA.init`；51.la 后台有数分钟延迟 |
| 部署后内容没更新 | HTML 不缓存但 CDN 边缘可能有延迟；Cloudflare 可在控制台 Purge Everything；确认本机重新 `pnpm build` 后再传 |
| 换域名后 canonical / OG / sitemap 仍旧地址 | `site` 写死在 `astro.config.mjs`，改域名后必须修改并**整站重新构建** |
| `wrangler pages deploy` 上传很慢/中断 | dist 约 123 MB，检查网络；可用 `wrangler pages deploy dist --project-name=libremath --commit-dirty=true` 重试 |
| 知识页「相关练习」不显示 | 该页 slug 未命中题库，或 `src/data/qbank-practice.json` 过期；配置 `QBANK_APP_ID` / `QBANK_APP_SECRET` 后执行 `pnpm sync:qbank`（独立脚本不读 `.env`，需 shell 导出） |
| 中文路径或 404 | Astro 使用拼音 slug，无中文 URL；确认 Nginx `charset utf-8` 与 `try_files` 配置正确 |

---

## 11. 已知遗留事项（不阻断上线）

1. **Git 集成未启用**：仓库已在 `github.com/itopidea/libremath`，但云端构建仍受 `file:../geofigure-astro` 本地依赖限制；当前发布走 Direct Upload（方案 A）。
2. **validate 存量警告 82 条**（2026-11-18：规则 31 术语认领 73 条、规则 32 `pattern` 集合 1 条、跨年级对应 8 条），`0 errors`，不影响构建。
3. **1 页 review**：`textbook/renjiao-sishang-jia-fa-mo-xing-he-cheng-fa-mo-xing`，转 published 后构建 HTML 会多 1 页（1,115 → 1,116）。
4. **历史内容工程项**：670 页 `priorConcepts` 为空（textbook 367、theorem 55、formula 54、def 194），几何配图未全覆盖，16 条小学奥数概念仍挂在未建的 `pattern` 集合；建议按册分批补齐。
