# GeoFigure 详细需求文档（LibreMath 教学图示场景）

> 提出方：LibreMath（K12 开源数学教辅，https://libremath.cn）  
> 日期：2026-10-22  
> 对接方式：`https://www.geofigure.cn/api/v1`，`schema_version = 1`  
> 文档性质：面向 GeoFigure 产品与研发的详细需求、参数建议与验收说明  
> 相关文档：[geofigure-capability-requests.md](./geofigure-capability-requests.md)（2026-10-18 批次记录）、[geofigure-acceptance-20261018.md](./geofigure-acceptance-20261018.md)

本文以 LibreMath 当前 854 个内容文件（853 篇已发布、1 篇 review）的真实配图需求为依据，统计了 2026-10-22 这一轮 184 幅新图的模板使用情况，并实测了当前 API 的关键行为。旧文档中的批次记录保留作历史；本文取代其中尚未闭环的需求，并给出优先级、参数草案和验收用例。

---

## 0. 摘要

### 0.1 本站现状

| 指标 | 数值 |
| --- | ---: |
| 内容文件总数 | 854（853 published + 1 review） |
| 已有图示的页面 | 469（54.9%） |
| 图示引用总数 | 524 |
| 已缓存 SVG 文件 | 450 |
| 本轮新增配图 | 184 页 / 183 个新 SVG（1 页复用已有文件） |
| 本轮使用的模板 | 42 个 |
| 当前 API 可用模板 | 70 个 |

本轮配图覆盖教材同步、概念、公式、模型、定理、应用等栏目；教材同步页现有 157/315 页有图。剩余 385 页中，约 121 页曾进入候选但因模板能力不足或图示冗余被跳过，另有一批纯运算、证明步骤、复习清单页本来就不需要配图。

### 0.2 五个必须先修的问题

以下问题均在 2026-10-22 用当前 API 实测复现，且返回 `ok: true`，属于静默错误或严重失真：

1. **`fraction_bar` 不画色块**：只输出分数文字，`rect/path` 数为 0，整幅图等于空白。
2. **`tree_diagram` 超过 4 个球静默丢球**：3 红 2 白只画出 4 个一级分支，白 2 丢失，路径概率错写成 1/4。
3. **`number_line` 小数被取整**：`marks: [2.5, 2.05]` 显示成 2、3，直接产生错误标注。
4. **`function_plot` 反比例函数纵轴失控**：`a=4, x∈[-6,6]` 时纵轴拉到 ±50，双曲线被压成贴近 y 轴的竖线。
5. **`bar_model` 标签与总量不可独立控制**：`compare: "off"` 仍显示「总量」，自定义标签与数值重复。

这五项直接阻断至少 30 个已识别页面的配图，并且会让使用者误以为图是正确的。建议列为 P0，先于新增模板。

### 0.3 需求分层

| 层级 | 内容 | 目标 |
| --- | --- | --- |
| P0 | 上述 5 个正确性缺陷 | 恢复已经能画但画错/画空的教学场景 |
| P1 | 函数族、统计高级图、几何标注、小学学具、位置方向、立体空间、SVG 元数据与主题、API 契约 | 支撑下一批约 70–90 页配图 |
| P2 | 集合/计数、组合多面板、历史信息图、预览与文档 | 提升长期产能与可维护性 |

---

## 1. 背景与使用约束

### 1.1 本站是什么

LibreMath 是按课标与教材组织的 K12 数学教辅。每个知识页除正文外，固定包含「适用前提与边界、正例与反例、高频误解与易错、常见问题」四块结构化内容。图示不是装饰，而是用来替代一段解释、支撑一个结论。

### 1.2 图示在页面中的角色

- **几何页**：把文字条件转成可检查的图形，例如直角边 6、8 的直角三角形斜边为 10。
- **函数页**：把解析式、表格、图象三种表征对应起来，讲增减性、零点、渐近线。
- **统计概率页**：呈现数据分布、频率趋稳、树状图与样本空间。
- **小学页**：用数线、十格阵、分数条、线段图、竖式等学具讲清算理。
- **教材同步页**：配合教材章节的引入情境，图注必须能独立说明结论。

### 1.3 硬约束

| 约束 | 说明 |
| --- | --- |
| 零客户端 JS | 图示在构建期内联进 HTML，不引入图表库、不请求第三方图片服务 |
| 可打印 | 黑白打印仍能区分线条、标注与区域；不能只靠颜色区分 |
| 移动端可读 | 375px、320px 宽度下不横向溢出，标注不重叠、不裁切 |
| 可检索、可复用 | SVG 文本可选中、可被搜索引擎与 AI 读取；不是位图截图 |
| 开放授权 | 站点内容 CC BY 4.0；图示需允许缓存、再分发与改编 |
| 构建期稳定 | 批量渲染失败会阻断站点构建，接口需可重试、可诊断、结果确定 |

### 1.4 非目标

- 不需要交互式拖拽、动画播放或实时计算；动态过程用 3–5 帧静态序列表达即可。
- 不需要写实插画、AI 生成图或装饰性背景。
- 不需要在客户端调用 GeoFigure API；所有渲染都发生在内容生产/构建阶段。
- 不追求无限自由的绘图能力；优先覆盖教材高频、结构稳定的图形。

---

## 2. 本站配图数据

### 2.1 各栏目覆盖

| 栏目 | 内容页 | 有图页 | 覆盖率 | 图示引用 |
| --- | ---: | ---: | ---: | ---: |
| 教材同步 `textbook` | 315 | 157 | 49.8% | 192 |
| 概念 `def` | 242 | 105 | 43.4% | 117 |
| 模型 `model` | 99 | 81 | 81.8% | 81 |
| 定理 `theorem` | 56 | 49 | 87.5% | 53 |
| 公式 `formula` | 54 | 43 | 79.6% | 47 |
| 数学故事 `story` | 38 | 12 | 31.6% | 12 |
| 数学思想 `idea` | 19 | 5 | 26.3% | 5 |
| 应用 `application` | 14 | 14 | 100% | 14 |
| 问题 `problem` | 10 | 3 | 30.0% | 3 |
| 使用指南 `guide` | 7 | 0 | 0% | 0 |
| **合计** | **854** | **469** | **54.9%** | **524** |

