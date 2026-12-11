# HLS API 对接需求（教材同步内容）

> 提出方：LibreMath（libremath.cn）
> 接收方：HLS 好老师工作台（hls.cc）
> 日期：2026-12-04
> 对应 HLS API 版本：v1.1（2026-11-28）

## 1. 背景与目标

LibreMath 是覆盖小学到高中的开源数学教辅站，教材同步页按「版本 → 册次 → 章节」组织，每章一页，含概念、易错点、自测题。目前全站 84 册 481 章，其中教材同步页 32 章（冀教版）刚上线，后续还会补湘教、鲁教、苏科、浙教、青岛、华师、北京等版本。

HLS 已具备按章节出题与答案复核能力，且章节 ID 直接取自 LibreMath 的 `textbook-map.json`，两边数据模型天然对齐。

**目标**：在教材同步页嵌入「本章配套自测」——按当前章节即时出 5 道带答案与解析的题，支持「换一组」，并把想打印整卷的老师导流到工作台。HLS 侧需要把 API 从「人教/北师大可用」扩展为「按概念跨版本可用」，并解决静态站点调用、配额、数学公式格式三个工程问题。

## 2. HLS 现状（本次调研结论）

| 项 | 现状 | 出处 |
| --- | --- | --- |
| 章节 ID | 直接使用 LibreMath 章节 slug（如 `renjiao-baxia-gou-gu-ding-li`） | `platform/taxonomy.py:1229` |
| 章节树来源 | 本地副本 `platform/data/textbook-map.json`，只筛人教版、北师大版、人教A版 | `platform/taxonomy.py:1221` |
| 教材映射方式 | 「年级 + 章节标题关键词」规则表，北师大另设别名表 | `platform/taxonomy.py:15`、`1190` |
| 已接入模板 | 144 章中 21 章（七年级 12/12、八上 6/6） | `docs/28-chapter-coverage.md` |
| 对外接口 | `/api/v1/chapters`、`/questions`、`/verify`、`/usage`、`/bug-reports`、`/openapi.json` | `docs/51-api-v1.md` |
| `/chapters` 返回 | **只返回有模板的章节**，`ready=false` 的章节不下发 | `platform/api_v1.py:498-516` |
| 鉴权 | `X-API-Key`，仅年度会员可用，会员到期 Key 失效 | `docs/51-api-v1.md:18-44` |
| 配额 | 500 次/天（出 1 题计 1 次，复核计 1 次） | `docs/51-api-v1.md:76` |
| 题目字段 | `question`/`answer`/`solution` 为纯文本，含 `knowledge`、`verified`、`fingerprint` | `docs/51-api-v1.md:94-115` |
| 公式能力 | 无结构化 LaTeX 字段，题面里的 `Rt△ABC` 靠文本拼 | 同上 |

## 3. 对接场景与用户价值

### 3.1 场景 A：章节页「配套自测」（核心）

学生读完一章，页尾直接做 5 道题，点「显示答案」看解析，点「换一组」重新抽题。题目由 HLS 生成并复核，LibreMath 只负责展示。

价值：教材同步页从「读」变成「读 + 练」，HLS 获得来自搜索流量的品牌曝光与工作台转化。

### 3.2 场景 B：老师打印整卷（转化）

页面提供「用工作台生成整章练习纸」，跳到 hls.cc 对应章节。LibreMath 不复制 HLS 的排版与 PDF 能力。

### 3.3 场景 C：答案复核（增强）

自测题若是填空/计算，学生输入答案后调 `/verify` 判定；错题给反例。此场景对实时性要求高，且是匿名流量，需要单独配额策略。

## 4. 需求分级

| 级别 | 内容 | 上线依赖 |
| --- | --- | --- |
| P0 | 全量目录与覆盖状态、按概念出题、结构化 LaTeX、批量出题、CORS 与站点级鉴权 | 场景 A |
| P1 | 组卷接口、批量复核、缓存协商、错误码与限流头 | 场景 B/C |
| P2 | 覆盖率看板、难度校准、匿名练习会话、PDF | 后续运营 |

## 5. P0：接口需求

### 5.1 `GET /api/v1/catalog`

