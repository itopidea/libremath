# 间隔复习自测卡 · 站内落地方案 v1.2

读者：在 libremath 仓库内执行的实现方（未参与前期讨论，故本文自包含）。
目标形态：**不新建仓库、不新建站点，作为 libremath 站内的一组静态页面实现**。
状态：T1–T4 已实现并通过验收（见 §8）；§7 的「前置概念软提示（priorConcepts）」刻意延后、尚未实现。所有字段与数字均为 2026-11-03 对本仓库的实际读取结果，非推测。

> **数字口径统一（2026-11-03，T2 收尾复测）**：本文 §4 与旧版 §8 里的 **686 张 / judge 78 张 / fixerror 96 张** 是**闸门与 `MAX` 收紧过程中的中间态**，已按最后一次 `node scripts/build-review-packs.mjs` 报告订正为 **498 张（cloze 98 / qa 276 / judge 66 / fixerror 58）**，当前 `MAX = { cloze 1, qa 2, judge 2, fixerror 1 }`。以脚本实时输出为准，改规则后必须重跑报告再回写本文。

> **v1.2 决策记录（2026-11-03，T1 生成器实测后的规则修订，不新增依赖、不改主干）**：
> - §4 T-c：judge 的失效风险不止"答案永远是不对"，更在**题干句式不对称**（误解侧是行为描述、正确侧是陈述句）。已加"可判命题闸门"，两侧不同类则整条不出卡；报告打印两条可猜测度自检。
> - §4 T-d：`examples.negative` 实测是"示范＋讲解"复合句，**不能当选择题选项**（讲解自带判词）。该型由"反例识别"改为**改错卡（fixerror）**：题面只取示范段，讲解段进背面。
> - §4 数量：M1 实测 **498 张**（v1 估算 911；中途一次读数为 686，是 judge/fixerror 闸门与 `MAX` 尚未收紧完的中间态），差距来自上面两道闸门、各型 `MAX` 取数上限与 cloze 29% 跳过率，属预期内的"宁缺毋滥"。
> - §8 T1：已实现并挂进 `build`；`scripts/build-review-packs.mjs` 的覆盖率报告是后续每次发布的对账基线。

> **v1.1 补丁记录（2026-11-03，全部基于对本仓库的实测复核，不改变方案主干）**：
> - §3：教材单元关联实测命中率 83%（>70%），"单元顺序"卖点保留；多版本歧义 98/115，必须钉默认版别（判据交给 T1 脚本）。
> - §4：T-a 填空规则放宽为按序试 `concepts[]`、再试 `title`；T-c/T-d 补实测素材数。
> - §5：新增"索引排除"（pagefind / sitemap）与数据缓存建议；入口挂载改为条件渲染；深链定义空队列回退。
> - §6：卡片记录增 `slug`/`cardKey`；packVersion 对账策略提前定死。
> - §7：盒 1 改会话内重排队、不落盘未来 dueAt。
> - §8：T1 报告扩展（样本人工目检、pack 体积、cloze 跳过率）；T2/T4 验收相应加项；测试分层（仓库无 jsdom）。
> - §2/§10：允许清单增"sitemap 一行 filter"；2026-11-03 拍板**放行**（含 §5 表述同步）；撤除清单同步。

---

## 0. 为什么在站内做（决定方案形状的三条事实）

1. **卡片素材已经是本仓 frontmatter 的必填字段。** `src/content.config.ts` 的 `baseFields` 强制 `pitfalls` ≥1 条、`faq` 3–5 条、`examples.positive` ≥1 且 `examples.negative` ≥1、`prerequisites` ≥1 条。实测 878 条已发布条目中 **878 条同时具备非空 pitfalls 与 ≥3 条 faq（100%）**，即"卡片库"不需要任何人工编写，只需编译。
2. **正文在本仓可获得。** 页面通过 `const { Content, headings } = await render(entry)` 拿全文 MDX。跨仓库导出（`scripts/export-data.mjs` 的 `libremath.json`）只含 frontmatter、无 `body`，因此**公式推导步骤卡、定理正文填空卡这类卡型只有站内做才可能实现**。这是选择合并的核心技术收益。
3. **本仓是纯静态内容站，零交互岛。** 实测 `grep -rn "client:" src/pages src/components src/layouts` 无任何命中，`package.json` 无 React/Svelte/Vue 依赖。全仓唯一的客户端脚本是 `src/layouts/BaseLayout.astro` 里的主题切换（`is:inline` 引导 + `<script>` 逻辑，localStorage 键 `lm-theme`，`try/catch` 包裹）。**这条决定了：不得为复习器引入 UI 框架或第一个 `client:` 岛屿。**

---

## 1. 目标与非目标

目标：学生学完一个知识点后，能用本站把它变成可复习的卡片，并按间隔重复调度回来重做。首屏零成本——选年级即有卡，不需要注册、不需要自建卡组。

非目标（明确不做）：账号与云同步、Service Worker、教师端与班级、单词/古诗背诵、AI 出题、学习报告仪表盘、签到等级徽章、FSRS 算法。

验收指标：

| 指标 | 目标 | 测法 |
|---|---|---|
| 首启到完成第一组 20 张 | ≤ 90 秒 | 本地人工计时，每次发布前测一遍 |
| 复习器页 HTML | < 80 KB | `pnpm check:size`（阈值 `LIMIT_KB = 80`，见 `scripts/size-report.mjs:12`；注意该门禁超阈**只警告不阻断**，`size-report.mjs:39`） |
| 复习器 JS bundle | < 45 KB gzip | 构建后量 `dist/_astro/*.js` 中新增分片 |
| D7 复习完成率 | ≥ 25% | **本地计算 + 人工回报**，见 §9 的隐私口径 |
| 现有门禁 | 全部不破 | 见 §8 |

---

## 2. 硬约束（违反任一项即停下说明成本，不要先改）