### 2.2 本轮模板使用频次

184 幅图共用 42 个模板，说明现有模板已能覆盖大部分常规几何与统计场景；缺口集中在函数类型、概率容量、几何标注和小学学具。

| 模板 | 数量 | 模板 | 数量 | 模板 | 数量 |
| --- | ---: | --- | ---: | --- | ---: |
| `bar_chart` | 23 | `bar_model` | 18 | `line_chart` | 13 |
| `right_triangle` | 9 | `function_plot` | 9 | `parallelogram` | 6 |
| `area_model` | 6 | `pie_chart` | 6 | `angle` | 6 |
| `rotation` | 6 | `balance_equation` | 5 | `tree_diagram` | 5 |
| `reflection` | 5 | `number_line` | 4 | `translation` | 4 |
| `coordinate-system` | 4 | `cylinder_three_view` | 4 | `circle_line_position` | 4 |
| `triangle` | 4 | `histogram` | 4 | 其余 22 个模板 | 各 1–3 |

完整频次见附录 A。

### 2.3 缺口画像

对 305 个候选页逐页判断后，184 页已配图，121 页跳过。跳过原因按主题粗分如下（存在交叉，仅用于排期）：

| 缺口主题 | 约数 | 代表页面 |
| --- | ---: | --- |
| 函数与图象 | 23 | 指数函数、对数函数、幂函数、反比例函数、二次函数与方程 |
| 概率与统计 | 14 | 认识概率、随机事件、数据的集中趋势、回归分析、正态分布 |
| 平面几何标注与证明 | 20 | 全等三角形、相似三角形、圆的基本性质、尺规作图、三角形的高中线 |
| 位置与方向 | 9 | 数对、确定位置、方向与距离、比例尺、路线图 |
| 小学数与运算 | 11 | 分数意义、小数比较、百分数互化、比与比例、体积单位 |
| 立体与空间 | 5 | 三视图还原、空间点线面、空间向量 |
| 集合、计数与逻辑 | 8 | 集合运算、计数原理、排列组合、充分必要条件 |
| 应用与模型 | 4 | 环形跑道、盈亏、还原问题 |

其余约 20–30 页属于纯证明、纯运算、复习清单或思想随笔（分类间有交叉），即使模板充足也不应强行配图。

---

## 3. 需求总表

| ID | 需求 | 优先级 | 影响面 | 验收要点 |
| --- | --- | --- | --- | --- |
| G-01 | `fraction_bar` 色块、通分、乘法与带分数 | P0 | 15+ 分数/小数页 | 色块数与分子一致，比较/相加/相乘均可用 |
| G-02 | `tree_diagram` 容量、概率与静默降级 | P0 | 9 概率页 | 5 球 20 叶、每叶 1/20；超容量必须报错 |
| G-03 | `number_line` 小数与分数刻度 | P0 | 6+ 数轴页 | 2.5、2.05 原样显示，不取整 |
| G-04 | `bar_model` 显示项解耦 | P0 | 18 个使用页 | `show_total`、`show_values`、`compare` 独立 |
| G-05 | `function_plot` 纵轴修复与函数族扩展 | P0（修复）/ P1（扩展） | 23 函数页 | 反比例纵轴自适应；指数/对数/幂/绝对值/分段可用 |
| G-06 | 统计高级图与参考线 | P1 | 14 页 | 箱线图、散点回归、正态曲线、均值线 |
| G-07 | 几何标注层与证明帧 | P1 | 20+ 页 | 顶点/边/角/等长/平行/辅助线可标注 |
| G-08 | 小学学具模板 | P1 | 20+ 页 | 竖式、数位表、钟面、人民币、量角器 |
| G-09 | 位置与方向模板 | P1 | 9 页 | 数对点、方位角、路线、比例尺 |
| G-10 | 立体与空间模板 | P1 | 5+ 页 | 小正方体三视图、空间坐标系、截面标注 |
| G-11 | 集合与计数图 | P2 | 8 页 | 韦恩图、计数树 |
| G-12 | 组合/多面板 | P2 | 10 页 | 三表征、剪拼、前后对照、证明分步 |
| G-13 | SVG 元数据、主题与无障碍 | P1 | 全部图示 | title/desc/aria 可配置，深浅色与打印可用 |
| G-14 | API 版本、元数据与缓存 | P1 | 全部 | 模板/引擎版本可固定，响应可缓存 |
| G-15 | 批量、错误与限流契约 | P1 | 全部 | 部分失败可定位，未知模板有专用错误码 |
| G-16 | 输出规范、体积、确定性与安全 | P1 | 全部 | 同参数同字节，无脚本/外链，体积可控 |
| G-17 | 输出授权与可再分发 | P1 | 全部 | 明确允许缓存、改编、自托管 |
| G-18 | 预览、文档与一致性测试套件 | P2 | 内容团队 | 每个模板有示例、反例与黄金测试 |

---

## 4. P0：正确性缺陷（2026-10-22 实测）

### G-01 `fraction_bar` 不画色块

**复现参数**

```json
{
  "type": "fraction_bar",
  "params": {
    "denominator": 4,
    "numerators": [2, 3],
    "mode": "compare"
  }
}
```

**实际输出**：HTTP 200，`ok: true`，SVG 约 1 KB；`<rect>` 与 `<path>` 数量均为 0，只有「分数条」「2/4」「3/4」等文字。