返回**全量**教材目录（含未接入模板的章节），供 LibreMath 决定「这一章显不显示自测」。

请求参数：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `edition_id` | string | 否 | 如 `冀教版`、`人教版`；不传返回全部 |
| `stage` | string | 否 | `小学` / `初中` / `高中` |
| `grade` | int | 否 | 1–12 |
| `term` | string | 否 | `上` / `下` |

响应：

```json
{
  "schema_version": "2.0",
  "editions": [
    {
      "edition_id": "冀教版",
      "edition_label": "冀教版（2024 审定）",
      "volumes": [
        {
          "volume_key": "jijiao/qishang",
          "title": "七年级上册",
          "grade": 7,
          "term": "上",
          "in_use": "2024 秋起",
          "ready_chapters": 3,
          "total_chapters": 5,
          "chapters": [
            {
              "id": "jijiao-qishang-you-li-shu",
              "no": "1",
              "title": "有理数",
              "concepts": ["正数和负数", "有理数", "数轴"],
              "concept_slugs": ["zheng-shu-he-fu-shu", "you-li-shu", "shu-zhou"],
              "template_count": 8,
              "ready": true,
              "missing_reason": null
            },
            {
              "id": "jijiao-qishang-ji-he-tu-xing-de-chu-bu-ren-shi",
              "no": "2",
              "title": "几何图形的初步认识",
              "concepts": ["几何图形", "线段"],
              "concept_slugs": ["ji-he-tu-xing", "xian-duan"],
              "template_count": 0,
              "ready": false,
              "missing_reason": "no_template_for_concepts"
            }
          ]
        }
      ]
    }
  ]
}
```

要求：
- `id` 必须等于 LibreMath 章节 slug，两边可直接拼 URL。
- `missing_reason` 至少区分 `no_template_for_concepts`、`chapter_not_mapped`、`engine_not_ready`。
- 允许 `ETag` / `If-None-Match`，目录变化频率低，建议缓存 1 小时。

### 5.2 `GET /api/v1/coverage`

给运营与内容侧看的覆盖率汇总，避免每次人工统计。

```json
{
  "schema_version": "2.0",
  "generated_at": "2026-12-04T10:00:00+08:00",
  "editions": [
    {"edition_id": "人教版", "volumes": 18, "chapters": 144, "ready": 21, "ratio": 0.146},
    {"edition_id": "冀教版", "volumes": 6, "chapters": 32, "ready": 0, "ratio": 0}
  ]
}
```

### 5.3 `POST /api/v1/questions` 扩展

保留现有字段，新增以下能力：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `concept_slugs` | string[] | 按概念出题，优先于 `chapter_id`；用于跨版本复用模板 |
| `exclude_fingerprints` | string[] | 排除已出过的题，「换一组」用；最多 50 条 |
| `seed` | int | 可选，固定种子便于复现与缓存 |
| `count` | int | 1–20，保持现有上限 |

响应每题新增：

```json
{
  "id": "q_01J9Z8K3",
  "chapter_id": "jijiao-qishang-you-li-shu",
  "concept_slugs": ["you-li-shu"],
  "stem_latex": "比较 $-\\dfrac{3}{4}$ 与 $-\\dfrac{2}{3}$ 的大小。",
  "answer_latex": "$-\\dfrac{3}{4}<-\\dfrac{2}{3}$",
  "solution_latex": "通分得 $-\\dfrac{9}{12}$ 与 $-\\dfrac{8}{12}$，两个负数绝对值大的反而小。",
  "options": null,
  "type": "calc",
  "difficulty": "easy",
  "knowledge": ["有理数的大小比较"],
  "verified": true,
  "fingerprint": "cn-j7-rational-number-001:1234567",
  "template_id": "cn-j7-rational-number-001"
}
```

要求：
- **必须提供 LaTeX 字段**，不能让前端从纯文本里猜上下标；`stem_latex` 与 `answer`/`solution` 同时保留纯文本，便于降级。
- 同一批内不得出现重复 `template_id`（除非模板池不足，需在 `quota` 同级返回 `duplicates_avoided` 说明）。
- 无可用题时返回 200 + 空数组 + `reason`，不要用 422 让前端猜。

