# geofigure.cn 改进方案（给 trae 的可执行任务卡）· v2

- 创建日期：2026-10-09
- 修订日期：2026-10-09（吸收 geofigure 技术侧评审意见，见 §6）
- 关联文档：`/home/itopidea/文档/geofigure/docs/geofigure-outreach/response-to-libremath-plan.md`
- 调研依据：实测访问 `https://www.geofigure.cn/`、`/api-docs`、`/models`、`/courseware/plaza`、`/courseware/embed/1bab4a3e1011`、`/api/v1/courseware/1bab4a3e1011`
- 源码核对：`/home/itopidea/文档/geofigure/{public/index.php, src/Solver/ConstraintSolver.php, src/Geometry/SvgRenderer.php}`
- 文档目的：把改进意见拆成 trae 可直接执行的任务卡，每张卡含现状/目标/动作/验收/依赖/执行指令

## v2 相对 v1 的修订摘要

| 修订点 | 原方案 | 修订后 | 依据 |
|---|---|---|---|
| G3 组件范围 | 出 `@geofigure/react` + `@geofigure/vue` + Astro + sign | 砍 React/Vue 包，保留 sign + Astro，文档补 iframe embed HTML 示例 | 维护两个前端框架包对 PHP 技术栈负担过重；iframe 包装组件仅 30 行，收益不匹配 |
| G4 技术路线 | 「复用 17 种约束求解器」 | 全新渲染管线，独立排期 | ConstraintSolver.php 仅处理 point/link + 几何约束（angle/rotate/angle_bisector），不含表达式解析/采样/坐标映射 |
| CORS 前置 | 未提及 | 新增第 0 阶段补 CORS + 限流 | 全仓库无 `Access-Control-Allow-Origin`，G2/G5 前端直调会被浏览器拦截 |
| G2 配额注明 | 未提 | recognize 示例需注明消耗调用方自己 Key 配额 | 文档透明度 |
| 模板数 | 23 | 21（代码注释 12+9） | geofigure 代码口径，以官方为准 |

---

## §0 如何使用本文档（给 trae 的元说明）

- 本文档面向 geofigure 平台方与接入方（libremath）两端。每张任务卡末尾「trae 执行指令」一节是 trae 看到即可直接动手的产出物清单。
- 优先级：P0 = 前置基础设施，P1 = 高（影响接入可行性），P2 = 中（影响能力覆盖与体验）。
- 卡片间依赖见「依赖」字段；无依赖的卡可并行。
- 凡涉及给 geofigure 提交的内容（issue、PR、草稿），trae 应产出完整可粘贴文本，不要只写大纲；先落 `docs/geofigure-outreach/Gx-issue.md` 待人工复核再外发。
- 凡涉及 libremath 本地接入的内容（组件、构建脚本），trae 应给出文件路径与代码骨架，不要只描述思路。
- 所有 API 路径、字段名以 geofigure 官方 `/api-docs` 为准；本方案路径来自 2026-10-09 实测，若官方更新需同步。

---

## §1 改进项总览

| ID | 标题 | 维度 | 优先级 | 依赖 | 受益方 |
|---|---|---|---|---|---|
| G0 | 补 CORS + 限流基础设施 | 基础设施 | P0 | 无 | 所有前端直调场景 |
| G1 | 发布 OpenAPI 规范文件 | API 设计 | P1 | 无 | 所有接入方 |
| G2 | 开放 playground 并补 JS/iframe 示例 | 文档质量 | P1 | G0、G1 | 所有接入方 |
| G3 | sign 端点 + Astro integration（裁剪版） | 开发者体验 | P1 | G1 | libremath 等静态站 |
| G4 | 函数图象与坐标系（全新渲染管线） | 能力覆盖 | P2 | 无 | 代数/函数章节 |
| G5 | render 公开端点（方案 A） | 配额/鉴权 | P2 | G0、G3 | 前端直调场景 |
| G6 | 构建时预渲染 + CDN 缓存官方指南 | 站点集成 | P2 | G3 | 静态站点 |

---

## §2 任务卡

### G0 补 CORS + 限流基础设施