**期望输出**

- 每个分数至少一条分数条，每条分成 `denominator` 格；
- 涂色格数等于对应分子；
- `compare` 模式并排显示两个分数，标出大小关系；
- `add` 模式支持异分母通分，标出通分后的等值分数；
- `multiply` 模式支持分子乘分子、分母乘分母的面积直观；
- 支持真分数、假分数、带分数，至少覆盖 `denominator ≤ 12`。

**影响页面**：分数的初步认识、分数意义、约分与通分、异分母加减、分数乘法、分数除法等 15 页以上。

**验收**：上述参数输出两条 4 格分数条，涂色总数 5 格；`denominator: 3, denominator2: 4, mode: "add"` 输出通分后的两条 12 格分数条。

### G-02 `tree_diagram` 超过 4 个球静默丢球

**复现参数**

```json
{
  "type": "tree_diagram",
  "params": {
    "group_labels": ["红", "白"],
    "group_counts": [3, 2],
    "stages": "2",
    "replace": "off"
  }
}
```

**实际输出**：一级分支只有红 1、红 2、红 3、白 1 四个，白 2 丢失；叶节点概率显示为 1/4。函数返回成功，没有任何警告。

**期望输出**

- 一级分支数等于总球数 5；
- 不放回、两步事件的叶路径数为 `5×4=20`，每叶概率 1/20；
- 放回模式按独立事件计算；
- 支持 3 步事件；
- 若超出渲染容量，返回明确错误（如 `capacity_exceeded`），不得静默减少分支或改写概率。

**影响页面**：认识概率、概率初步、随机事件、摸球试验、树状图与列表法，共 9 页左右。

**验收**：上述参数输出 5 个一级分支、20 条叶路径，每条路径概率为 1/20；容量不足时返回非 2xx 或 `ok: false`。

### G-03 `number_line` 小数被取整

**复现参数**

```json
{
  "type": "number_line",
  "params": {
    "min": 2,
    "max": 3,
    "marks": [2.5, 2.05]
  }
}
```

**实际输出**：图中刻度文字只出现 2、3，2.5 与 2.05 均被取整，无法用于小数比较。

**期望输出**

- 刻度与标注保留请求的小数精度；
- 支持 `tick_step` 控制主刻度与次刻度；
- 支持每个点单独设置标签（例如 `marks: [{value: 2.5, label: "2.5"}]`）；
- 支持分数标签或分数刻度（如 1/3、2/3）；
- 负数、跨零区间、开闭区间均正确。

**影响页面**：小数的初步认识、小数大小比较、数轴与有理数、不等式解集等 6 页以上。

**验收**：上述参数图中出现「2.5」「2.05」原样文本；`marks: [2.5]` 不得显示为 3。

### G-04 `bar_model` 标签与总量不可独立控制

**复现参数**

```json
{
  "type": "bar_model",
  "params": {
    "segments": [8, 3],
    "labels": ["甲", "乙"],
    "compare": "off"
  }
}
```

**实际输出**：图中同时显示「甲 8」「乙 3」与「总量 11」；`compare: "off"` 并未隐藏总量，自定义标签与数值重复，版面拥挤。

**期望输出**

- `show_values`：是否在分段内显示数值，默认 `on`；
- `show_total`：是否显示总量，默认 `off`；
- `compare`：是否显示差值/相差关系，默认 `off`；
- `unit`：数值单位（元、本、米等），可统一附加；
- 支持单位「1」的分数应用题线段图：总量未知、部分与整体关系清晰。

**影响页面**：按比分配、百分数、分数应用题、和差倍、工程问题等 18 页。

**验收**：上述参数输出「甲 8」「乙 3」两段，不出现「总量 11」；`show_total: "on"` 时才显示总量。

### G-05 `function_plot` 反比例函数纵轴失控

**复现参数**

```json
{
  "type": "function_plot",
  "params": {
    "kind": "inverse",
    "a": 4,
    "x_min": -6,
    "x_max": 6
  }
}
```

**实际输出**：纵轴刻度从 -50 到 50，反比例曲线被压成贴近 y 轴的两条竖线，无法观察分支与渐近线。

**期望输出**

- 默认根据函数取值自动选择纵轴范围，或允许显式 `y_min` / `y_max`；
- 反比例函数显示两支、渐近线（虚线）与关键点；
- `a` 的正负、定义域断点处理正确；
- 与一次/二次函数并排时能使用统一坐标尺度；
- 不得出现因极端采样点导致的比例失真。

**影响页面**：反比例函数、反比例应用、正比例与反比例判断、函数概念与性质，共 4 页以上；扩展到指数/对数后可覆盖 23 页。

**验收**：上述参数纵轴范围不超过约 `[-10, 10]`，两支曲线可见且渐近线为虚线；显式 `y_min: -6, y_max: 6` 时严格按请求范围渲染。

---

## 5. P1：模板能力需求

### 5.1 函数与图象（G-05）

现有 `function_plot` 只有 `linear / quadratic / inverse` 三种，无法覆盖本站 23 个函数类缺口页。建议扩展为「表达式 + 多曲线」模式，而不是继续为每种函数新增一个模板。

**参数草案**

```json
{
  "kind": "expression",
  "curves": [
    { "expression": "2^x", "domain": [-4, 4], "label": "y=2^x" },
    { "expression": "log(x)/log(2)", "domain": [0.1, 8], "label": "y=log₂x" }
  ],
  "x_min": -4,
  "x_max": 8,
  "y_min": "auto",
  "y_max": "auto",
  "asymptotes": "auto",
  "show_key_points": "on",
  "grid": "on"
}
```

**能力要求**