- **不新增依赖。** 不引入 React/Svelte/Vue，不引入 `client:` 岛屿。复习器用原生 TypeScript 写成一个 Astro 页面内的 `<script>`（Astro 会打包并 hash），或独立 `src/scripts/review/*.ts` 模块由页面 `<script>` import。KaTeX 已在依赖（`katex ^0.16.11`），构建期可用。
- **不挂 Service Worker。** 内容站的 SW 会接管全站 878 个页面的更新可见性，属事故级风险。本方案接受"离线不可用"，用长缓存的 JSON 分片缓解。
- **不修改这些文件**：`src/plugins/*`（section-cards / katex-runtime / autolink 是全站 rehype 链，注释已写明为绕开构建期内存问题而设计）、`astro.config.mjs`、`scripts/export-data.mjs`、`scripts/validate-content.mjs`、`src/content.config.ts`。
- **允许清单两处（均已确定）**：① `public/_headers` 增加一段匹配 `/fuxi/data/*` 的规则（见 §5），追加而非改写；② `astro.config.mjs` 给 `sitemap()` 加一行 `filter` 把 `/fuxi/` 排除出 sitemap——**2026-11-03 拍板：放行**（实测已装的 @astrojs/sitemap 3.7.4 不支持逐页 frontmatter 排除，这是唯一不动核心逻辑的排除路径）。两处都要把理由与 diff 写进提交说明；② 随 T2 单独成段 diff，方便按 §10 回滚。
- **不改任何 `.mdx` 内容文件。** 卡片 100% 由现有 frontmatter 字段编译得出；发现某字段不适合成卡，就在生成器里跳过并计数，不要回头改内容。
- **只取 `status === 'published'`。** 沿用既有过滤式 `getCollection(type, ({ data }) => import.meta.env.PROD ? data.status === 'published' : true)`（见 `src/pages/def/[slug].astro:13`）。
- **构建内存纪律。** 开发机实测 3699 MB 总量 / 1006 MB available。生成器不得对各集合做重复全量扫描——统一一次 `getAllEntries()`（`src/utils/collections.ts`）取齐；`pnpm build` 已带 `NODE_OPTIONS=--max-old-space-size=3072`，新脚本挂在它之后运行，不并行。
- **命名与文案。** 对外一律简体中文，路径前缀 `/fuxi/`（内部文件名可用英文）。键名沿用仓库前缀约定 `lm-`（现有 `lm-theme`）。

---

## 3. 数据来源（实测盘点）

`dist/libremath.json` → `entries` 878 条，字段齐备可直读；或站内直接用 `getCollection`。

按类型：textbook 314、def 267、model 99、theorem 56、formula 54、story 38、idea 19、application 14、problem 10、guide 7。

按学段：小学（1–6）356、**初中（7–9）342**（g7 101 / g8 142 / g9 139）、高中（10–12）110、未标 30。

可用于成卡的字段：`title` `summary` `concepts[]` `prerequisites[]` `priorConcepts[]` `curriculum[]` `pitfalls[]` `examples{positive[],negative[]}` `faq[{q,a}]` `grade` `term` `tags` `url`；`textbook` 类型另有 `textbook{edition, edition_name, stage, revision, grade, term, volume_title, unit_no, chapter, chapter_slug, counterparts}`。

**参与成卡的类型** = `def` + `theorem` + `formula` + `model` + `idea` + `application` + `problem` = **519 条**（`textbook`/`story`/`guide` 不做卡：它们是导航与叙事文体，`pitfalls` 是编写规范产物而非学科误解，且会把卡片量灌水）。

⚠️ **v1.1：此点已实测，结论更新**：内容型条目确实**没有** `textbook` 字段（实测 `def` 条目带 `textbook` 的数量 = 0），但 `dist/libremath.json` 里已经带了现成的 join 材料——`textbook_map`（315 章，每章含 `concepts[]`）。用 `concepts`+`title` 对章节概念做精确匹配，g7/g8 内容条目实测命中 **83%（115/138）> 70% 阈值**：**保留"按教材单元顺序排卡"卖点**，不为此退化。剩余问题是**多版本歧义**（98/115 命中多个版别的章节）：T1 脚本必须打印歧义分布，生成器钉一个"默认版别"作唯一排序基准（常量写死，不要让同一张卡在不同构建里跨版别漂移）。不要先写 UI 再发现排不了序。

---

## 4. 卡型定义

每型给出确切来源字段与生成规则。`MAX` 是每条目每型的取数上限，用于抑制 faq/pitfalls 全取导致的卡片通胀。

**对外名称统一叫「填空」，不写「挖空」**（站主定的用词口径，与「作图 / 做图」同一类）。内部卡型 id 仍是 `cloze`，不改——它是数据字段，改了会让已生成的 pack 与浏览器里的历史 schedules keying 对不上。用户可见处只有 `getTypeName()` 的标签与说明文案，都已按「填空」落。

**T-a 概念填空（cloze）**
来源：`summary` + `concepts[]`。规则（v1.1 放宽）：**按序尝试 `concepts[]`**，取首个在 `summary` 中完整出现的术语并替换为 `{{c1::术语}}`；若全部未出现，退而尝试 `title`；仍未出现才跳过该条目并计数上报（cloze 实际跳过率进 T1 报告——`concepts[]` 存在不等于必然出现在 summary 文本里）。正面只留一句做了填空的定义，背面为完整 `summary`。术语名是规范名，匹配确定性强，不需要 NLP。

**T-b 问答（qa）**
来源：`faq[]`，`MAX = 2`。正面 `q`，背面 `a`。最传统的一型，作为兜底。

**T-c 辨析判断（judge）——本方案的招牌，但有一个必须解决的失效陷阱**
来源：`pitfalls[]` + `examples.positive`/`summary`，`MAX = 2`（1 对 + 1 错）。pitfall 原文就是学生真实误解的表述（实测抽样 `def/chang-fang-xing` 的 pitfalls 含"认为正方形不是长方形""把方向放歪的长方形当成不是长方形"）。

> ⚠️ **陷阱有两层。** 第一层是答案频率：pitfall 直接成题时正确答案永远是"不对"。第二层更隐蔽，是 **2026-11-03 实测暴露的句式不对称**：误解侧天然是行为描述（"把 X 当成 Y""只看平均数下结论""漏掉负号"），正确侧天然是陈述句（"2x+1、0、a 都是代数式"）——1:1 配平只解决第一层，学生读句式照样能盲选。另有一条：本仓 pitfall 常写成"误解：讲解"，讲解直接落在题干里等于把答案写在题面上。

