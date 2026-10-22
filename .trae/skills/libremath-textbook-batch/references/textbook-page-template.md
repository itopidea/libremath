# textbook 页 frontmatter 与正文模板

> 用法：复制本模板新建 `src/content/textbook/renjiao-<volume>-<zhang-slug>.mdx`，按本批核实的节目录填写。所有字段受 `src/content.config.ts` 的 Zod schema 约束。

## frontmatter

```yaml
---
title: 人教版X年级X册第X章《章名》教材同步学习指南
slug: renjiao-<volume>-<zhang-slug>        # 与 textbook-map.yaml 中该章 slug 完全一致
summary: 按人教版（2024 审定）X年级X册第X章编排，梳理……的学习顺序与易错点。   # 20-120 字符；含 LaTeX 整串用单引号
tags: [教材同步, X年级上/下, 章主题词, 人教版]
grade: 9
term: 上          # 章在哪册就写哪册；章移册时必须同步改（如概率从九上移九下）
concepts: [...]   # 与 textbook-map.yaml 该章 concepts 对齐，全部须已登记
prerequisites:
  - 已学完第 X 章……
  - 本页按教材小节顺序组织，不替代教材原文
pitfalls:
  - 3 条起步
examples:
  positive:
    - "纯中文、无反斜杠的条目用双引号"
    - '含 $\LaTeX$ 反斜杠命令的条目必须用单引号包裹'
  negative:
    - "……"
faq:
  - q: 这一章在教材中的位置？
    a: 人教版（2024 审定）X年级X册第X章，YYYY 秋/春起使用；（如有结构变迁在此说明）。
  - q: 本章最重要的考点是什么？
    a: ……
  - q: 学完本章接哪一章？
    a: ……
related: [...]   # 只引 concepts.yaml 已登记名/别名，宁少勿错
curriculum: [领域·主题]
textbook:
  - version: 人教版（2024 审定）
    unit: X年级X册 第X章《章名》（YYYY 秋/春起使用；含 X.1 … / X.2 …（X.2.1 … / X.2.2 …））
evidence:
  - 人教版（2024 审定）X年级X册第X章《章名》（YYYY 秋/春起使用）
author: 王老师
reviewer: 李老师
status: review   # 新页一律 review，门禁确认后才转 published
updated: YYYY-MM-DD
---
```

## 正文五段（h2 标题固定，不可用「易错/正例/反例/FAQ」作词）

```markdown
## 定义

本章的学习主线：**A → B → C → D**。

用 1-2 段说清本章在教材中的位置、研究对象与核心思想（不重复 frontmatter）。

## 学习顺序

| 小节 | 核心任务 | 关键产出 |
| --- | --- | --- |
| X.1 … | … | … |

顺序不能颠倒：……（1-2 句依赖说明）

### X.1 小节名

任务是……。核心结论用粗体；公式独占 $$…$$。

### X.2 小节名

……

## 本章的三条主线结论

1. **结论名**：……
2. **……**：……
3. **……**：……

补一句指出哪几条最易混、失分集中在哪。

## 自测

先自己判断，再看答案：

1. 题干？——答案（含关键算式）
2. ……（共 6 题，覆盖各小节与易错点）

答对 5 题以上概念过关；第 X、Y 题出错说明……还需重过。

## 学完本章之后

本章在板块中的定位：

- **第 X+1 章《…》**：衔接关系
- **中考/高中延伸**：……
- **综合题套路**：……

以一句口诀/动作反应收尾。
```

## 自检红线

- 节目录（unit 字符串、学习顺序表、### 小节）三处必须与阶段 1 双源核实结果完全一致。
- concepts 与总账该章 concepts 一一对应；挂靠名（同 slug 多名）也合法。
- 比较符号写 `$<$`、`$>$`；表格中绝对值 `$\lvert\rvert$`。
- examples/faq 中每条半角双引号成对；含反斜杠一律单引号 scalar。
```