| 能力 | 说明 |
| --- | --- |
| 函数类型 | 指数、对数、幂、绝对值、平方根、分段函数、简单有理函数 |
| 多曲线 | 同一坐标系 1–4 条曲线，带图例与标签 |
| 定义域 | 每曲线独立 `domain`，断点不连线 |
| 纵轴 | `auto` 自适应；支持显式 `y_min/y_max` 与 `tick_step` |
| 渐近线 | 自动识别水平/垂直渐近线，虚线并标注 |
| 关键点 | 与坐标轴交点、顶点、端点、指定 `points` |
| 不等式区域 | 曲线上下方可选填充，用于方程/不等式关系 |
| 变换 | 支持 `y=f(x)+a`、`y=af(x)`、平移/翻折的静态帧 |

**代表页面**：指数函数、对数函数、幂函数、函数的概念与性质、二次函数与一元二次方程、反比例函数（多版本教材同步）、导数与单调性。

**验收**：`y=2^x`、`y=log₂x`、`y=x^3`、`y=|x|`、`y=1/x` 形状正确；多曲线共享坐标尺度；渐近线为虚线；纵轴不因极端值失真。

### 5.2 概率与统计（G-02、G-06）

| 需求 | 关键参数 | 教学用途 | 代表页面 |
| --- | --- | --- | --- |
| `tree_diagram` 扩容 | 每组最多 6 个；3 步；放回/不放回 | 摸球、抽样、三步事件 | 概率初步、认识概率 |
| `outcome_table` 扩容 | 同步支持更大样本空间 | 列表法、样本空间 | 随机事件与概率 |
| `box_plot` | `values[]` 或五数概括；异常点开关 | 四分位数、数据离散程度 | 数据的分析、集中趋势与离散程度 |
| `scatter_plot` | 点集、线性拟合、方程与 R²、残差开关 | 回归分析、相关性 | 成对数据的统计分析 |
| `normal_curve` | `mu`、`sigma`、区间阴影、3σ 标记、多曲线 | 正态分布、3σ 原则 | 正态分布、概率统计 |
| 参考线与注释 | 均值/中位数/目标线；单点标注 | 统计图读图 | 统计图表、频率分布 |
| 复式图增强 | `series[]` 已支持，补图例位置、缺失值、数据标签 | 复式折线/条形图 | 数据的表示和分析 |

**验收**：箱线图五数位置正确；散点图拟合线过均值点并显示方程；正态曲线阴影面积与标注区间一致；树状图 3 红 2 白输出 20 条等可能路径。

### 5.3 平面几何标注与证明（G-07）

本站几何缺口不是「画不出形状」，而是「画出了形状但讲不清条件」。现有三角形、四边形模板大多只有轮廓，缺少顶点、边、角、等长、平行、辅助线标注。

**建议增加统一的标注层**，让基础模板暴露命名点，再由 `annotations[]` 叠加：

```json
{
  "type": "triangle",
  "params": { "base": 6, "height": 4, "vertex_labels": ["A", "B", "C"] },
  "annotations": [
    { "type": "angle_arc", "at": "A", "from": "AB", "to": "AC", "label": "∠A" },
    { "type": "tick", "segment": ["A", "B"], "count": 1 },
    { "type": "parallel_mark", "segment": ["B", "C"], "count": 2 },
    { "type": "aux", "from": "A", "to": "midpoint(BC)", "style": "dashed" }
  ]
}
```

| 标注能力 | 说明 |
| --- | --- |
| 顶点/边标签 | `A/B/C`、`a/b/c`、边长、角度 |
| 角标记 | 圆弧、直角符号、等角弧、内外角 |
| 等长/平行标记 | 刻度线、箭头，可计数 |
| 辅助线 | 虚线、延长线、高、中线、角平分线 |
| 区域高亮 | 阴影、半透明填充，用于全等/相似对应部分 |
| 多帧证明 | `frames[]` 输出 3–5 帧，显示辅助线添加顺序 |
| 圆几何 | 弦、切线、割线、圆心角、圆周角、切线弦角、点与圆、圆与圆 |
| 尺规作图 | 圆规弧、交点、步骤编号、保留作图痕迹 |

**代表页面**：全等三角形、相似三角形、圆的基本性质、点与圆的位置关系、三角形的高/中线/角平分线、尺规作图、勾股定理多证。

**验收**：一个三角形图能同时显示顶点、边长、直角符号与等长刻度；相似三角形能标出对应角与对应边；尺规作图能按步骤输出 3 帧。

### 5.4 小学学具（G-08）

小学缺口多为「教材要求动手操作，但静态图能显著降低理解成本」的场景。建议按以下优先级补齐：

| 模板 | 关键参数 | 教学用途 | 代表页面 |
| --- | --- | --- | --- |
| `vertical_arithmetic` | 操作数、运算符、进位/退位标记、小数点对齐、长除法布局 | 多位数加减乘除、小数加减 | 两位数乘两位数、三位数乘两位数、有余数除法、小数加减 |
| `place_value_chart` | 数位级（个级/万级/亿级）、数字、高亮位、读写模式 | 大数认识、数位顺序 | 万以上数的认识、大数的读法 |
| `clock_face` | 时、分、秒针、经过时间、12/24 时制 | 认钟、经过时间 | 时间在哪里、时、分、秒 |
| `money_model` | 面额与数量、支付/找零模式 | 人民币、购物 | 欢乐购物街、认识人民币 |
| `protractor` | 角度、内外圈刻度、角的边 | 角的度量 | 角的度量、度分秒 |
| `ratio_double_line` | 两条对应数线、比的项、总量 | 比、比例、按比分配 | 比和比例、比例的基本性质 |
| `fraction_word_problem` | 单位「1」、部分/整体、比较开关 | 分数应用题 | 分数除法解决问题、分数应用题 |
| `cut_paste` | 多面板、剪拼虚线、箭头、面积守恒 | 化圆为方、完全平方、平方差 | 圆面积、完全平方公式、平方差 |
| `flow_timeline` | 并行步骤、持续时间、总时长 | 优化问题 | 沏茶、烙饼 |
| `area_unit_compare` | 大单位方格，压缩表示而非上万个 `<rect>` | 公顷/平方千米 | 公顷和平方千米 |