| 字段 | 内容 |
|---|---|
| 优先级 | P0（前置） |
| 现状 | `public/index.php:53` 全局 `X-Frame-Options: SAMEORIGIN`，4285/4304 行 embed 路由已 `header_remove`；全仓库无任何 `Access-Control-Allow-Origin` 响应头；无通用 API 限流设施（仅有 `src/Auth/Throttle.php` 针对登录/鉴权）。 |
| 目标 | 为免 Key 公开端点配 CORS；为公开 API 配通用限流。 |
| 具体动作 | 1. 在 Router 出口层加一个 `cors` 中间件，对「白名单公开端点」（G5 方案 A 端点 + courseware embed）输出 `Access-Control-Allow-Origin: *`、`Access-Control-Allow-Methods: GET,POST,OPTIONS`、`Access-Control-Allow-Headers: Content-Type`，并对 `OPTIONS` 预检直接返回 204。<br>2. 不给需 Key 端点加 CORS，强制走服务端代理或签名 URL。<br>3. 基于 `src/Auth/Throttle.php` 抽出通用 `ApiRateLimiter`（按 IP+路由前缀，Redis 或文件计数），公开端点 30 req/min，超限 429 + `Retry-After`。 |
| 验收标准 | - [ ] `curl -i -H "Origin: https://libremath.test" https://www.geofigure.cn/api/v1/render/public` 响应含 `Access-Control-Allow-Origin: *`。<br>- [ ] `OPTIONS` 预检返回 204 且无 Key。<br>- [ ] 需 Key 端点（`/render`、`/recognize`）响应不含 ACAO 头。<br>- [ ] 单 IP 第 31 次请求返回 429 且含 `Retry-After`。 |
| 依赖 | 无 |
| trae 执行指令 | 起草 `src/Web/Middleware/CorsMiddleware.php` 与 `src/Auth/ApiRateLimiter.php` 骨架（含白名单端点配置数组），以及一段 issue 正文说明 CORS 缺失现状（引用 index.php:53 与 grep 结果）与限流必要性。 |

### G1 发布 OpenAPI 规范文件

| 字段 | 内容 |
|---|---|
| 优先级 | P1 |
| 现状 | geofigure 已是 RESTful（基址 `https://www.geofigure.cn`，前缀 `/api/v1/`，`X-API-Key` 鉴权，返回 `{ok,...}`），但无 `openapi.yaml`，客户端只能手抄字段名与类型。 |
| 目标 | 在 `/api-docs` 或仓库根提供 `openapi.yaml`（OpenAPI 3.1），覆盖全部公开端点，供代码生成与类型推导。 |
| 具体动作 | 1. 盘点 `/api-docs` 已披露的全部端点（至少含 `GET /models`、`GET /models/{slug}/figure`、`POST /recognize`、`POST /render`、`POST /generate-variant`、`GET /templates`、`GET /courseware/{code}`、`POST /sign`[待建]）。<br>2. 为每个端点补全 `parameters`、`requestBody`、`responses`、`components/schemas`。<br>3. `securitySchemes` 声明 `ApiKeyAuth`（`header: X-API-Key`）。<br>4. 标注计费：仅 `recognize` 标 `x-geofigure-billable: true`。<br>5. 文件挂在 `/openapi.yaml` 静态可访问，并在 `/api-docs` 顶部加下载入口。 |
| 验收标准 | - [ ] `/openapi.yaml` 可 GET，Content-Type `application/yaml`。<br>- [ ] `swagger-cli validate` 通过。<br>- [ ] `openapi-generator-cli` 据此生成 Node 客户端，类型无 `any`。<br>- [ ] `/api-docs` 页面出现「下载 OpenAPI 规范」按钮。 |
| 依赖 | 无 |
| trae 执行指令 | 产出 `openapi.yaml` 草稿（含上述 8 端点骨架 + `ApiKeyAuth` + 计费扩展字段），并起草一段提给 geofigure 的 issue 正文，说明动机（客户端类型推导、代码生成）与验收四条。 |

### G2 开放 playground 并补 JS/iframe 示例

