---
name: libremath-new-pages-review
description: libremath 新增页面专项复审——圈定新批 MDX，派并行子代理按四维清单直接修复，主控复核教材事实与概念表冲突，跑门禁并回写台账。用户说审查新增加的页面或复审新建批次时使用；全站轮审用 libremath-content-review。
---

# libremath 新增页专项复审

对「刚批量建出来的一批页」做收口审查。与 libremath-content-review 的区别：后者按目录字母序每 15 个一批轮审全站；本技能只审**指定时间窗/指定批次**的新页，采用「子代理并行审查修复 + 主控复核高风险点」模式，一批 28 页约 10 分钟。

## 触发判断

- 「审查新增加的 XX 页面」「这批新建页复审一下」「新页过一遍审查 skill」→ 用本技能。
- 无明确新增范围、要继续全站轮审批次 → 用 libremath-content-review 的台账续跑。
- 用户同时要建页 → 先 libremath-content-batch 建完再过本技能。

## 标准流程

### 1. 圈定范围（主控，不凭记忆）

三种来源，取并集：

1. 用户给的名单（最优先）。
2. 按时间戳：`ls -la --time-style=+%Y-%m-%d src/content/<目录>/*.mdx | awk '$6>="起始日"'`；注意排除外部并行改动（看文件内容确认是否本批）。
3. 按批次注释：`src/data/concepts.yaml` 末尾的「# XX批次（formula 挂靠）」注释块，其 slug 列表即页面清单。

核对每个 slug 对应文件真实存在；最终清单存 /tmp 供子代理 brief 引用。

### 2. 读基线（主控必读）

- `.trae/skills/libremath-content-review/references/lessons.md`（末尾最新条目，提取本批同类页面教训给子代理）
- `.trae/skills/libremath-content-review/references/review-ledger.md`（确认这些页没被审过，避免重复）

### 3. 派并行子代理（每代理 12–14 个文件）

用 Task 工具 general_purpose_task，一条消息内并行派出（28 页派 2 个、40 页派 3 个）。brief 用 [references/subagent-brief.md](references/subagent-brief.md) 模板，必须包含：

- 必读三件：content-review 的 SKILL.md、lessons.md（点名同族教训条目）、content-batch 的 frontmatter-template.md
- 明确文件绝对路径列表（整批清单）
- 授权直接修复 + 三条铁律（准确优先/面向家长老师/最小改动，不动 author/reviewer/status/slug，改动页 updated 刷当天）
- 禁止跑构建命令、禁止改 concepts.yaml（发现问题只报告）
- 返回格式：逐文件 ☑/✓N/⚠ + 每条修复一行（位置｜错误类型｜问题｜修改前→修改后）+ 留疑点 + 数值复算摘录

### 4. 主控复核（子代理返回后，不可省）

子代理会漏掉跨页事实，主控必须亲自核：

1. **年级/章号变更**：每条 evidence/grade/term 修改，Grep `src/content/textbook/` 同名页 frontmatter 的 title/grade/term 复核（子代理可能引错姊妹页）。
2. **concepts.yaml 冲突**：新批次 name/aliases 与既有条目交叉（别名撞后续批次正式名最常见）；确认后主控直接消解（删歧义别名或改名），并在台账记录。
3. **高风险知识修复抽查**：打开 3–5 处改后成文，重点看推导链条、负号、边界取等（n=1、a=0 类退化值）、对称区间是否真的对称。
4. 留疑点中「需 textbook-batch / 纸质教材核」的，不阻断，登记台账全站疑点汇总。

### 5. 门禁（主控统一跑，子代理不跑）

```bash
corepack pnpm check 2>&1 | tail -5
NODE_OPTIONS=--max-old-space-size=3072 corepack pnpm build > /tmp/libremath_build_review.log 2>&1; echo "EXIT=$?"   # 后台
node scripts/validate-content.mjs 2>&1 | grep -E "合计|error"
node scripts/check-links.mjs 2>&1 | tail -2
grep -rl 'class="language-math math-display"' dist --include=*.html | wc -l   # 必须 0
node scripts/size-report.mjs 2>&1 | tail -2
```

- check 若报**组件** TS 错误（如外部在建组件缺 d.ts），看文件 mtime 确认非本批内容，登记疑点不替作者改，以 vite build EXIT=0 为准。
- build 约 2–6 分钟，后台等通知，看日志 `EXIT=` 判真结果。
- 页数应 = 构建前 + 新增数（先数 dist 或用 validate 的合计）。

### 6. 回写台账与教训

- review-ledger.md：在对应目录批次表追加新批次行（命名接续，如 formula 在 F02 后续 F03、F04），格式「N 文件：✓x、☑y；修复 N 处（要点）；疑点 N」；在文件后部写逐文件结论小节；新疑点追加到「全站疑点汇总」续号。
- lessons.md：新模式追加 `[YYYY-MM-DD] 模式｜判别方法｜正确处理`；同一模式此前已出现过的标注同族；误报标「勿再犯」。

### 7. 汇报

表格给：范围页数、修复分类计数（知识性/学段编排/表述/MDX）、最严重的 5–10 条、门禁数字、留疑点清单（文件链接用绝对路径）。

## 本技能沉淀的高频坑（brief 时按页面类型点名）

- 2024 版初中章号：反比例函数在九上第二十七章、概率在九下第三十四章《随机事件的概率》、不等式七下第十一章、整式乘法八上第十六章（幂 16.1，除法/零指数在十八章 18.4）、二次根式八下第十九章、一次函数八下第二十三章、数据分析八下第二十四章。
- grade 取全页最高知识依赖（如一次函数+反比例合页 → grade 9 上）。
- 对称分布区间概率：区间两端不关于 μ 对称时不能整段套 0.6827/0.9545，拆半相加。
- 导数单调性判据只能写充分方向 ⇒（x³ 反例）。
- 边界断言代入退化值（超几何修正因子 n=1 取 1、√(a+b) 在 a=0 取等）。
- 应用例题数值过生活常识（速度、人数、金额）。
- concepts.yaml 登记 aliases 前先 grep 全表 name+aliases 去重。
- 误报防范：站点 formula/theorem 通行同行 `$$…$$`，不要按「$$ 独占行」批量重排；组件 TS 错误不算内容错误。