**验收**：`vertical_arithmetic` 正确输出 23×14 的两层部分积与进位标记；`clock_face` 8:30 的时针位置正确；`protractor` 60° 角的内外圈读数一致；`fraction_word_problem` 能表达「单位 1 未知」的线段图。

### 5.5 位置与方向（G-09）

现有 `coordinate-system` 只有坐标轴与网格，不能放点、连线、标数对。建议扩展参数：

```json
{
  "type": "coordinate-system",
  "params": {
    "x_min": 0, "x_max": 8, "y_min": 0, "y_max": 6,
    "tick_step": 1,
    "points": [
      { "x": 3, "y": 4, "label": "(3,4)", "style": "dot" }
    ],
    "segments": [["A", "B"]],
    "quadrants": "on",
    "unit": "格"
  }
}
```

| 需求 | 说明 |
| --- | --- |
| 点与数对 | 点、标签、连线、路径箭头 |
| 象限 | 四象限标注、正负方向 |
| 方位图 | 观测点、方向射线、角度、距离、比例尺 |
| 路线图 | 途经点、转向、分段距离 |
| 方格纸 | 行列标签、涂色格、数对定位 |

**代表页面**：用数对表示位置、确定位置、方向与距离、比例尺、描述路线图、图形的放大与缩小。

**验收**：数对 (3,4) 落在正确格点并显示标签；方位图能表达「北偏东 30°，5 km」；路线图按顺序连接 3 个途经点。

### 5.6 立体与空间（G-10）

| 需求 | 关键参数 | 教学用途 | 代表页面 |
| --- | --- | --- | --- |
| `cube_stack_view` | 小正方体堆叠布局、前/侧/上视图、数量标注 | 观察物体、三视图还原 | 观察物体（二）、根据三视图还原几何体 |
| `vector3d` / 空间坐标系 | 三维轴、点、向量、平面、法向量、线面角 | 空间向量与立体几何 | 空间向量、空间点线面位置关系 |
| `solid_section` 增强 | 截面多边形、阴影、隐藏线、顶点标签 | 柱锥台球截面 | 立体几何、截面 |
| `frustum` 标注 | 上下底半径、高、母线、轴截面 | 棱台/圆台 | 圆台、棱台 |

**验收**：`cube_stack_view` 能由俯视图数字还原立体并输出三视图；空间坐标系能画点、向量与一个平面；截面图能标出截面顶点与隐藏线。

### 5.7 集合、计数与逻辑（G-11）

| 需求 | 关键参数 | 教学用途 |
| --- | --- | --- |
| `venn_diagram` | 2/3 集合、交集/并集/补集高亮、元素标签 | 集合概念与运算 |
| `counting_diagram` | 分类层、选择数、乘法原理 | 计数原理、排列组合 |
| `number_line` 解集 | 在现有 `intervals` 基础上补方向箭头、无穷端点、集合记号 | 不等式解集 |

**代表页面**：集合的概念与运算、计数原理、排列与组合、充分条件与必要条件、一元二次不等式。

**验收**：三集合韦恩图能高亮 `A∩B` 并标出元素；计数树能显示「3 件上衣 × 2 条裤子 = 6 种」。

### 5.8 组合与多面板（G-12）

现有 `composition` 不足以承载「同一页里并排比较多个图」的教学场景。需要面板布局、统一编号、箭头与公共图例：

| 需求 | 说明 |
| --- | --- |
| `panels[]` | 2–4 个面板，网格布局，统一缩放 |
| 三表征 | 解析式、表格、图象同框，标出对应关系 |
| 前后对照 | 变换前/变换后、割补前/割补后 |
| 证明分步 | 3–5 帧，辅助线与结论逐步出现 |
| 公共图例 | 多面板共享颜色/线型说明 |

**代表页面**：函数三表征、勾股定理多证、完全平方公式、圆面积推导、平移/旋转/对称的连续帧。

**验收**：三表征面板中表格数值与图象点一一对应；剪拼面板能显示剪切虚线与拼接箭头。

---

## 6. 输出规范（G-13、G-16）

### 6.1 画布与比例

当前模板输出统一固定 `viewBox="0 0 240 200"`，对几何图够用，但统计图、函数多曲线和带长标签的图会被压扁。建议：

| 参数 | 建议 |
| --- | --- |
| `canvas` | `{ "width": 240, "height": 200 }`，允许 4:3、1:1、16:9 或自定义 |
| `padding` | 自动为标签留边，或显式设置 4–16 |
| `aspect` | 与 `canvas` 二选一，常用 `"4:3"`、`"16:9"`、`"1:1"` |
| 响应式 | `width/height` 可省略或输出 `100%`；保留 `viewBox` 与 `preserveAspectRatio` |
| 安全区 | 文字、箭头、标注不得越过 viewBox 边界 |

### 6.2 文字与标注

- 保留现有中文字体栈（Noto Sans SC、Source Han Sans、PingFang SC、Microsoft YaHei 等）；
- 新增 `font_scale: 0.8–1.5`，小学低年级默认放大；
- 标签避让：同一区域多个标签时自动错位，或提供 `label_offset`；
- 支持标签背景描边/白底，避免压在网格线上；
- 公式标签可选支持 `$...$`（KaTeX 语法），由调用方决定是否启用；
- 不在 SVG 中引用外部字体文件；导出 PNG 时需保证中文字形可用。

### 6.3 主题、打印与灰度

实测多个模板写死 `color="#374151"`，并依赖 `stroke="currentColor"`。建议：