**对策三条（已实现）**：① 1:1 配平——每条出 1 对 1 错，`truthValue` 写进卡数据；② **可判命题闸门**——误解侧先按"："切出主张段并剥掉前导语（认为/误以为/以为…），再要求它是命题句式（含"是/不是/大于/等于/属于…"）且不含行为词（把/当成/漏掉/忘记/混淆/直接/一律…）；正确侧用**同一条闸门**扫 `examples.positive`（前 3 条）再退到 `summary`。两侧同类才出卡，任一侧不过则整条不出 judge——宁缺毋滥；③ 题干只留主张，被切掉的讲解段进背面（错卡背面 = 该条目的讲解或正确表述；对卡背面 = 原条误解全文）。
>
> 代价与效果（M1 实测，T2 收尾复数）：judge 出卡条目 33/138（24%），66 张；可猜测度自检——纯按句式判别命中率 **54.5%**、纯按长度判别 **60.6%**，都接近瞎猜，说明该型不再可盲选。这两个自检是报告里的常驻项，改规则时必须复看。

**T-d 改错卡（fixerror）——由"反例识别"改型，2026-11-03 实测决策**
来源：`examples.negative`，`MAX = 1`。**为什么不做成选择题**：v1.1 那句"全站 59% 够 4 项"是按数量估的，读原文才知本仓 negative 是"错误示范＋讲解"复合句（"由 $-2x>6$ 得 $x>-3$——除以负数未变号，正确结果是 $x<-3$"）。这种串进选项必漏：作答案时它自证（带"是错的/应为"），作干扰项时可被反向排除；放宽到 3 选项也救不了（49 张里题面自带判词的占三成以上）。
>
> **改型后的规则**：按 `——｜—｜：` 切分，示范段做题面（"下面这一步错在哪里？（条目名）＋示范段"），讲解段做背面；示范段若仍带判词（错/不对/应为…）先剥掉，剥后长度不合规或压根切不出结构则跳过并计数。这是生成式回忆卡，没有选项可猜，且正好用上 negative 里最值钱的那半句。M1 实测 58 张（80 条切不出可判结构、或示范段剥掉判词后长度不合规被跳过），`MAX=1` 下的素材池 73 张；全站上限 222/519 条、281 张素材——M2 扩全学段时 `MAX` 提到 2 即可，不必弃型。

**T-f 正文步骤卡（derivation）——只有站内能做，放最后**
来源：`render(entry)` 的正文（`theorem`/`formula` 的分步推导）。跨仓库路线拿不到，属合并方案的独占收益。放 T3 之后：需要构建期遍历正文、且 KaTeX 处理有内存风险，先确认 T-a…T-e 的量已够用再动。

数量估算（v1.2 按生成器实测校准）：M1 初一初二 138 条 → **548 张** = cloze 98 + qa 276 + judge 78 + fixerror 96。v1 估的 911 张偏高，差额来自 judge 句式闸门（276→78）、T-d 改型（原 4 选项规则实际只出 4 张）、T-e 实测价值低（138 张高中段才高，M1 弃用）、cloze 三源皆不中跳过 40 条。全站推算按同比例 ≈ 2000 张量级，M2 扩学段时以报告为准。

---

## 5. 路由与页面

| 路径 | 产出 | 说明 |
|---|---|---|
| `/fuxi/` | SSG 壳 | 入口：选年级（当前 = 七/八/九年级，来自 `REVIEW_PACK_GRADES`）+ 说明"进度只存本机" |
| `/fuxi/7/` `/fuxi/8/` `/fuxi/9/` | SSG 壳，每年级一页 | 复习器本体，`getStaticPaths` 只建有卡包的年级。HTML 内**不内联卡片数据**，运行时 fetch `/fuxi/data/g7.json` |
| `/fuxi/data/g{N}.json` | 构建期生成到 `dist/` | **manifest**（版别、章节序、分片清单）。客户端先取它，再按 `shards` 取分片 |
| `/fuxi/data/g{N}-{s\|x\|u}[-a\|b].json` | 构建期生成到 `dist/` | 卡片分片，按 `term`（上/下/未标）切，单片再超 400 KB 就按卡型二分。实测最大 `g9-s.json` 255.3 KB / gzip 29.5 KB，全部达标 |

`public/_headers` 追加规则（对应 §2 允许清单①，v1.1 给出具体建议）：`/fuxi/data/*` → `Cache-Control: public, max-age=3600`。文件名不带 hash，该 TTL 同时是内容修订的传达延迟上限，不要拉到天级；客户端 packVersion 对账（§6）再兜一层。

卡片数据的 KaTeX **在构建期用 `katex.renderToString` 预渲染成 HTML 字符串**存进 JSON，客户端只注入预渲染结果、不在浏览器加载 KaTeX。这是对包体和构建内存都最优的做法。纪律：只处理行内式，`try/catch` 包裹，失败则退化为纯文本并计数（不要因一条坏公式让构建崩掉）。

**索引排除（v1.1 新增，必做）**：`/fuxi/` 壳页没有实质内容，不应进站内搜索与 sitemap。
- pagefind：壳页根节点挂 `data-pagefind-ignore`（pagefind 官方排除属性），同时挡住头部导航与页脚文本。验收：preview 站内搜索 `/fuxi` 不返回复习页。
- sitemap：已拍板放行（§2②）——`astro.config.mjs` 给 `sitemap()` 加一行 `filter: (url) => !new URL(url).pathname.startsWith("/fuxi/")`。除该选项外，已装版本没有别的逐页排除路径。验收见 §8 T2。