### 5.4 `POST /api/v1/questions/batch`

静态站构建时一次性抓取多章题目，避免 32 次串行请求。

```json
{
  "items": [
    {"chapter_id": "jijiao-qishang-you-li-shu", "count": 5, "difficulty": "auto"},
    {"chapter_id": "jijiao-qishang-dai-shu-shi", "count": 5}
  ]
}
```

限制：单次最多 50 章、合计 200 题；响应按 `chapter_id` 分组，单章失败不影响其它章（返回 `error` 字段）。每题的计费仍按题数计。

### 5.5 鉴权：站点级 Key

现状只有「年度会员个人 Key」，不适合放到网站构建或浏览器里。需要新增：

1. **站点 Key（server-to-server）**：绑定 `libremath.cn`，只能调 `catalog`、`questions`、`questions/batch`、`verify`；配额独立（建议 3000 题/天），不随个人会员到期失效。
2. **匿名会话 Token（可选，P1）**：LibreMath 的 Cloudflare Pages Function 用站点 Key 换一个 30 分钟有效的短期 Token，浏览器只拿 Token；Token 绑定 Origin + IP 段，只允许 `questions`（`count ≤ 5`）与 `verify`。
3. **CORS**：允许 `https://libremath.cn` 与 `https://www.libremath.cn` 的 `GET/POST/OPTIONS`，暴露 `X-RateLimit-*`、`Retry-After`。

### 5.6 目录同步机制（必做）

HLS 当前使用本地副本 `platform/data/textbook-map.json`，只含 144 章；LibreMath 线上已 481 章。若不解决同步，新版本（冀教、湘教、鲁教等）永远不会进入 HLS 目录。

要求（二选一）：

1. **构建期拉取**：HLS 部署时从 `https://libremath.cn/textbook-map.json` 拉取并校验 `schema_version`，失败则沿用上一版并告警；
2. **定时同步**：每日拉取一次，带 `ETag`/`If-None-Match`，变更后重建 taxonomy 并输出差异日志（新增/删除/改名章节）。

无论哪种方式，都需要：

- 校验 `edition_id`、`volume_key`、`chapter.slug` 三段主键唯一；
- 章节删除时不要把历史模板静默挂到新章节，需人工确认；
- 同步失败不影响已有出题服务（降级到上一份快照）。

### 5.7 数学公式格式约定

- 所有公式字段使用标准 LaTeX（KaTeX 可渲染），行内不包 `$`，由前端决定渲染方式；或统一包 `$...$` 并在文档中写明。建议：字段值**不带** `$`，另给 `math_delimiters: "none"` 说明。
- 禁止在 JSON 中返回 `$` 转义混乱的字符串；`stem_latex` 必须能直接传入 KaTeX。
- 图形题返回 `figure` 字段（SVG 字符串或图片 URL），无图时为 `null`；若暂不支持，明确写「本期不返回图」。

## 6. P1：接口需求

### 6.1 `POST /api/v1/papers`

老师端「整章练习纸」的结构化组卷（不做 PDF）。

```json
{
  "title": "冀教版七上第1章 有理数 课后练习",
  "chapter_ids": ["jijiao-qishang-you-li-shu"],
  "concept_slugs": [],
  "count": 12,
  "difficulty_mix": {"easy": 0.5, "med": 0.4, "hard": 0.1},
  "include_answers": true,
  "seed": 20261204
}
```

响应：`sections[]`（按题型分组）、`items[]`、`answer_key[]`、`quota`。前端自行排版/打印；HLS 工作台可继续提供 PDF。

### 6.2 `POST /api/v1/verify/batch`

```json
{
  "items": [
    {"kind": "equivalent", "expr1": "(x+1)^2", "expr2": "x^2+2*x+1"},
    {"kind": "equation", "equation": "2*x+3=7", "answer": {"x": "2"}}
  ]
}
```

返回逐条 `ok`、`certificate`/`counterexample`，单条失败不影响整批；上限 20 条。

### 6.3 缓存与版本

- 所有 GET 响应带 `ETag`、`Cache-Control`、`X-API-Version`。
- 题目响应带 `generated_at` 与 `template_version`；模板变更时 `template_version` 递增。
- `/openapi.json` 保持免鉴权，并允许跨域，便于生成客户端类型。