| 主题 | 行为 |
| --- | --- |
| `light` | 深色线条、浅色背景，适合屏幕 |
| `dark` | 浅色线条，背景透明；对比度 ≥ 4.5:1 |
| `print` | 纯黑线、白底、隐藏线虚线、区域用纹理/灰度而非颜色 |
| `auto` | 不写死颜色，完全继承 `currentColor` / CSS 变量 |

同时要求：

- 不只靠颜色区分数据系列，提供线型/点型/图案差异；
- 最小线宽与字号在 320px 宽度下仍可读；
- 打印时不被背景色块吞掉文字。

### 6.4 无障碍与元数据（G-13）

实测多个模板（三角形、柱状图等）的 `<title>` 与 `aria-label` 都是「几何图形」，且没有 `<desc>`。建议新增：

```json
{
  "title": "三线八角",
  "desc": "两条平行线被第三条直线所截，标出同位角、内错角与同旁内角"
}
```

输出要求：

- `<title>`、`<desc>`、`role="img"`、`aria-label` 与请求一致；
- `data-template`、`data-template-version`、`data-svg-hash` 写入根 `<svg>`；
- 不在 SVG 中放脚本、事件属性、外部 `<image>`、`foreignObject`；
- 所有用户文本做 XML 转义。

### 6.5 体积、确定性与安全（G-16）

| 项目 | 要求 |
| --- | --- |
| 单图体积 | 目标 ≤20 KB（未压缩），复杂组合图 ≤40 KB |
| 元素数量 | 单图建议 ≤500 个绘图元素；大网格用图案/简化表示 |
| 坐标精度 | 统一保留 2 位小数，避免无意义的长浮点 |
| 确定性 | 相同参数输出字节级一致；当前实测已满足，请保持 |
| 无随机 ID | 不使用时间戳、随机数、递增全局 ID |
| 安全 | 转义文本；禁止脚本、外链、事件属性；兼容 CSP |
| 响应头 | `Content-Type: image/svg+xml; charset=utf-8`，支持 gzip/br |

---

## 7. API 契约（G-14、G-15、G-18）

### 7.1 认证与基础

- 认证头为 `X-API-Key`；请在文档中明确说明不支持 `Authorization: Bearer`，并返回稳定的 `invalid_api_key` 错误。
- API 不应依赖 Cookie/Session；本站只在服务端构建期调用。
- 提供 OpenAPI/JSON Schema 文档与最小请求示例。

### 7.2 模板目录

`GET /api/v1/templates` 当前已返回参数类型、范围、默认值和部分示例，这是很好的基础。建议补齐：

| 字段 | 说明 |
| --- | --- |
| `description` | 每个模板一段中文说明，当前为空 |
| `json_schema` | 完整参数 JSON Schema，便于客户端自动校验 |
| `examples` | 至少一个成功示例和一个边界示例 |
| `limits` | 元素上限、文本长度、数组长度、画布范围 |
| `version` / `since` / `deprecated` | 模板级版本与弃用状态 |
| `changelog` | 参数变更、行为修复记录 |

### 7.3 渲染与批量

- 批量接口当前按单批 ≤50 使用（如上限已调整请同步文档）；建议提升到 200，或提供异步 job + 轮询。本站下一批预计 70–90 图，50 的上限需要拆批。
- 每个 item 返回 `id` 回显、`ok`、`format`、`svg` 或结构化错误；当前已具备，请保持。
- 部分失败时整体仍返回 200，由调用方按 item 处理；同时提供 `summary: { success, failed }`。
- 支持 `Idempotency-Key`，避免网络重试造成重复计费。
- 大批量任务提供 `request_id`，便于排查。

### 7.4 错误契约

当前错误结构已包含 `code`、`field`、`message`、`hint` 与 `issues[]`，方向正确。建议补齐稳定错误码：

| 错误码 | 场景 |
| --- | --- |
| `unknown_template` | 模板 type 不存在；当前返回泛化的 `render_failed` |
| `invalid_param` | 参数类型/范围错误，带 `issues[]` |
| `unsupported_combination` | 参数单独合法但组合不支持 |
| `capacity_exceeded` | 树状图/表格超出渲染容量 |
| `rate_limited` | 触发限流，附 `Retry-After` |
| `internal_error` | 服务端异常，可重试 |

原则：**不允许「成功返回一个降级图」**。如果无法按请求渲染，应返回错误或在响应中给出显式 `warnings`，不能静默丢数据、改概率或改刻度。

### 7.5 版本与可复现

- 请求与响应都携带 `schema_version`；
- 新增 `template_version` 与 `engine_version`；
- 请求可固定模板版本（如 `template_version: "2.1"`），保证旧内容可重渲染；
- 弃用提前 6 个月公告，旧版本至少保留 12 个月；
- 本站已缓存 450 个 SVG，版本固定后才能安全替换或保留旧图。

### 7.6 缓存、限流与预览

- `GET /templates` 当前返回 `Cache-Control: no-store`；渲染接口已返回 `ETag` 与 `Cache-Control: private, max-age=3600`，这是好的基础。建议补充 `svg_hash`/`Content-MD5`，并支持 `If-None-Match`，让构建管线可以按内容哈希缓存与复用。
- 限流响应头 `X-RateLimit-*` 已存在（实测 150/次），请补充 429 的 `Retry-After` 与批量计数规则。
- 提供 `preview_url` 或编辑器深链，方便内容团队人工抽检。
- 响应建议增加 `svg_hash`、`template`、`template_version`、`warnings`、`render_ms`，便于缓存与质量追踪。

---

## 8. 授权与可再分发（G-17）

LibreMath 的内容以 CC BY 4.0 发布，图示会随页面被镜像、打印、收进讲义，并被 AI 检索。请明确：