**入口挂载（唯一确定要改的现有模板，T4 单独提交）**：在 `src/layouts/KnowledgePage.astro` 的 pager 区块之前插入一个纯静态组件 `src/components/KnowledgeReviewEntry.astro`，约 10 行、零 JS，内容为"把这一节变成自测卡 / 复习这一节 →"并链到 `/fuxi/{grade}/#from-{slug}`。这是全站 800+ 知识页共同的获客入口，也是本方案成立的分发理由，不要省掉。**条件渲染（v1.1）**：组件仅在 `grade` 属于"已生成 pack 的年级"（当前 g7/g8/g9）且条目类型在 `REVIEW_CARD_SOURCE_TYPES` 里时渲染链接，无数据年级不出入口，不留"一点就 404"的死链；`[grade]` 路由的 `getStaticPaths` 同样只建有数据的年级。此挂载改动核心布局，必须做成**可独立回滚的单独 commit**。

> 命名落地说明：`src/components/ReviewEntry.astro` 是 `/fuxi/` 首页的**年级选择块**，概念页入口是 `src/components/KnowledgeReviewEntry.astro`，两个组件都在 §5 的索引排除范围内。两者的共同事实来源是 `src/utils/review-deck.ts`（年级、卡源类型、深链形状、年级文案），构建期生成器 `scripts/build-review-packs.mjs` 的 `BUILD_GRADES`/`CONTENT_TYPES` 一旦与它漂移，由 `src/scripts/review/__tests__/review-deck.test.ts` 直接读生成器源码比对并报错红灯。

主导航**不加** `/fuxi/` 入口（按站内既定偏好：导航区不放实验性或不可稳定访问的标签），等指标达标再议。

深链 `#from-{slug}`：从概念页进来时把该条目的卡排到队列首位，其余按到期时间排。这个细节决定了"看完即练"能不能闭环，值得实现。**空队列回退（v1.1）**：该条目实际无卡时，回退为正常队列并在首屏加一行说明（`#deck-note`），不做"点进来看到空队列"的死路。过滤靠卡记录的 `slug` 字段（§6），稳定可依赖。

实现口径（T4 落地后补）：落位函数 `seatLinkedCards(cards, schedules, queue, slug)` 不只看今日队列——该条目的卡若没到期、或今日额度已被占满，也会被拉进队首，**宁可当日张数略超 dailyTarget**，否则点"复习这一节"进来仍要做别人的卡。顺序是「深链节 → 自录卡 → 常规队列」；落位后 `history.replaceState` 抹掉哈希（保留 query），刷新不会重复抢排。另一处必要妥协：`#from-{slug}` 不是页面元素 id，而卡片数据在 `astro build` 之后才生成，复习页编译期拿不到 slug 列表，所以 `scripts/check-links.mjs` 加了一条只认「目标页 `/fuxi/{数字}/` + 锚点 `from-` 前缀」的豁免（目标页存在性照旧校验，其它锚点不受影响）。

---

## 6. 客户端数据模型与导出格式

优先 IndexedDB，`localStorage` 只做设置与轻量状态（键前缀 `lm-`，一律 `try/catch`，沿用 `BaseLayout.astro:235` 的写法）。

```
M1 无选择题型卡（§4 T-d 已改为生成式改错卡），故卡记录不含 `options`/`answerIndex`；`truthValue` 仅 judge 使用。

DB name: lm-review  (version 1)
  cards        keyPath 'id'      {id(=cardKey), cardKey(slug+type+序号，跨构建稳定), slug, deckId, type, frontHtml, backHtml, sourceUrl, sourceTitle, truthValue?, seedOrder}
  schedules    keyPath 'cardId'  {cardId, box, dueAt, lastReviewedAt, lapses, rating}
  reviews      keyPath 'id'      {id, cardId, at, rating, ms}     // append-only，将来算遗忘曲线用
  customCards  keyPath 'id'      {id, front, back, createdAt}     // 学生自建错题
settings (localStorage)          lm-review-graded, lm-review-target, lm-review-pack-version
```

**packVersion 对账（v1.1，策略在 T2 开工前定死）**：启动时比较 `lm-review-pack-version` 与 JSON 自带的 `generatedAt`。不一致时**按 `slug` 整体换卡**：新生成的卡组写入 cards 表；schedules 保留 cardKey 存活者的 box/dueAt/lapses；cardKey 消失的孤儿 schedules 删除（reviews 是 append-only 历史流，保留不删）。只有定了这条，T3 的"导入后盒位与到期时间完全一致"才是确定性的，深链按 `slug` 过滤才有稳定锚点。

**导出格式必须与站点无关**（这是为"将来若搬去独立站、用户进度不用重来"预留的唯一成本，现在做很便宜）：

```json
{ "format": "lm-review-export-v1", "exportedAt": "2026-11-03",
  "packVersion": "<libremath.json 的 generatedAt>",
  "schedules": [], "customCards": [], "settings": {} }
```

导出/导入一个 JSON 文件，UI 上明示"换设备或清理浏览器数据会丢失进度，请定期导出"。**不要把这句话藏起来**——不挂 SW、不做同步的代价必须由文案承担。

安全：卡片 `frontHtml/backHtml` 来自构建期自有内容，可 `innerHTML`。但 `customCards` 是用户输入，**必须走 `textContent` 或先转义**；用户卡里的 `$...$` 数学在 M1 不做渲染（要渲染就 `katex.render` 到独立空节点并捕获 `ParseError`），严禁把用户输入拼进 HTML 字符串。

**schema 修订（v1.2，T2 实测踩出来的两条）**：

1. `reviews` 表**不能**用 `keyPath: 'cardKey'`——那会让一张卡只能有一条历史记录，第二次评分时 `store.add()` 抛 `ConstraintError`，`handleRating` 在 `await` 处中断，复习器表现为「点了评分按钮页面不动」，且因为 Promise 被拒绝而 `onclick` 没有 catch，控制台只留一条 unhandled rejection，症状和「按钮没绑上事件」几乎一样。改为 `{ autoIncrement: true }` + `cardKey`/`timestamp` 两个非唯一索引，`DB_VERSION` 升到 2，`onupgradeneeded` 里识别旧结构（`upgradeTx.objectStore('reviews').keyPath === 'cardKey'`）后 `deleteObjectStore` 重建；历史数据本身每卡至多一条、无保留价值。**不要用 `db.getObjectStore()`**，TypeScript 的 lib.dom 未声明它，在版本变更事务上用 `req.transaction.objectStore()`。
2. **所有写操作的 promise 必须同时接 `tx.onabort`**。只写 `req.onerror` 时，事务被中止的分支会让 promise 永不 settle，页面就是纯假死。`indexedDB.open` 同理要接 `onabort`/`onblocked`，并在失败时把缓存的 `dbPromise` 置空，否则一次失败永久锁死后续所有操作。