### 6.4 错误与限流

- 429 响应带 `Retry-After` 与 `X-RateLimit-Limit/Remaining/Reset`。
- 错误体统一 `{error, code, request_id}`；`request_id` 便于报错追踪。
- 新增错误码：`concept_not_found`、`no_template`、`batch_partial_failure`。

## 7. 覆盖扩展建议（重点）

冀教 32 章如果继续用「年级 + 章节标题关键词」逐条配规则，成本高且容易挂错（现有规则表已 1000+ 行）。建议改为**概念驱动**：

1. 每个模板在元数据里声明 `concept_slugs`（HLS 的 mother JSON 已有 `concept` 字段，补一层 slug 映射即可）。
2. 出题时优先按 `concept_slugs` 匹配，章节只作为「推荐概念集合」。
3. 这样冀教「有理数」可直接复用人数「有理数」的 8 个模板；湘教、鲁教、苏科、浙教、青岛、华师、北京同理，不需要为每个版本重写规则。
4. `catalog` 的 `missing_reason=no_template_for_concepts` 会精确暴露「哪个概念还没有模板」，直接变成内容生产排期表。

建议的接入顺序（按教材使用面与概念重合度）：

| 批次 | 版本 | 章数 | 预计可直接复用 |
| --- | --- | --- | --- |
| 1 | 冀教版初中 | 32 | 七上/七下/八上大部分概念与人教重合 |
| 2 | 湘教版初中 | 33 | 八上、九上与冀教高度重合 |
| 3 | 鲁教版五四制 | 25 | 六上至八上概念较基础，重合度高 |
| 4 | 苏科/浙教/青岛/华师/北京 | 各 26–33 | 按概念缺口补模板 |

## 8. LibreMath 侧集成方案（供 HLS 评估调用方式）

1. **构建期快照**：`scripts/fetch-hls-practice.mjs` 调 `questions/batch`，把每章 5 题写入 `src/data/practice/<slug>.json`；页面静态渲染，无 JS 也能看题与答案，利于 SEO。
2. **运行期换题**：页面上的「换一组」由 Cloudflare Pages Function 代理，携带站点 Key（服务端环境变量），浏览器不接触 Key；失败时回退到构建快照。
3. **展示规则**：`ready=true` 才渲染自测块；未接入的章节不显示，避免空块与死链。
4. **归属与转化**：题块底部标注「题目由好老师工作台生成并复核」，附「去工作台生成整章练习纸」链接。
5. **刷新频率**：构建期快照每周更新一次；运行期限流 5 题/次、每 IP 每分钟 3 次。

## 9. 验收标准

HLS 侧交付时需同时满足：

1. `GET /api/v1/catalog?edition_id=冀教版` 返回 6 册 32 章，`id` 与 LibreMath slug 完全一致。
2. 对 `jijiao-qishang-you-li-shu` 调 `questions`，返回 5 题，全部 `verified=true`，`stem_latex` 在 KaTeX 中渲染无报错。
3. `exclude_fingerprints` 生效：连续两次调用，第二次不返回第一次的 `fingerprint`。
4. `questions/batch` 一次请求 10 章，10 秒内返回；单章无模板时该章返回 `error`，其它章正常。
5. 从 `https://libremath.cn` 发起 CORS 预检通过；未带 Key 返回 401；超配额返回 429 且带 `Retry-After`。
6. `catalog` 的 `ready` 与 `coverage` 数字一致；`missing_reason` 能定位到概念级缺口。

## 10. 开放问题（需 HLS 确认）

1. 站点级 Key 的配额与计费口径：按题计还是按请求计？
2. 是否接受「按概念出题」作为主接口？若模板元数据暂无 `concept_slugs`，预计补齐周期？
3. 图形题本期是否支持？若支持，`figure` 用 SVG 还是图片 URL？
4. 匿名场景是否允许短期 Token？若不允许，LibreMath 只做构建期快照，不做「换一组」。
5. 题目内容的授权：是否允许 LibreMath 以 CC BY 4.0 展示题干与解析（保留 HLS 署名与回链）？
