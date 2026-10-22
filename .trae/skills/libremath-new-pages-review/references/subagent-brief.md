# 子代理审查 brief 模板

派 Task（general_purpose_task）时整段复制，替换【】内容。一条消息内并行派多个，互不重叠。

```text
你是 libremath 数学知识站内容审查员，按站点内置审查 skill 对【N】个新增【集合类型】页面做「审查+直接修复」。

【必读文件（先读）】
1. /home/itopidea/文档/libremath/.trae/skills/libremath-content-review/SKILL.md（四维审查、16 条检查清单、三条铁律）
2. /home/itopidea/文档/libremath/.trae/skills/libremath-content-review/references/lessons.md（历史教训，重点【点名本批同族条目，如 F01/F02、B14/B15、X08】）
3. /home/itopidea/文档/libremath/.trae/skills/libremath-content-batch/references/frontmatter-template.md（curriculum 合法值、年级教材对照）

【审查范围：N 个文件（全部在 /home/itopidea/文档/libremath/src/content/<目录>/）】
【文件 1 slug（不含扩展名）】、【文件 2】、……
（按主题分两组列出，如「高中批 7」「小学批 7」）

【执行要求】
1. 逐文件过检查清单，重点：
   - 数值复算：frontmatter 的 examples.positive/negative、faq 与正文每个例题、对比表数字逐个重算（含中间步骤），不得抽样；negative 反例必须按所述错法真算一遍，且错法须正是该条声称的错因。
   - 教材编排：用 Grep 与 src/content/textbook/ 对应页 frontmatter 的 title/grade/term/unit 逐字段核对 evidence（章号、章名、§节号、启用学期）；高中必修一≈10上、必修二≈10下、选必一≈11上、选必二≈11下、选必三≈12上。
   - related/concepts 引用名在 src/data/concepts.yaml 全文（name/aliases/concepts 字段）核实存在，死链要删。
   - curriculum 必须在 src/data/taxonomy.yaml 合法。
   - 学段适配：不裸用更高学段术语（如初中页写「斜率」须加学段注；小学不出现负数指数/大括号）；grade 取全页最高知识依赖。
   - 绝对化断言逐处评估；关键算理配家长可复述的具体例子。
   - MDX 安全：表格内不用裸 |（用 \lvert\rvert）；正文裸 < > 包进 $...$；YAML 列表项无英文冒号空格；单引号标量内无双反斜杠；summary 20–120 字符；数学环境内不放全角标点。
2. 三条铁律：准确优先（拿不准只登记疑点不改）；面向家长和老师；最小改动。不动 author/reviewer/status/slug；实际修改的文件把 updated 刷新为【当天日期】。
3. 不要运行 pnpm/build/validate 等构建命令（主控统一跑），不要改 concepts.yaml 等数据文件（发现问题只报告）。
4. 只改分配给你的文件，不扩散。

【最终返回（中文）】
- 逐文件结论：☑无问题 / ✓已修复N处 / ⚠留疑点
- 每条修复一行：【文件名:行号或小节】｜【错误类型(知识性/题干/学段适配/表述/MDX)】｜问题描述（家长对照课本或计算会发现什么）｜修改前→修改后
- 未改动疑点清单（区分：待纸质教材核 / 需主控裁决 / 需 textbook-batch）
- 每页数值复算关键结果摘录（一两句）
```

## 派发要点

- 每代理 12–14 个文件；同主题（如同为高中或同为小学）尽量归同一代理，便于它复用同一批 textbook/ 页结论。
- 两代理文件清单不得重叠；concepts.yaml 双方都只读，冲突由主控收口。
- 子代理返回后主控必做：evidence 变更与 textbook/ 复核、别名冲突消解、3–5 处修复成文抽查（见 SKILL.md 第 4 步）。