**对账作用域修订（v1.2）**：`reconcilePackVersion()` 不能在分片循环里逐片调用。分片只是体积切分，`validCardKeys` 的合法域是**整个年级的卡片全集**；逐片调用时第一个分片会把其它分片的 schedules 全判成孤儿删掉，等于每次 packVersion 变更丢一大半进度。正确顺序：读完所有分片汇总 `validCardKeys` → 用 `pack.packVersion` 调一次对账 → 再建队列。

---

## 7. 调度器

**Leitner 5 盒**，间隔 `[10 分钟, 1 天, 3 天, 7 天, 16 天]`。三档自评：忘了 → 盒 1 且 `lapses++`；想起来了 → 进一盒；太简单 → 进两盒。核心逻辑约 80 行，无依赖。

**盒 1 不落未来 dueAt（v1.1）**："10 分钟"实现为**会话内立即重排队**（闭 tab 即随会话丢弃这部分进度），避免下次打开冒出"幽灵卡"；进盒 2 起才首次写 `schedules` 持久化。今日队列的补齐顺序沿用 §3 的默认版别章节序，形成稳定学习路径。

今日队列：`dueAt <= now` 的卡优先，不足 `dailyTarget`（默认 20）则从新卡池按 §3 的顺序补齐。同一批次内**混排卡型**，避免连续出现同型导致的模式猜测（尤其 §4 的 judge 陷阱）。

前置提示（用 `priorConcepts`，软提示不硬锁）：当一张卡知识点的前置仍处盒 1/2，在背面加一行"建议先复习《___》"。可复用 `src/utils/resolve-links.mjs` 的 `buildConceptIndex()` 与 `resolveLinks()` 拿到既有内链能力，不要重写概念匹配。
**T2 未实现，明确留待后续**：卡片 schema（§4 的 pack 产物）根本没有携带 `priorConcepts` 字段，生成器没往卡片里写；复习器要做得先回 T1 扩字段并重建这 498 张卡。T2 验收时已确认这是唯一一条没落地的 §7 要求，不是做漏了而是刻意延后——它的收益（背面加一行提示）远低于改 schema + 重跑生成器的成本。

不做 FSRS。判断标准写在 §10。

---

## 8. 分期任务与验收

**T1 · 生成器与覆盖率报告（先做，且单独可验收）——✅ 已完成 2026-11-03**
新增 `scripts/build-review-packs.mjs`：读集合 → 按 §4 规则编译卡片 → 打印**每型产出数、跳过数与跳过原因分布（含 cloze 实际跳过率）、judge 配平率与两条可猜测度自检、教材章节关联命中率矩阵与默认版别选定依据** → 构建期 KaTeX 预渲染 → 写 pack。实测后对交付形态做了两处必要修订：① 卡片文件是 **manifest（`g{N}.json`，`lm-review-pack-index-v1`：grade/packVersion/defaultEdition/chapters/shards）+ 按 `term` 的分片（`g{N}-{s|x|u}.json`，`lm-review-pack-shard-v1`）**，单片超 400 KB 再按卡型自动二分（a：cloze+qa；b：其余）；② 每次运行先清理上一轮的分片文件，避免规则变更后留下孤儿分片。
挂进 `package.json` 的 `build`，位置在 `export-data.mjs` 之后、`pagefind` 之前。
**同时产出人工可检的样本卡集（v1.1）**：每型前 20 张（题干+答案+`truthValue`）写到 `/tmp/review-preview.html`（不进 dist、不进仓库），人工目检文案自然度、填空替换落点、干扰项是否明显离谱——数字救不了坏文案，这是 T1 真正的闸门。
验收：跑 `pnpm build`，输出覆盖率数字；judge 配平率若 < 80% 则本型不上线（宁可少一型）；样本目检通过。**这一步不产出任何 UI，是刻意的设计——数据结论会影响后面所有实现。**
> 实测结果（2026-11-03，T2 收尾复测）：`pnpm build` exit 0，M1 138 条 → **498 张**（cloze 98 / qa 276 / judge 66 / fixerror 58），分片最大 231.1 KB / gzip 25.8 KB，KaTeX 预渲染 0 失败 0 退化；两次运行分片逐字节一致（排序与 seed 稳定，是 §6 对账与 §5 深链的前提）；`validate`/`check:links`/`check:katex`/`check:size`/`test` 全部无回归。judge 未触发"配平率 < 80% 不上线"（配平 100%），但按 §4 的句式闸门把出卡条目压到 24%，这是为了堵住句式泄漏主动付的代价。

**T2 · 复习器页面 —— ✅ 已完成 2026-11-03（除 §7 前置概念软提示，见上）**
新增 `src/pages/fuxi/index.astro`、`src/pages/fuxi/[grade].astro`、`src/scripts/review/*.ts`（队列、刷卡、评分、IndexedDB 封装）、`src/components/ReviewEntry.astro`。落地 §5 索引排除与条件渲染、§6 packVersion 对账、§7 盒 1 会话内策略。
实现分层（v1.1）：纯逻辑（升降盒/dueAt/建队列/seed 洗牌）放独立模块，IndexedDB/DOM 只做薄胶水——仓库有 vitest 但**无 jsdom**，测试必须能在 node 环境跑。
验收：本地起服走通「选年级 → 20 张 → 组末小结」；刷新后进度不丢；`pnpm check:size` 该页 < 80 KB（该门禁只警告，见 §1 注）；preview 站内搜索 `/fuxi` 不出现复习页（data-pagefind-ignore 生效）；§2② 已拍板放行：`sitemap-index.xml` 分片不含 `/fuxi`；复习器 JS 分片 < 45 KB gzip：对 `dist/_astro/*.js` 新增块人工量一次（现有脚本不覆盖这项）。