| 字段 | 内容 |
|---|---|
| 优先级 | P1 |
| 现状 | `/admin/api-playground` 仅管理员可用；文档示例只有 curl + Python，缺 JS/Node 与 iframe 嵌入示例。 |
| 目标 | playground 对所有登录用户开放；文档补 JS（fetch）、Node（含 Key 安全放置）、iframe（courseware embed）三类示例。 |
| 具体动作 | 1. 把 playground 的访问门槛从「管理员」降为「已登录」。<br>2. 在 `/api-docs` 每个端点卡片下补「JavaScript」「Node」「iframe」三个 tab。<br>3. JS 示例用浏览器 fetch，明确标注「不要把 X-API-Key 写进前端，仅用免 Key 端点或限时签名 URL（G3）」；若示例调用 `recognize`，**注明该调用会消耗调用方自己账户的 API Key 配额**。<br>4. Node 示例把 Key 放 `process.env.GEOFIGURE_API_KEY`。<br>5. iframe 示例直接给 `<iframe src="https://www.geofigure.cn/courseware/embed/{code}" loading="lazy" sandbox="allow-scripts allow-same-origin">`。 |
| 验收标准 | - [ ] 普通登录账号可访问 playground 并发请求。<br>- [ ] 每个端点文档页有 JS/Node/iframe 三 tab。<br>- [ ] JS 示例不含硬编码 Key；调 `recognize` 的示例含配额消耗提示。<br>- [ ] iframe 示例可直接复制到任意 HTML 跑通。<br>- [ ] 跨域 fetch 在浏览器控制台无 CORS 报错（依赖 G0）。 |
| 依赖 | G0（CORS）、G1（playground 可复用 OpenAPI 元数据驱动表单） |
| trae 执行指令 | 起草 3 段标准示例代码（JS fetch 免 Key 端点并注明配额、Node 带 env Key、iframe embed 含 sandbox），以及一份 issue 正文，请求开放 playground 门槛并收录这三段示例。 |

### G3 sign 端点 + Astro integration（裁剪版）

| 字段 | 内容 |
|---|---|
| 优先级 | P1 |
| 现状 | 无 JS SDK、无组件库，接入方前端裸 fetch 易泄露 Key；静态站（libremath）无法安全地在浏览器调 `render`。v1 方案曾要求出 `@geofigure/react` + `@geofigure/vue` 两个 npm 包，geofigure 技术侧反馈维护负担过高，本版裁剪。 |
| 目标 | 提供（a）`POST /api/v1/sign` 限时签名 URL 机制；（b）`@geofigure/astro` integration 构建期预渲染。砍掉 React/Vue 包，改为文档给出 iframe embed 的 HTML 标准示例。 |
| 具体动作 | 1. 新增 `POST /api/v1/sign`：鉴权后接收 `{endpoint, payload, ttl}`，用 `HMAC-SHA256(serverSecret, endpoint|payload|exp)` 签发，返回 `{url, expires}`，TTL ≤ 10 min，仅限单个 payload，过期/篡改返回 401/403。<br>2. 公开端点层校验签名（比对 HMAC + exp 未过期 + payload 一致）。<br>3. 出 `@geofigure/astro` integration：构建期遍历 MDX 中 `<GeoFigure render="...">` 标记 → 调 `render` 取 SVG → 写 `public/geofigure/<hash>.svg` → 替换为 `<img>`，hash 算法用 `sha256(payload).slice(0,16)`，未变 payload 命中缓存不重请求 API。<br>4. 组件支持 `fallback`（SVG 静态）+ `interactive`（iframe）两态。<br>5. 文档补 iframe embed HTML 标准示例（30 行内），不另发 npm 包。 |
| 验收标准 | - [ ] `POST /api/v1/sign` 返回的 URL 过期后再调返回 401。<br>- [ ] 篡改 payload 后签名不匹配返回 403。<br>- [ ] `@geofigure/astro` 构建期生成的 SVG 在断网下仍可显示。<br>- [ ] 二次构建时未变 payload 不会重新请求 API（hash 命中）。<br>- [ ] integration 源码中不含任何硬编码 Key。 |
| 依赖 | G1（组件类型由 OpenAPI 生成） |
| trae 执行指令 | 起草三个产出物：（1）`POST /api/v1/sign` 端点规格（请求/响应/错误码 + HMAC 构造伪代码）；（2）Astro integration `src/integration.ts` 骨架（构建期拉 SVG 落盘 + sha256 hash 缓存逻辑）；（3）文档用的 iframe embed HTML 标准示例（含 sandbox、loading、错误兜底）。每份都要能直接落进对应仓库目录。 |

### G4 函数图象与坐标系（全新渲染管线）

