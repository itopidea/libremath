# GeoFigure 2026-10-18 批次 · LibreMath 侧验收记录

- 验收时间：2026-10-18
- 接口基线：`https://www.geofigure.cn`，`GET /api/v1/templates` 返回 `count=68`、`schema_version=1`
- 对照文档：《对 LibreMath〈GeoFigure 能力需求书〉的回复（2026-10-18）》第 9 节
- 结论：**10 项通过、1 项部分通过、2 项未通过**（PNG/WebP 转换、ETag 304）

---

## 一、通过项

| # | 验收项 | 实测结果 |
| --- | --- | --- |
| 1 | 模板总数 68 | `count=68`；13 个新模板全部出现在列表中 |
| 2 | 三视图四开关 | `show_labels`/`show_dimensions`/`show_alignment` 生效，输出含 A、B、C、D、A′、B′；`hidden_lines` 改变图形（符合 §7.2 口径） |
| 3 | 标题与无障碍 | `title="三线八角"` → `<title>` 与 `aria-label` 一致；`desc` → `<desc>` 存在 |
| 4 | 树状图 3 红 2 白 | 5 个一级分支、20 条叶路径、每条 `P=1/20` |
| 5 | 树状图 6 球两步 | 30 条叶路径、每条 `P=1/30` |
| 6 | 树状图 6 球三步 | 422，`issues[0].code=too_many_leaves`，提示改用两步或列表法 |
| 7 | 折线多系列 | 两组 `series` → 两条折线 + 图例「甲/乙」 |
| 8 | composition 内 chart | 条形图 + 参考线「平均」+ 单点标注「最高」均渲染成功 |
| 9 | 深色主题 | `theme=dark` → 主墨色 `#d1d5db`，亮色为 `#374151`；`title`/`desc` 正常 |
| 10 | 多帧 | `frames` 3 项 → 响应 `frames:[{index,svg}]` 共 3 帧 |
| 11 | 异步任务 | `POST /render/jobs` → 202 + `job_id`；轮询 2 图任务 `done 2/2`，失败项独立标记 |

### 新模板渲染抽查

| 模板 | 输出文本/结论 |
| --- | --- |
| `base_ten_blocks` | 「十位 × 3」「个位 × 4」 |
| `ten_frame` | 十格阵正常输出 |
| `number_line` | 0–10 刻度、标点、区间与跳数正常 |
| `fraction_bar` | `1/4`、`3/4`、`<` 比较符号 |
| `balance_equation` | `2x + 3 = 9` |
| `bar_model` | 「甲 5」「乙 3」「总量 8」「相差 2」 |
| `function_plot` | 二次函数曲线、关键点正常 |
| `circle_line_position` | 相切情形正常 |
| `conic_family` | 椭圆与焦点弦正常 |
| `tangent_family` | 切线/法线正常 |
| `solid_section` | 截面图形正常（无文字标签，属图形表达） |
| `frustum` | 圆台正常 |
| 三视图 | 主/左/俯视图 + 顶点标签正常 |

### 渲染级参数

| 参数 | 结果 |
| --- | --- |
| `theme` | light/dark 输出不同，dark 主墨色 `#d1d5db` |
| `font_scale` | 1 → 8.5px，1.5 → 12.75px（条形图文字） |
| `responsive` | 根 `<svg>` 省略 `width`/`height`，保留 `viewBox` |
| `padding` | 接受 0–24，不报错 |
| `format=svg` | 正常 |
| `X-RateLimit-*` | 存在（`limit=150`） |

---

## 二、未通过项

### 2.1 `format=png` / `format=webp` 均返回 500

- 请求：`{"figure":{"mode":"template","template":{"type":"bar_chart",...}},"format":"png"}`
- 实际：HTTP 500，`error=png_conversion_failed`，`error_detail.code=png_conversion_failed`
- 另一模板（circle）同样失败
- 影响：无法导出 PNG/WebP，课件与分享场景不可用
- 判断：更像服务器环境缺少 `rsvg-convert` 或转换链路异常，而非参数问题
- 期望：修复转换依赖；若确实不可用，按文档返回 `501 webp_not_supported` 而不是 500

### 2.2 ETag / 304 未生效

- 单次 `/render` 与 `/batch` 多次请求：响应均**没有 `ETag`**（仅 `Cache-Control: private, max-age=3600`）
- 唯一一次出现 ETag 是多帧请求：`W/"e4254e45…"`
- 带 `If-None-Match: W/"e4254e45…"` 重发：仍返回 **200 + 完整 SVG**，未返回 304
- 期望：稳定返回 ETag；`If-None-Match` 命中返回 304（或明确说明仅对 GET/特定端点生效）

### 2.3 部分通过：异步 200 图未压测

- 已验证任务创建、轮询、逐项失败隔离（2 图）
- 未实际上传 200 图，限流与耗时表现待批量生产时再压测

---

## 三、轻微观察

1. `too_many_leaves` 位于 `issues[]`，顶层 `error_detail.code` 仍是 `validation_failed`；调用方需读 `issues` 才能拿到具体原因。
2. `solid_section` 只有图形、无文字标签（如「截面」），教学场景需靠图注补充。
3. `X-RateLimit-*` 在部分单次请求中缺失（批量请求稳定存在），疑似缓存路径差异。
4. `preview_url` 在单次/批量渲染响应中均未出现，需确认触发条件。

---

## 四、复测命令（可直接重跑）