> **T2 实测结果（2026-11-03，browser-use 在 4321 preview 服上逐张点击验证）**
> 「选年级 → 20 张 → 组末小结」走通；一轮 37 次自评（忘了 19 / 想起来了 9 / 太简单 9）后正常收尾并出组末小结。
> 刷新后进度不丢：库里 53 条 schedules（盒 2 有 37、盒 3 有 16，**盒 1 为 0 条**，§7 不落盘成立），刷新后队列首位正确落到第一张未评过的卡 `xiang-yu-mo-xing#qa-0`。
> `reviews` 57 条中有 24 条是同卡重复 → append-only 成立。
> 体积：`/fuxi/7` `/fuxi/8` 各 28.8 KB（29462 B，< 80 KB 门禁），`/fuxi/` 7.7 KB（7878 B）；复习器逻辑用 `define:vars` 内联进 HTML（**不产出独立 `_astro/*.js` 分片**），内联脚本 20.2 KB / gzip 6.3 KB，远低于 45 KB 上限——这项验收改为量内联脚本，别再去找 JS 分片。
> `sitemap-0.xml` 不含 `fuxi`（0 命中）；pagefind 检索 `Leitner / 今日复习队列 / 导出进度备份 / 间隔复习 / 选年级` 均**不再返回 `/fuxi/`**（壳页 `<main>` 补挂 `data-pagefind-ignore` 后才通过，见下）。
>
> **T2 期间修掉的四个真 bug**（都已带回归测试或实测证据）：
> ① §6 的 reviews 表 keyPath 写错，第二次评分必抛 ConstraintError，复习器点按钮假死；
> ② 写操作只接 `req.onerror` 不接 `tx.onabort`，事务中止时 promise 永不 settle；
> ③ 对账在分片循环里逐片调用，第一个分片会把其它分片的进度当孤儿删掉；
> ④ **对账作用域漏了「各年级共用同一个 IndexedDB」这个事实**——按「全库 key − 本年级合法 key」判孤儿，等于进 `/fuxi/7` 就把八年级进度全删。改为按 slug 收口（新增 `src/scripts/review/reconcile.ts` 的 `findOrphanKeys()`）：只有 slug 出现在当前 pack 里的 key 才有资格被判孤儿，宁可让整条目消失的进度残留，也不跨年级误删。实测种 4 条（1 真孤儿 + 2 外年级 + 1 正常）后刷新：删 1 留 3，总数 54 → 53。
> 另修：`/fuxi/index.astro` 壳页漏挂 `data-pagefind-ignore`（§5 早就写了这条，做漏了）；`public/_headers` 补上 §5 要求的 `/fuxi/data/*` → `max-age=3600`；§7 会话内重排队原先**根本没生效**（`showNextCard` 只在 `currentIndex >= queue.length` 时收工，忘了的卡再也不会出现），现补 `buildRefillQueue()` + 3 轮上限（`MAX_REFILL_ROUNDS`），并把「不拿 dailyTarget 补新卡」写进注释——否则今日 20 张会变成停不下来的会话。
> 测试：新增 `src/scripts/review/__tests__/inline-parity.test.ts`——把 astro 内联脚本的「调度器 + 队列 + 对账」区间原样取出求值，与 `.ts` 模块逐一对拍。**这条必须有**：浏览器里跑的是内联副本，`.ts` 模块不上线，只改一边就会红。T2 收尾时 31 个断言（scheduler 10 / queue 7 / reconcile 6 / parity 8），T3/T4 后合计 **73 passed**（parity 18 / queue 11 / custom 11 / export 10 / scheduler 10 / reconcile 6 / review-deck 7），全部 node 环境跑，不依赖 jsdom。
> 调试用的临时外壳在 `/tmp/make-harness.mjs`：把 src 的骨架+内联脚本灌进已构建的 `dist/fuxi/7/index.html` 生成 `dist/_harness.html`，改一次逻辑只需秒级重跑，避开 12 分钟全量构建（`astro dev` 在这台机器上起不来：项目文件数超过 inotify watch 上限，报 ENOSPC）。

**T3 · 错题自建卡 + 导出导入 —— ✅ 已完成 2026-11-03**
新增 `src/scripts/review/custom.ts`（`escapeReviewText`/`createCustomCard`/`customToCard`）、`src/scripts/review/export.ts`（`normalizeImport`/`buildExportPayload`，格式 `lm-review-export-v1`）、`src/scripts/review/__tests__/{custom,export}.test.ts`；`[grade].astro` 尾部加 `#toolbox`（自录卡表单 + 列表 + 导出/导入）。IndexedDB 升到 v2 加 `customCards` store；导入改成**单事务** clear+put，避免「清完写失败」把进度删光。
安全边界：自录卡是用户输入，列表一律 `textContent`，进卡片 `innerHTML` 前只经 `escapeReviewText`（先转义 `&<>"'` 再换行转 `<br>`，顺序反了 `<br>` 自己会被转义）；M1 自录卡不渲染公式，题面 placeholder 明写「纯文本」。
自录卡进度不被 pack 更迭清掉的原理：`id`/`slug` 都是 `custom-<ts36>-<rand>`，`findOrphanKeys` 按 slug 收口时天然跳过它。
验收：新增一条自录卡 → 参与今日队列 → 导出 JSON 含该卡 → 清空站点数据 → 导入 → 盒位与到期时间完全一致。
> 实测（browser-use + `dist/_harness.html`）：录 `<img src=x onerror=alert(1)>` 与 `<script>alert(document.cookie)</script>` 两张危险样本 → 全文原样可见、DOM 里 0 个 `img`/`script` 节点；自录卡答「忘了」后库里盒 1 仍为 0 条（§7 不落盘对自录卡同样成立）；导出 10205 B / 62 条进度 + 1 张自录卡；`deleteDatabase` 清空后走真实 file input 导入，逐字段比对 `identicalSchedules`/`identicalCustom` 均为 true，settings 与 packVersion 一并恢复，导入后自录卡重新排到队首（`1 / 21`，题型徽标「自录卡」）。