1. **输出授权**：是否允许自由使用、修改、再分发、商业使用与自托管；建议采用与 CC BY 4.0 兼容的授权，或明确授予这些权利。
2. **署名方式**：本站当前在图注中写「绘图能力由 GeoFigure 提供」并链接官网；如贵方有指定署名格式，请给出。
3. **无水印**：本站需要干净的教学图；不以强制水印作为授权条件。
4. **离线缓存**：明确允许将 SVG 缓存进静态站点、随站点镜像分发。
5. **字体与素材**：SVG 内不得包含无授权的第三方字体、图片或图标；中文字体使用系统字体栈。
6. **隐私**：构建期 API 调用不携带学生数据；不需要 Cookie 或用户账号。

---

## 9. 验收与交付

### 9.1 黄金测试用例

建议 GeoFigure 为以下用例建立自动化回归，本站也会在接入前逐项复验：

| 编号 | 用例 | 期望 |
| --- | --- | --- |
| A-01 | `fraction_bar` 4 等分、分子 2/3、compare | 两条 4 格分数条，涂色 5 格，无空白图 |
| A-02 | `tree_diagram` 3 红 2 白、两步不放回 | 5 个一级分支、20 条叶路径、每叶 1/20 |
| A-03 | `number_line` marks [2.5, 2.05] | 原样显示小数，不取整 |
| A-04 | `function_plot` inverse a=4, x∈[-6,6] | 纵轴自适应，两支曲线与渐近线可见 |
| A-05 | `function_plot` y=2^x 与 y=log₂x | 形状、定义域、渐近线正确，共享坐标尺度 |
| A-06 | `bar_model` compare off | 不显示总量/差值，标签不重复 |
| A-07 | `box_plot` 五数概括 | 箱体、须、异常点位置正确 |
| A-08 | `scatter_plot` 线性拟合 | 拟合线、方程、R² 正确 |
| A-09 | `normal_curve` μ=0, σ=1, 阴影 ±1σ | 阴影覆盖 68.3% 区域并标注 |
| A-10 | 三角形标注 | 顶点、边长、直角、等长刻度同时正确 |
| A-11 | 圆几何 | 切线、弦、圆周角关系正确 |
| A-12 | `cube_stack_view` | 俯视图数字可还原三视图 |
| A-13 | `vertical_arithmetic` 23×14 | 两层部分积、进位标记正确 |
| A-14 | `coordinate-system` 点 (3,4) | 点与标签落在正确格点 |
| A-15 | 同一参数渲染两次 | SVG 字节一致，hash 相同 |
| A-16 | `title` / `desc` / `theme` | 元数据写入，dark 对比度 ≥4.5:1 |
| A-17 | 未知模板 | 返回 `unknown_template`，不是 `render_failed` |
| A-18 | 超容量树状图 | 返回 `capacity_exceeded`，不静默丢球 |

### 9.2 站点侧验收

每批图接入后执行：

```bash
node scripts/validate-content.mjs
corepack pnpm check
corepack pnpm build
node scripts/check-links.mjs
```

并在本地 `dist` 上检查：

- 每页 SVG 内联、无第三方图片请求；
- 375px 与 320px 宽度无横向溢出；
- 图注可独立说明结论，不含「如图所示」这类空话；
- 打印预览为黑白时仍能区分线条与区域；
- 页面无控制台错误，构建体积在预算内。

### 9.3 建议里程碑

| 阶段 | 内容 | 预期解锁 |
| --- | --- | --- |
| M1（2–3 周） | G-01 至 G-05 的修复部分、G-13 的 title/theme | 分数、概率、数轴、线段图、反比例约 45 页（含重叠） |
| M2（4–6 周） | G-05 的函数族扩展、G-06 至 G-10、G-14 至 G-17 | 函数、统计、几何标注、小学学具、位置方向约 70 页 |
| M3（持续） | G-11、G-12、G-18 | 集合计数、组合多面板、预览与测试套件 |

---

## 附录 A：本轮 42 个模板使用频次

| 模板 | 数量 | 模板 | 数量 | 模板 | 数量 |
| --- | ---: | --- | ---: | --- | ---: |
| `bar_chart` | 23 | `bar_model` | 18 | `line_chart` | 13 |
| `right_triangle` | 9 | `function_plot` | 9 | `parallelogram` | 6 |
| `area_model` | 6 | `pie_chart` | 6 | `angle` | 6 |
| `rotation` | 6 | `balance_equation` | 5 | `tree_diagram` | 5 |
| `reflection` | 5 | `number_line` | 4 | `translation` | 4 |
| `coordinate-system` | 4 | `cylinder_three_view` | 4 | `circle_line_position` | 4 |
| `triangle` | 4 | `histogram` | 4 | `outcome_table` | 3 |
| `sector` | 3 | `unit_circle` | 3 | `cuboid` | 3 |
| `circle` | 2 | `cuboid_three_view` | 2 | `cylinder` | 2 |
| `isosceles_triangle` | 2 | `rhombus` | 2 | `parallel_transversal` | 2 |
| `square` | 2 | `trapezoid` | 2 | `tangent_family` | 2 |
| `cuboid_net` | 1 | `cube_net` | 1 | `cone_net` | 1 |
| `rect` | 1 | `sphere` | 1 | `cube` | 1 |
| `stem_leaf` | 1 | `parabola` | 1 | `conic_family` | 1 |

## 附录 B：缺口页面分类（代表性页面）