```bash
# 模板数
curl -s -H "X-API-Key: $GEOFIGURE_API_KEY" \
  "https://www.geofigure.cn/api/v1/templates" | jq '.count, .schema_version'

# 树状图 3 红 2 白
curl -s -H "X-API-Key: $GEOFIGURE_API_KEY" -H "Content-Type: application/json" \
  -d '{"figure":{"mode":"template","template":{"type":"tree_diagram","params":{"group_labels":["红","白"],"group_counts":[3,2],"stages":"2","replace":"off"}}},"format":"svg"}' \
  https://www.geofigure.cn/api/v1/render | grep -o "P=1/20" | wc -l
```

---

## 五、结论

- **教学模板与教学能力已可投入生产**：13 个新模板、树状图 30 叶、多系列统计、composition chart、深色主题、多帧、异步任务均可用。
- **导出链路需修复**：PNG/WebP 500 是当前唯一阻断「课件导出」的问题。
- **缓存能力需澄清**：ETag/304 与 `preview_url` 的实际触发条件未按回复所述生效。

建议向 GeoFigure 提交两条缺陷：`png_conversion_failed` 环境修复、ETag/304 行为确认；其余项可进入批次 A 建图。

> 缺陷已整理为可直接外发的 Issue 文档：
> `geofigure/docs/geofigure-outreach/LM-D1-D2-20261018.md`

---

## 六、第二轮复测（2026-10-18 追加修复后）

GeoFigure 已上线 `GET /api/v1/health` 并调整错误码与 ETag 比较逻辑，复测结果：

| 项 | 结果 | 判定 |
| --- | --- | --- |
| `/api/v1/health` | 200，`status=degraded`，`png.reason=rsvg_missing`，`temp_writable=true`，缓存目录可写 | ✅ 可用 |
| `format=png` | 503 `png_renderer_unavailable`，hint 给出 `apk add librsvg` | ✅ 行为正确（环境待修） |
| `format=webp` | 501 `webp_not_supported` | ✅ 行为正确（环境待修） |
| 单图 ETag | 两次请求 ETag 一致（小写 `etag` 响应头） | ✅ |
| 单图 `If-None-Match` | 强、弱、多值、`*` 四种写法均返回 **304 且无 body** | ✅ |
| 批量 ETag | 响应**无 ETag**，带 `If-None-Match` 仍 200 + 完整 body | ❌ 未修复 |
| 多帧 ETag | 响应**无 ETag** | ❌ 未修复 |
| `preview_url` | 单图返回可访问的 1h 预览页（200，含 SVG），无 `preview_error` | ✅ |
| 健康检查 `webp.ok` | 报 `true`，但 `format=webp` 实际返回 501（依赖 rsvg） | ⚠️ 口径不一致 |

**结论更新**：

1. LM-D1 的错误码与诊断已修复；**服务器安装 `rsvg-convert` 后即可恢复 PNG/WebP**。
2. LM-D2 仅在单图 render 上完整生效；**批量与多帧仍未输出 ETag**，与修复说明「全部 JSON 响应统一输出」不符。
3. `preview_url` 已恢复；建议修正 health 的 `webp.ok`，rsvg 缺失时应为 `false`。

---

## 七、第三轮复测（安装 `rsvg-convert` 后）

服务器执行 `apk add rsvg-convert` + 重启 php-fpm81 后：

| 项 | 实测 | 判定 |
| --- | --- | --- |
| `/api/v1/health` | `status=ok`；`png.ok=true`、`rsvg=true`、`temp_writable=true`；`webp.ok=true`；缓存目录可写 | ✅ |
| `format=png` | 200；base64 解码 2810 字节，480×400，`preview_url` 存在 | ✅ |
| `format=webp` | 200；base64 解码 2272 字节，480×400 | ✅ |
| PNG 二进制直出 | 200，`Content-Type: image/png`、`Content-Disposition: attachment`、PNG magic 正确 | ✅ |
| 单图 ETag / 304 | ETag 稳定；弱验证器回传 → 304、body=0 | ✅ |
| 批量 ETag / 304 | 仍无 ETag，带 `If-None-Match` 返回 200 | ❌ |
| 多帧 ETag / 304 | 仍无 ETag | ❌ |

**最终状态**：

- **LM-D1 已关闭**：PNG/WebP 导出恢复，健康检查可自检。
- **LM-D2 部分关闭**：单图缓存校验通过；批量与多帧仍缺 ETag，属于剩余缺陷。

---

## 八、第四轮复测（批量/多帧 ETag 热修复部署后）

热修复只改 `public/index.php`：新增 `gfEtagGuard()`（复用 `HttpCache`），批量按逐项 `svg`/`image_base64`、多帧按各帧 SVG 拼接生成 ETag。

| 项 | 实测 | 判定 |
| --- | --- | --- |
| 单图 ETag / 304 | `"d12be8…"`；弱验证器回传 → 304、body=0 | ✅ 无回归 |
| 批量 ETag | `"75e07e…"`，两次请求一致 | ✅ |
| 批量 304 | 强、弱、多值、`*` 四种写法均 304、body=0 | ✅ |
| 多帧 ETag | `"dc1599…"` | ✅ |
| 多帧 304 | 弱验证器回传 → 304、body=0 | ✅ |
| 健康检查 | `status=ok`，PNG/WebP/缓存目录全部正常 | ✅ |

**LM-D2 已关闭**：单图、批量、多帧的 ETag 与 304 均通过。