**T4 · 概念页入口挂载与深链 —— ✅ 已完成 2026-11-03**
新增 `src/utils/review-deck.ts`（卡包年级/卡源类型/年级文案/深链形状的唯一事实来源）、`src/components/KnowledgeReviewEntry.astro`（概念页尾部入口，纯静态零 JS）并挂进 `src/layouts/KnowledgePage.astro` 的 pager 之前；`[grade].astro` 的 `getStaticPaths` 改由 `REVIEW_PACK_PATHS` 驱动，队列组装改走 `seatLinkedCards` + `parseFromHash`，新增 `#deck-note` 落位说明。`scripts/check-links.mjs` 为 `#from-{slug}` 加了一条窄豁免（见 §5）。
验收：从任一 `def` 页点入口，队列首位是该条目卡片。无 pack 的年级不渲染入口（条件渲染，§5）；深链进入无卡条目走空队列回退（§5）。
> **T4 实测结果（2026-11-03，真 dist + 4321 静态服 + browser-use）**
> 全量 `pnpm build` exit 0，962 页 / 837 秒。带入口的页面 **138 个**（def 63 / model 26 / theorem 24 / formula 14 / problem 6 / application 5，idea 19 页全是小学或无年级所以 0 个），与生成器报告「M1 范围 138 条」逐条对齐；按目录统计「七/八年级卡源页 138 → 带入口 138，缺口 0」，反向也成立（卡包 138 个 slug 全部有入口页，无孤立卡）。
> 反向死链为零：138 条 `#from-{slug}` 全部能在**对应年级**的卡包里取到 slug（g7=51、g8=87）；九年级及以上 def 页抽查 74 个、story 10 个七/八年级页、guide/textbook 全部 0 入口。
> 真机点击闭环：`/def/you-li-shu/` 入口（计算样式 `rgb(248,250,252)` 底 + 品牌蓝 CTA，说明 scoped CSS 与 Tailwind 类都进了构建产物）→ `/fuxi/7/#from-you-li-shu` → 地址栏被 `replaceState` 收成 `/fuxi/7/`，`#deck-note` 显示「已把《有理数的概念与分类》的 5 张卡片排在最前面」，进度从 `1 / 20` 变 `1 / 25`（该节 5 张全被捞回队首，首位徽标「填空」）。
> 空队列回退：`#from-ku-mi-ma`（不存在的 slug）→ 提示「这一节还没有生成卡片，下面是今天的常规队列」，队列仍是 20 张、正常开局，不是死路。
> 体积与索引：`/fuxi/7` `/fuxi/8` 各 52.8 KB（< 80 KB 门禁），内联脚本 43.7 KB / **gzip 13.2 KB**（< 45 KB 上限，2026-11-03 九年级上线后复测；早先记的 37.1 KB 是自录卡与导入功能合入前的量）；`/fuxi/` 8.0 KB。pagefind 语料里没有复习 UI 文案（概念页入口块挂了 `data-pagefind-ignore`，没把这句话灌进语料）；`sitemap-0.xml` 不含 `fuxi`。
> 门禁：`validate` exit 0、`check:links` 35001 条内链**无死链**（豁免生效后仍校验目标页存在性）、`check:katex` 879 页 36445 条公式无缺陷、`check:size` 仅告警、`test` 73 passed。