| 字段 | 内容 |
|---|---|
| 优先级 | P2（新能力开发，独立排期） |
| 现状 | `GET /templates` 共 21 个模板（代码注释 12+9），无坐标系、无 y=f(x) 函数图象。v1 方案曾称「复用 17 种约束求解器」，**这是技术路线错误**：ConstraintSolver.php 仅处理 `composition(point/link + constraints)` 的几何约束（angle/rotate/angle_bisector）最小二乘收敛，不含表达式解析/采样/坐标映射。 |
| 目标 | 新增独立函数图象渲染管线，支持坐标系模板与常见函数图象。 |
| 具体动作 | 拆解为子任务，独立排期：<br>1. **表达式解析器**：手写递归下降 parser（PHP 无安全 `eval`，必须自建防注入），支持 `+ - * / ^`、`sin cos tan ln sqrt abs`、变量 `x`/`t`。<br>2. **自适应采样引擎**：处理 `tan(x)`、`1/x` 的间断点、渐近线、奇异点；分段采样，间断点处断开路径。<br>3. **坐标映射**：数学 y 轴向上 vs SVG y 轴向下；支持 `axisRange`、`tickStep`。<br>4. **SVG 路径生成**：采样点→折线或贝塞尔拟合。<br>5. **新模板**：`coordinate-system`（刻度/网格/象限）、`function-plot`（`f(x)` + 定义域 + 采样数）、`parametric-curve`（`x(t),y(t)` + t 范围）。<br>6. **composition 混排**：在同一 composition 中混合几何图元与函数曲线。<br>7. **数值求根**：求两曲线交点（用于 v1 验收「sin 与 x 交点」）。<br>8. **测试**：注入测试、边界输入测试。 |
| 验收标准 | - [ ] `GET /templates` 含 `function-plot`、`coordinate-system`。<br>- [ ] `POST /render` 传 `expression: "x^2"` 返回正确 SVG。<br>- [ ] 一个 composition 里同时画 `y=sin(x)` 与 `y=x`，交点坐标正确。<br>- [ ] 文档有 4 类函数示例（一次/二次/三角/指对）。<br>- [ ] 表达式注入测试（`system('rm -rf /')`、`;`、`eval` 等）不执行。<br>- [ ] `tan(x)` / `1/x` / `sqrt(-1)` 等边界输入不崩溃，间断点处路径断开。 |
| 依赖 | 无（与 G1-G3 解耦，独立排期） |
| trae 执行指令 | 起草 `coordinate-system` 与 `function-plot` 两个模板的参数 schema（YAML/JSON），以及 4 段 `POST /render` 的 request body 示例（一次、二次、三角、指对函数各一），并起草一段 issue 正文，说明 libremath 函数章节的配图需求与此能力缺口，明确这是新能力开发而非小改进，建议独立排期。 |

### G5 render 公开端点（方案 A）

| 字段 | 内容 |
|---|---|
| 优先级 | P2 |
| 现状 | `render` 不计费但需 Key，前端直调会泄露 Key；静态站没有服务端运行时来代理。 |
| 目标 | 给静态站一条不泄露 Key 的 `render` 调用路径。 |
| 具体动作 | 开放 `GET /api/v1/render/public`（免 Key）：<br>1. 仅接受 ≤2KB 的 payload，超出返回 413。<br>2. composition 元素数上限 ≤20，超出返回 413（防 DoS）。<br>3. Referer 白名单需在 geofigure 后台登记，未登记返回 403。<br>4. 单 IP 限频 30 req/min（复用 G0 的 `ApiRateLimiter`），超频返回 429 + `Retry-After`。<br>5. 配 `Access-Control-Allow-Origin: *`（依赖 G0）。<br>另保留方案 B：G3 的限时签名 URL 机制复用到 `render`，由构建期或服务端签发。两方案任一即可，建议 A + B 都上。 |
| 验收标准 | - [ ] 静态站前端可直接 fetch `/render/public` 画图，无需 Key。<br>- [ ] 超过 2KB payload 返回 413。<br>- [ ] composition 元素数 >20 返回 413。<br>- [ ] 未登记 Referer 返回 403。<br>- [ ] 超频返回 429 且含 `Retry-After`。<br>- [ ] 响应含 `Access-Control-Allow-Origin: *`。 |
| 依赖 | G0（CORS + 限流）、G3（签名 URL 方案 B 复用） |
| trae 执行指令 | 起草方案 A 的端点规格（路径、参数、payload 上限、元素数上限、Referer 校验、限频、5 类错误码），并起草一段 issue 正文，从「静态站无服务端代理」这个真实痛点出发论证必要性，引用 libremath 作为用例。 |

