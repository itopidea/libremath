# libremath 教材同步实施计划

## 背景与目标

为 libremath 项目建立完整的 K12 教材同步体系，覆盖人教版（2024 审定）小学 1-6 年级、初中 7-9 年级、高中必修+选必。核心任务：

1. 创建 textbook 集合页面（章节同步学习指南）
2. 对照教材章节补齐缺失的 def/theorem/formula 概念页
3. 建立章节 ↔ 概念页的双向映射，确保内容完整性

## 现状

* 279 页内容：def 121 / theorem 53 / formula 14 / model 62 / glossary/story 等 28 / textbook 1

* 标杆页：`src/content/textbook/renjiao-qixia-shishu.mdx`（七下《实数》）

* 概念主表：`src/data/concepts.yaml` 281 条

* 版本字典：`src/data/editions.yaml` 仅登记人教版（义务教育）

* 质量门禁：Zod schema + 5 道检查（check/build/validate-content/check-links/size-report）

## 总体架构

### 内容组织粒度

| 学段      | 粒度   | 页数估算   | slug 规范                 |
| ------- | ---- | ------ | ----------------------- |
| 初中 7-9  | 一章一页 | \~31 章 | `renjiao-{册码}-{章关键词}`   |
| 高中必修+选必 | 一章一页 | \~18 章 | `renjiao-a-{册码}-{章关键词}` |
| 小学 1-3  | 一册一页 | 6 册    | `renjiao-{册码}`          |
| 小学 4-6  | 一册一页 | 6 册    | `renjiao-{册码}`          |

册码：qishang/qixia/bashang/baxia/jiushang/jiuxia/bixiu-yi/bixiu-er/xuanbi-yi/xuanbi-er/xuanbi-san/liushang 等

### 映射机制：textbook-map.yaml

新建 `src/data/textbook-map.yaml` 作为单一事实源：

```yaml
- volume: qishang
  grade: 7
  term: 上
  edition: 人教版（2024 审定）
  in_use: 2024 秋起
  chapters:
    - no: 1
      title: 有理数
      slug: renjiao-qishang-youlishu   # null 表示未建
      concepts: [有理数, 数轴, 相反数, 绝对值]  # 须在 concepts.yaml 登记
      curriculum: [数与代数·数与式]
```

链路：总账 concepts → textbook 页 frontmatter concepts → autolink 自动内链 → 概念页

### 缺口补全流程

每批 textbook 页创建时：

1. 从总账取章节 concepts 清单
2. 检查哪些概念未建页（slug=null 或 concepts.yaml 中无对应页）
3. 优先补建缺失的 def/theorem/formula 页
4. 再创建 textbook 页并关联所有概念

## 分批计划（14 批，约 55 章 + 补缺口）

| 批次  | 内容                 | 页数 | 说明                                                                             |
| --- | ------------------ | -- | ------------------------------------------------------------------------------ |
| P0  | 基础设施               | 0  | 建 textbook-map.yaml 全量总账；editions.yaml 登记人教 A 版；validate-content.mjs 加规则 20-22 |
| B1  | 七上 6 章             | 6  | 有理数/整式/一元一次方程/几何图形初步 等                                                         |
| B2  | 七下 5 章             | 5  | 相交线/实数/平面直角坐标系/二元一次方程/不等式 等（《实数》已建）                                            |
| B3  | 八上 5 章             | 5  | 三角形/全等/轴对称/整式乘法/分式 等                                                           |
| B4  | 八下 5 章             | 5  | 二次根式/勾股定理/平行四边形/一次函数/数据分析 等                                                    |
| B5  | 九上 5 章             | 5  | 一元二次方程/二次函数/旋转/圆/概率初步 等                                                        |
| B6  | 九下 4 章             | 4  | 反比例函数/相似/锐角三角函数/投影与视图 等                                                        |
| B7  | 必修一 5 章            | 5  | 集合/函数/指数对数/三角函数 等                                                              |
| B8  | 必修二 5 章            | 5  | 平面向量/复数/立体几何/统计/概率 等                                                           |
| B9  | 选必一 4 章            | 4  | 空间向量/直线与圆/圆锥曲线 等                                                               |
| B10 | 选必二 4 章            | 4  | 数列/导数/计数原理 等                                                                   |
| B11 | 选必三 4 章            | 4  | 随机变量/成对数据 等                                                                    |
| B12 | 小学 6 上+6 下         | 2  | 分数/比例/圆 等                                                                      |
| B13 | 小学 5 上+5 下         | 2  | 小数/方程/多边形面积 等                                                                  |
| B14 | 小学 4 上+4 下+3 上+3 下 | 4  | 大数/角/面积/分数初步 等                                                                 |

**预计总页数**：\~55 章 textbook 页 + \~50-80 页补缺口概念页

## 质量标准（最高红线）

每页 textbook 必须满足：

* 正文 ≥1500 字（对标标杆页 1800 字）

* 含「学习顺序表」（小节×核心任务×关键产出）

* 逐小节精讲（每节 200-300 字）

* 主线结论 3 条

* 自测 5-6 题带诊断

* 「学完本章之后」前后章链接

* pitfalls ≥3、faq 3-5、evidence 含审定年份

* 先 `status: review`，人工复核后改 `published`

补缺口概念页（def/theorem/formula）：

* 按现有批量流程（libremath-content-batch skill）

* 每批 10-12 页，与 textbook 批次交错进行

* 优先级：textbook 页引用的未建概念 > 教材章节其他概念

## 门禁增强（P0 实施）

在 `scripts/validate-content.mjs` 新增：

* **规则 20（error）**：textbook 页 evidence 年份须与 textbook\[].version 一致

* **规则 21（error）**：textbook 页必须在 textbook-map.yaml 登记且章号章名一致

* **规则 22（warning）**：输出总账中 concepts slug=null 的缺口清单

## 执行流程（每批）

1. **对账**：从 textbook-map.yaml 取章节，确认 concepts 全部登记（未登记先补）
2. **补缺口**：创建缺失的 def/theorem/formula 页（10-12 页/批）
3. **写 textbook**：按标杆页体例创建章节页（5-6 页/批）
4. **排雷**：中文冒号、表格 `\lvert`、裸尖括号、LaTeX 单引号包裹
5. **门禁**：用户手动跑 `pnpm check && pnpm build && validate && check-links && size-report`
6. **回写**：总账 slug 从 null 改为实际 slug

## 风险与依赖

* **D1 九年级教材**：2024 审定九上 2026 秋刚启用，九下 2027 春未到；B5/B6 可能需按已公布目录写并注明待核

* **高中人教 A 版**：editions.yaml 需先登记，B7-B11 依赖

* **build 资源**：3.7GB 内存 + swap，build 3-8 分钟，门禁串行跑

* **总账维护**：textbook-map.yaml 靠规则 21 强制与页面同步

## 关键文件

* `src/data/textbook-map.yaml`（新建，章节总账）

* `src/data/editions.yaml`（补登人教 A 版）

* `scripts/validate-content.mjs`（加规则 20-22）

* `src/content/textbook/renjiao-qixia-shishu.mdx`（标杆页）

* `.trae/skills/libremath-content-batch/SKILL.md`（批量流程）

## 验证方式

每批完成后：

1. `node scripts/validate-content.mjs` 输出缺口清单（规则 22）
2. `node scripts/check-links.mjs` 确认无死链
3. 抽查 2-3 页 textbook 页 dev 实测（HTTP 200 + 内链正常）
4. 总账中本批章节 slug 全部非 null