**M2 第一步 · 卡包扩到九年级 —— ✅ 已上线 2026-11-03**
年级范围只有两处：生成器 `BUILD_GRADES` 与页面 `REVIEW_PACK_GRADES`（后者被 `[grade].astro` 的 `getStaticPaths`、概念页入口的条件渲染、`/fuxi` 年级选择块共用）。改这两处即可，复习器本体、卡片 schema、队列与对账逻辑一行没动——这正是 §5 把范围收敛成单一事实来源想要的结果。
`MAX` 保持 1（fixerror/judge 不加倍），因此 **g7/g8 的分片逐字节不变**：改完后单跑生成器，`diff -rq` 只见 4 个 `g9*` 新增文件，存量用户的 cardKey、进度与看到的卡片内容都不受影响；`packVersion` 仍是 `2026-11-03`，连对账都不会触发。
生成器报告（九年级）：卡包范围 236 条 → **826 张**（cloze 160 / qa 472 / judge 104 / fixerror 90），其中 g9 = **328 张**（九上 200 / 九下 125 / 未标 3）。质量闸门照旧：judge 配平率 100%、可猜测度 52.9%（越接近 50% 越安全）、出卡条目 52/236（22%）；cloze 跳过率 32.2%（76/236 三源皆不中）；人教版章节命中 175/236（74%）；KaTeX 0 失败 0 退化。分片最大 `g9-s.json` 255.3 KB / gzip 29.5 KB（< 400 KB 规则，未触发按卡型二分）。
顺手统一了一处用户可见文案：复习器页头原先渲染成「9年级复习 / 9年级间隔复习」，与 `/fuxi` 入口卡和全站「九年级」写法不一致，现改取 `REVIEW_GRADE_COPY[grade].label`（取不到才回退数字写法，与 `ReviewEntry.astro` 同一条兜底规则）。
> **九年级上线实测（2026-11-03，真 dist + 4321 静态服 + browser-use，随后部署到 libremath.cn）**
> 页面 963 个（新增 `/fuxi/9/`），`ASTRO_EXIT=0`、四个后置步骤全跑通，构建 5 分 37 秒。
> 卡包与入口双向闭合：分片计数 g7 187 / g8 311 / g9 328 = 826 张、slug 51 / 87 / 98 = 236 个；带入口的概念页 **236 个**（def 86 / model 64 / theorem 50 / formula 22 / application 6 / problem 8，idea 仍是 0——小学页不带年级或类型不在卡源内），与生成器「卡包范围 236 条」逐条对齐；**g7=51、g8=87 与 T4 实测一致，即七八年级的页面侧也没有回归**。反向 236 条 `#from-{slug}` 全部能在对应年级卡包取到卡（0 条取不到），正向 0 张孤立卡。
> 交互实测：清库后 `/fuxi/9/` 开局 `1 / 20`、首卡「韦达定理的推导与适用条件（填空）」，翻转→答「想起来了」→`2 / 20`，IndexedDB 落 `wei-da-dingli#cloze-0` 盒 2；`/def/er-ci-han-shu/` 入口块计算样式仍是浅底 `rgb(248,250,252)` + 品牌蓝 CTA `rgb(29,78,216)`，点进 `/fuxi/9/#from-er-ci-han-shu` → 地址栏收成 `/fuxi/9/`、`#deck-note`「已把《二次函数》的 5 张卡片排在最前面，做完再接今天的常规队列。」、队列 `1 / 24`、首卡即该节填空卡；`/fuxi/` 三张年级卡（七/八/九年级）齐且无 `undefined`。控制台 0 条报错。
> 搜索隔离改用**真检索**复核（pagefind 的 `.pf_fragment` 是压缩的，`grep` 索引文件得到的 0 命中不能算证据）：pagefind-ui 搜「复习这一节」0 条结果，搜「把这一节变成自测卡」只命中 1 条 `/story/`（中文分词的噪声，不是整句进了 236 页语料），搜「一元二次方程」20 条结果里 `/fuxi` 0 条；`sitemap-0.xml` 不含 `fuxi`。
> 门禁：`validate` exit 0（仅历史告警）、`check:links` 963 页 35111 条内链**无死链**、`check:katex` 879 页 36445 条公式无缺陷、`check:size` 309 页 >80 KB 仅告警（`/fuxi/7` `/fuxi/8` `/fuxi/9` 各 52.8 KB）、`test` 73 passed。
> 线上核验：`wrangler pages deploy` 上传 120 个新文件（deployment `44e55e5c`），`/fuxi/9/` `/fuxi/` `/fuxi/7/` `/def/er-ci-han-shu/` 与本地 dist **逐字节一致**（md5 相同），线上 `h1` 为「九年级复习」，`g9.json`/`g9-s.json` 200 且 295675 B，浏览器实测线上深链同样 `1 / 24` + 落位提示。
> 构建踩坑（与代码无关，记下来省下次的时间）：这台 3.7 GB 机器上 `pnpm build` 曾在 `astro:build:done`（`@geofigure/astro` 产物核对钩子）处**无任何错误文本**地非 0 退出——页面已全部渲染完、`sitemap-index.xml` 已落盘，`/proc/vmstat` 与 cgroup 的 `oom_kill` 均为 0，单跑该钩子的全量 MDX 扫描 19 秒即可通过，所以是内存争用下进程被打掉，不是代码问题。把它从会话进程组里摘出来（`setsid nohup`）并避免与别的项目的构建并行后，同一份改动连续两次 `ASTRO_EXIT=0`，用时 5～6 分钟（争用时曾拖到 27 分钟）。

**T5（可选，做完 T1–T4 再议）· 正文步骤卡 T-f。**

命令清单（每次收尾按序跑，与 `docs/launch-checklist.md` 一致）：

```bash
pnpm check && pnpm build && pnpm validate && pnpm check:links && pnpm test
pnpm check:size          # 关注新增 /fuxi 页
pnpm check:katex         # 构建期预渲染公式后必跑
```

单测放 `src/scripts/review/__tests__/`（仓库已配 `vitest run --passWithNoTests`）。最低限度三组断言：Leitner 升降盒与到期时间；judge 卡正负样本比例；填空替换在无匹配术语时安全跳过。断言只测纯逻辑模块（node 环境可跑，不依赖 DOM/IndexedDB）。

---

## 9. 隐私与合规口径

无账号、无服务端写入、无 SW、不采集不上传任何学习数据；51.la 只能统计入口点击，**测不出复习完成率**。因此 D7 指标来自复习器页内本地计算的数字，由使用者自行回报或截图。**不要为了拿指标去加匿名上报**——那会把"不采集未成年人数据"这个前提换掉，收益远不值这个代价。

正式对外前建议自行确认一次面向未成年人的网络服务相关规定。本文是工程口径，不构成法律意见。

---

## 10. 停止条件与撤除

判停：T2 上线一个月后 D7 完成率 < 15%。此时**先改 §4 卡型与 §5 首屏，不要动调度器**——低留存的成因几乎总在录入摩擦或卡片可猜测，而不是间隔算得不准。judge 配平率是第一个要查的。

撤除（这是留在站内的代价，成本必须提前认清，比独立站删项目重）：
删除 `src/pages/fuxi/`、`src/scripts/review/`、`src/components/ReviewEntry.astro`、`scripts/build-review-packs.mjs`；回滚 `package.json` 的 `build` 脚本与 `public/_headers` 追加段；回滚 `KnowledgePage.astro` 的入口插入；回滚 §2② 的 sitemap filter（`astro.config.mjs` 那一行）；清理 `dist/` 残留、`sitemap-index.xml`、pagefind 索引，并检查 `.entropy-baseline.json` 与 `scripts/geo-files.mjs` 是否需要更新页面计数基线。

---

## 附：本文数字的复现命令（只读，无副作用）

```bash
cd /home/itopidea/文档/libremath
node -e "const d=require('./dist/libremath.json');console.log(d.counts, d.entries.length)"
node -e "const d=require('./dist/libremath.json');console.log('有pitfalls且faq>=3:', d.entries.filter(x=>x.pitfalls?.length&&x.faq?.length>=3).length,'/',d.entries.length)"
node -e "const d=require('./dist/libremath.json');console.log('内容型条目带textbook字段:', d.entries.filter(x=>x.type==='def'&&x.textbook).length)"
node -e "const d=require('./dist/libremath.json');const C=['def','theorem','formula','model','idea','application','problem'];const s=g=>d.entries.filter(x=>C.includes(x.type)&&x.grade===g).length;console.log('内容型:',d.entries.filter(x=>C.includes(x.type)).length,'g7:',s(7),'g8:',s(8))"
grep -rn "client:" src/pages src/components src/layouts   # 预期无命中
grep -n "LIMIT_KB" scripts/size-report.mjs
```