### G6 构建时预渲染 + CDN 缓存官方指南

| 字段 | 内容 |
|---|---|
| 优先级 | P2 |
| 现状 | `render` 不计费但没有静态化官方方案，接入方各自摸索。libremath 可先自行实现，不必等 geofigure 官方指南。 |
| 目标 | 在 `/api-docs` 发布「Static Site Integration Guide」，覆盖 Astro/Next/Hugo 三类静态站；libremath 先自建验证收益。 |
| 具体动作 | 1. 写指南：构建期遍历 MDX 中 `<GeoFigure render="...">` 标记 → 调 `render` 取 SVG → 写 `public/geofigure/<hash>.svg` → 替换为 `<img>`（hash 算法与 G3 对齐：`sha256(payload).slice(0,16)`）。<br>2. 缓存失效策略：payload 变则 hash 变则新文件。<br>3. CDN 配置：`Cache-Control: public, max-age=31536000, immutable`。<br>4. 附 reference 实现（Astro integration），与 G3 的 `@geofigure/astro` 对齐。<br>5. libremath 先在 `scripts/preload-geofigure.mjs` 自建最小可运行版本，跑通后再回写指南。 |
| 验收标准 | - [ ] `/api-docs` 出现「Static Site Integration」章节。<br>- [ ] 指南含 Astro/Next/Hugo 三段最小可运行示例。<br>- [ ] reference 实现的产物在 Lighthouse 下无外部运行时请求。<br>- [ ] 二次构建时未变 payload 不会重新请求 API（hash 命中）。<br>- [ ] libremath 本地 `scripts/preload-geofigure.mjs` 跑通且不破坏现有门禁。 |
| 依赖 | G3 |
| trae 执行指令 | 起草指南目录大纲（4 节）+ Astro 最小示例的 `astro.config.ts` 片段 + 一段 `scripts/preload-geofigure.mjs` 骨架（读 MDX → 调 render → 落盘 SVG → 改写引用）。 |

---

## §3 实施路线图（修订版）

| 阶段 | 卡片 | 产出 |
|---|---|---|
| 第 0 阶段（P0 前置） | G0 | CORS 中间件 + 通用限流。解锁 G2/G5 的前端直调路径。 |
| 第 1 阶段（P1 打通接入） | G1 → G2 → G3（裁剪版） | OpenAPI + 开放 playground + sign 端点 + Astro integration。完成后 libremath 可正式接入 `courseware`/`render`。 |
| 第 2 阶段（P2 补能力） | G4（独立排期）、G5 | 函数图象全新管线 + 静态站安全直调。G4 与其他项解耦，工作量单独评估。 |
| 第 3 阶段（P2 沉淀文档） | G6 | 官方静态化指南 + reference 实现。libremath 可先行自建。 |

**libremath 可立即自行做的事**（不等 geofigure）：
1. G6 的构建时预渲染脚本 `scripts/preload-geofigure.mjs`，先跑起来验证收益。
2. courseware iframe embed 已在 `public/index.php:4285` 去掉 `X-Frame-Options`，可直接接入。

---

## §4 附录：调研依据与核对记录

### 4.1 已实测的端点与路径

| 路径 | 方法 | 鉴权 | 实测结果 |
|---|---|---|---|
| `/` | GET | 无 | 首页，导航含「API 教程」 |
| `/api-docs` | GET | 无 | 完整 API 文档，含 curl/Python 示例与错误码表 |
| `/api/v1/models` | GET | 是 | 61 个模型（小学 13 / 初中 48） |
| `/api/v1/courseware/{code}` | GET | 否 | 返回课件源 JSON（含 `steps`） |
| `/courseware/embed/{code}` | GET | 否 | iframe 嵌入页，可直接用 |
| `/api`、`/docs`、`/openapi` | GET | — | 404，非真实入口 |

### 4.2 源码核对记录（2026-10-09）

| 论据 | 核对方式 | 结果 |
|---|---|---|
| 全仓库无 `Access-Control-Allow-Origin` | Grep 全仓库 | 属实。仅 `X-Frame-Options`：`index.php:53` 全局 SAMEORIGIN，4285/4304 行 embed 路由 `header_remove` |
| 约束求解器不含函数图象 | 读 `ConstraintSolver.php` | 属实。注释明确处理 `composition(point/link + constraints)`，约束类型 `angle/rotate/angle_bisector`，最小二乘收敛，无表达式解析/采样/坐标映射 |
| embed 已去 X-Frame-Options | `index.php:4285` | 属实，iframe 可直接接入 |
| 模板数 21 非 23 | geofigure 代码注释 12+9 | 以官方代码口径为准，本方案统一改 21 |