| 类别 | 代表页面 |
| --- | --- |
| 函数与图象 | `def/zhi-shu-han-shu`、`def/dui-shu-han-shu`、`def/mi-han-shu`、`def/fan-bi-li-han-shu-de-ying-yong`、`def/er-ci-han-shu-yu-yi-yuan-er-ci-fang-cheng`、`textbook/renjiao-bixiu-yi-zhi-shu-han-shu-yu-dui-shu-han-shu` |
| 概率与统计 | `def/sui-ji-shi-jian-yu-gai-lv`、`def/zheng-tai-fen-bu`、`def/hui-gui-yu-du-li-xing-jian-yan`、`textbook/beishida-qixia-gai-lv-chu-bu`、`textbook/suke-jiushang-shu-ju-de-ji-zhong-qu-shi-he-li-san-cheng-du` |
| 平面几何证明 | `textbook/renjiao-bashang-quan-deng-san-jiao-xing`、`textbook/beishida-jiushang-tu-xing-de-xiang-si`、`def/chi-gui-zuo-tu`、`textbook/zhejiao-jiushang-yuan-de-ji-ben-xing-zhi`、`def/san-jiao-xing-de-gao-zhong-xian-yu-jiao-ping-fen-xian` |
| 位置与方向 | `def/yong-shu-dui-biao-shi-wei-zhi`、`def/yong-fang-xiang-he-ju-li-que-ding-wei-zhi`、`def/bi-li-chi`、`def/miao-shu-lu-xian-tu`、`textbook/renjiao-wushang-wei-zhi` |
| 小学数与运算 | `def/fen-shu-de-chu-bu-ren-shi`、`def/xiao-shu-de-da-xiao-bi-jiao`、`def/yi-fen-mu-fen-shu-jia-jian-fa`、`def/bi-he-bi-li`、`def/ti-ji-dan-wei-jian-de-jin-lv` |
| 立体与空间 | `def/gen-ju-san-shi-tu-huan-yuan-ji-he-ti`、`def/kong-jian-wei-zhi-guan-xi`、`def/kong-jian-xiang-liang`、`textbook/beishida-sishang-wo-men-sheng-huo-de-kong-jian-er` |
| 集合、计数与逻辑 | `def/ji-he`、`def/ji-shu-yuan-li`、`def/pai-lie-yu-zu-he`、`def/chong-yao-tiao-jian`、`textbook/renjiao-bixiu-yi-ji-he-yu-chang-yong-luo-ji-yong-yu` |
| 应用与模型 | `model/huan-xing-pao-dao-mo-xing`、`model/huan-yuan-wen-ti-mo-xing`、`model/ying-kui-mo-xing`、`textbook/beishida-sanshang-cheng-chu-fa-de-ying-yong-er` |

## 附录 C：P0 复现参数汇总

```json
{
  "items": [
    {
      "figure": {
        "schema_version": 1,
        "mode": "template",
        "template": {
          "type": "fraction_bar",
          "params": { "denominator": 4, "numerators": [2, 3], "mode": "compare" }
        }
      },
      "format": "svg"
    },
    {
      "figure": {
        "schema_version": 1,
        "mode": "template",
        "template": {
          "type": "tree_diagram",
          "params": {
            "group_labels": ["红", "白"],
            "group_counts": [3, 2],
            "stages": "2",
            "replace": "off"
          }
        }
      },
      "format": "svg"
    },
    {
      "figure": {
        "schema_version": 1,
        "mode": "template",
        "template": {
          "type": "number_line",
          "params": { "min": 2, "max": 3, "marks": [2.5, 2.05] }
        }
      },
      "format": "svg"
    },
    {
      "figure": {
        "schema_version": 1,
        "mode": "template",
        "template": {
          "type": "function_plot",
          "params": { "kind": "inverse", "a": 4, "x_min": -6, "x_max": 6 }
        }
      },
      "format": "svg"
    },
    {
      "figure": {
        "schema_version": 1,
        "mode": "template",
        "template": {
          "type": "bar_model",
          "params": { "segments": [8, 3], "labels": ["甲", "乙"], "compare": "off" }
        }
      },
      "format": "svg"
    }
  ]
}
```

## 附录 D：当前 70 个模板的能力分组

| 分组 | 模板 |
| --- | --- |
| 平面图形 | `triangle`、`right_triangle`、`isosceles_triangle`、`equilateral_triangle`、`rect`、`square`、`parallelogram`、`trapezoid`、`right_trapezoid`、`isosceles_trapezoid`、`rhombus`、`regular_polygon`、`circle`、`sector`、`angle`、`point`、`segment`、`line`、`parallel_lines`、`parallel_transversal`、`parallel_zigzag` |
| 立体图形 | `cuboid`、`cube`、`cylinder`、`cone`、`triangular_prism`、`quadrilateral_prism`、`triangular_pyramid`、`quadrilateral_pyramid`、`sphere`、`frustum`、`solid_section` |
| 三视图与展开图 | `cube_three_view`、`cuboid_three_view`、`cylinder_three_view`、`cone_three_view`、`triangular_prism_three_view`、`quadrilateral_pyramid_three_view`、`cube_net`、`cuboid_net`、`cylinder_net`、`cone_net` |
| 图形变换 | `translation`、`rotation`、`reflection` |
| 解析几何与函数 | `coordinate-system`、`ellipse`、`hyperbola`、`parabola`、`unit_circle`、`vector`、`function_plot`、`circle_line_position`、`circle_circle_position`、`conic_family`、`tangent_family` |
| 统计 | `bar_chart`、`line_chart`、`pie_chart`、`histogram`、`stem_leaf` |
| 概率 | `tree_diagram`、`outcome_table` |
| 小学学具 | `base_ten_blocks`、`ten_frame`、`number_line`、`fraction_bar`、`area_model`、`balance_equation`、`bar_model` |

---

## 附录 E：文档变更记录

| 日期 | 变更 |
| --- | --- |
| 2026-10-22 | 基于 184 幅新配图与当前 API 实测，汇总 P0 缺陷、模板缺口、输出规范与 API 契约；取代 2026-10-18 版本中未闭环部分 |