### 4.3 geofigure 现有能力对 libremath 的适用性（摘要）

| 能力 | 适用度 | 嵌入方式 |
|---|---|---|
| render | 高 | 构建时调，SVG 落盘 |
| models / figure | 高 | 构建期拉取标准图 |
| courseware embed | 高 | iframe 免 Key，直接进 MDX |
| templates | 中 | 构建期预渲染常用参数 |
| generate-variant | 低 | 不接入 |
| recognize | 不适用 | 不接入 |

### 4.4 本站已具备但 geofigure 缺失的能力

- 函数图象与坐标系绘制（y=f(x)）—— G4 补
- 拖拽式动态交互前端组件
- 公式渲染（本站用 KaTeX，非缺口）

---

## §5 trae 协作约定

- 接到「按 Gx 执行」指令时，只产出该卡「trae 执行指令」一节列明的产出物，不要跨卡扩张。
- 涉及给 geofigure 提交的内容（issue/PR/草稿），先在本仓库 `docs/geofigure-outreach/` 下以 `Gx-issue.md` 命名落盘，待人工复核后再外发。
- 涉及 libremath 本地接入的内容（组件/脚本），按 G3/G6 指定的文件路径落盘，跑 `corepack pnpm check` 与 `node scripts/validate-content.mjs` 验证不破坏现有门禁。
- API 字段名以官方 `/api-docs` 为准；本方案路径来自 2026-10-09 实测，若官方更新端点名需先同步本方案再动手。

---

## §6 对 geofigure 三点确认的答复

基于源码核对（见 §4.2），三点意见的技术论据全部属实，libremath 侧全部接受：

### 确认 1：G4 接受独立排期、工作量重新评估？

**接受。** 核对 `ConstraintSolver.php` 确认其仅处理 `composition(point/link + constraints)` 的几何约束（`angle/rotate/angle_bisector`，最小二乘收敛），不含表达式解析、自适应采样、坐标映射、SVG 折线生成。v1 方案称「复用 17 种约束求解器」是技术路线错误。同意 G4 从 P2 小改进定性改为新能力开发，按 §2 G4 的 8 个子任务独立排期：表达式解析器 → 自适应采样 → 坐标映射 → SVG 路径 → 新模板 → composition 混排 → 数值求根 → 测试。验收补「表达式注入测试」「边界输入不崩溃」两项。

### 确认 2：G3 接受裁剪（去掉 React/Vue 包，只保留 sign + Astro）？

**接受。** iframe 包装组件（`<GeoFigureCourseware code="xxx" />`）本身极薄（30 行 React 代码），让 PHP 技术栈长期维护 React/Vue 两个 npm 包确实收益与成本不匹配。同意裁剪为：
- 保留 `POST /api/v1/sign`（HMAC-SHA256 签发 TTL≤10min 单 payload URL）
- 保留 `@geofigure/astro` integration（对 libremath 是真实痛点）
- 砍掉 `@geofigure/react` 和 `@geofigure/vue`，改为在 `/api-docs` 文档中给出 iframe embed 的 HTML 标准示例（含 `sandbox`、`loading="lazy"`、错误兜底）

### 确认 3：G5 方案 A 接受增加 CORS + 限流 + 元素数上限吗？

**接受。** 核对确认全仓库无 `Access-Control-Allow-Origin`，前端直调必先补 CORS。同意方案 A 增设：
- `Access-Control-Allow-Origin: *`（仅限免 Key 端点，依赖新加的 G0 中间件）
- 单 IP 限频 30 req/min，超限 429 + `Retry-After`（复用 G0 的 `ApiRateLimiter`）
- composition 元素数上限 ≤20，超出 413（防 DoS）
- payload ≤2KB，超出 413
- Referer 白名单需后台登记，未登记 403

三点确认后，geofigure 可开始执行第 0 阶段（G0）与第 1 阶段（G1→G2→G3 裁剪版）。libremath 侧将并行先行自建 G6 的 `scripts/preload-geofigure.mjs` 与 courseware iframe 接入，不等 geofigure 官方指南。
