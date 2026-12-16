#!/usr/bin/env node
/**
 * 内容校验（Dev Spec v3 §8.1 的规则 1-16，加上线上审查陆续补的 17-33，共 33 条；
 * 规则 17 为防占位符复发的补充规则，29 管「占位审校人不得静默发布」，30 管「表格里的绝对值」，31 管「同一术语被多条条目认领」，32 管「概念登记的 type 必须是已注册集合」，33 管「登记的 slug 必须有对应页面」）。
 * 规则 1（Zod 结构）由 `astro check` 覆盖，CI 中先于本脚本运行；本脚本负责规则 2-33。
 * error → exit 1；warning 不阻断。
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import fg from 'fast-glob';
import matter from 'gray-matter';
import yaml from 'js-yaml';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';
import remarkMath from 'remark-math';
import { gradeFromData, downgradeIfNoTable } from '../src/utils/grade.mjs';
import { validateCurriculum } from '../src/utils/curriculum.mjs';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const processor = unified().use(remarkParse).use(remarkMath).use(remarkMdx);

/* ---------- 规则 5：正文禁令（frontmatter 已唯一承载的区块） ---------- */
const FORBIDDEN_H2 = {
  前提: ['适用前提', '前提条件', '使用前提', '前置条件', '前置概念'],
  例子: ['正例与反例', '正例', '反例'],
  易错: ['高频误解', '常见考题陷阱', '考题陷阱', '易错点', '易错辨析', '易错'],
  FAQ: ['常见问题', 'FAQ', 'faq', '问答'],
};

function walk(node, fn) {
  fn(node);
  for (const child of node.children ?? []) walk(child, fn);
}

function headingText(node) {
  let text = '';
  walk(node, (n) => {
    if (n.type === 'text') text += n.value;
    if (n.type === 'inlineMath') text += `$${n.value}$`;
  });
  return text.trim();
}

const conceptsList = yaml.load(
  fs.readFileSync(path.join(ROOT, 'src/data/concepts.yaml'), 'utf8'),
);
// 已登记概念 = name + aliases：与 resolve-links.mjs / autolink 的解析口径保持一致，
// 页面 concepts / priorConcepts 写规范名或别名均视为已登记
const conceptNames = new Set(
  conceptsList.flatMap((c) => [c.name, ...(c.aliases ?? [])]),
);

/** 教材版本字典（规则 18 数据源） */
const editionsList = yaml.load(
  fs.readFileSync(path.join(ROOT, 'src/data/editions.yaml'), 'utf8'),
);
const editionIds = new Set(editionsList.editions.map((e) => e.id));
const editionAliases = new Set(editionsList.editions.flatMap((e) => e.alias ?? []));

/** 规则 19：超过该天数未更新即提示复核（教材与考纲约每年调整） */
const STALE_DAYS = 730;

/** 教材章节总账（规则 20-22 数据源） */
const textbookMap = yaml.load(
  fs.readFileSync(path.join(ROOT, 'src/data/textbook-map.yaml'), 'utf8'),
);
// 总账中所有已建页的 slug → 章信息
const mapSlugToChapter = new Map();
for (const vol of textbookMap) {
  for (const ch of vol.chapters ?? []) {
    if (ch.slug) {
      mapSlugToChapter.set(ch.slug, {
        volume: vol.volume,
        no: ch.no,
        title: ch.title,
        grade: vol.grade,
        term: vol.term,
        edition: vol.edition,
      });
    }
  }
}

/** 递归收集 frontmatter 中的全部字符串（规则 17 用） */
function collectStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === 'object')
    Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

/** 规则 17：AI 批量生成失败时常见的占位残留 */
const PLACEHOLDER_RE =
  /见(?:上文|正文|下述|下面|本章)|详见(?:上文|正文|下述|下面)|待补充|待补写|见「[^」]{0,20}部分」/g;

/** 规则 29 用：reviewer 字段写成这些值，等同于「还没人复核」 */
const PLACEHOLDER_REVIEWER_RE = /待人工复核|待复核|待审|待补充|待定|待填|占位|TBD|TODO/i;

const errors = [];
const warnings = [];
const addErr = (page, msg) => errors.push(`✗ [${page}] ${msg}`);
const addWarn = (page, msg) => warnings.push(`△ [${page}] ${msg}`);

/* ---------- 收集条目 ---------- */
const files = fg.sync('src/content/**/*.mdx', { cwd: ROOT });
const slugOwners = new Map();
const pages = [];

for (const file of files) {
  const type = file.split(path.sep)[2];
  const fileSlug = path.basename(file, '.mdx');

  // 规则 19（文本层，必须早于 YAML 解析）：frontmatter 内禁用 ASCII 双引号
  // 中文语境误用半角引号时，js-yaml 会把它当字符串定界符，导致整个文件解析直接崩溃
  {
    const raw = fs.readFileSync(path.join(ROOT, file), 'utf8');
    const fm = raw.split(/^---\s*$/m)[1] ?? '';
    fm.split('\n').forEach((line, i) => {
      const m = line.match(/^\s*(?:-\s+)?[\w一-龥]+\s*:\s*(.*)$/);
      if (!m) return;
      const v = m[1];
      // 值以 * 开头会被当成 YAML alias 引用（*name），Markdown 的 **加粗** 正好踩中
      if (/^\*/.test(v)) {
        addErr(file, `第 ${i + 1} 行值以半角星号开头「${v.slice(0, 20)}…」，会被 YAML 当 alias 引用，frontmatter 内不要写 Markdown 强调`);
        return;
      }
      const cnt = (v.match(/"/g) ?? []).length;
      if (cnt === 0) return;
      if (cnt % 2 !== 0) {
        addErr(file, `第 ${i + 1} 行有奇数个半角双引号「${v.slice(0, 20)}…」，中文引号请用「」`);
      } else if (/^"/.test(v) && !/^".*"$/.test(v)) {
        addErr(file, `第 ${i + 1} 行值以半角双引号开头且未成对包裹「${v.slice(0, 20)}…」，会被 YAML 当定界符，请改用「」`);
      }
    });
  }

  const { data: d, content: body } = matter.read(path.join(ROOT, file));
  const tree = processor.parse(body);
  const headings = [];
  const images = [];
  walk(tree, (n) => {
    if (n.type === 'heading') headings.push({ depth: n.depth, text: headingText(n) });
    if (n.type === 'image') images.push(n);
  });
  pages.push({ file, type, fileSlug, d, body, tree, headings, images });

  // 规则 2：slug 与文件名一致 + 全局唯一
  if (d.slug !== fileSlug) addErr(file, `frontmatter slug「${d.slug}」与文件名「${fileSlug}」不一致`);
  if (slugOwners.has(d.slug)) addErr(file, `slug「${d.slug}」与 ${slugOwners.get(d.slug)} 重复`);
  slugOwners.set(d.slug, file);
}

/* ---------- 逐页规则 ---------- */
const distExists = fs.existsSync(DIST);
if (!distExists) addWarn('全局', 'dist/ 不存在，规则 9/10/11 已跳过（请先运行 build）');

const report = [];

for (const p of pages) {
  const { file, type, fileSlug, d, body, headings, images } = p;
  const pageErrors = [];
  const pageWarnings = [];
  const pe = (m) => pageErrors.push(`✗ [${file}] ${m}`);
  const pw = (m) => pageWarnings.push(`△ [${file}] ${m}`);

  // 规则 3：published 必须作者 ≠ 审校
  if (d.status === 'published' && d.author && d.author === d.reviewer) {
    pe('published 页面 author 与 reviewer 不得为同一人');
  }

  // 规则 4：质量分级（第一层看 frontmatter）
  let level = gradeFromData(d);

  // 规则 5：内容纪律
  const h2s = headings.filter((h) => h.depth === 2).map((h) => h.text);
  for (const h of h2s) {
    for (const [block, words] of Object.entries(FORBIDDEN_H2)) {
      if (words.includes(h)) {
        pe(`正文 h2「${h}」与 frontmatter「${block}」区块重复，该内容只能写在 frontmatter（§4.5）`);
      }
    }
  }
  if (type === 'def' && !h2s.includes('定义')) {
    pe('def 页正文必须包含「## 定义」段');
  }

  // 规则 6：story 史实纪律
  if (type === 'story') {
    if (!Array.isArray(d.sources) || d.sources.length === 0) pe('story 页 sources 必填');
    if (!['史实', '传说', '有争议'].includes(d.claim_type)) pe('story 页 claim_type 非法');
    for (const [i, t] of (d.timeline ?? []).entries()) {
      if (t.claim && !['史实', '传说', '有争议'].includes(t.claim)) {
        pe(`timeline[${i}] 的 claim「${t.claim}」非法`);
      }
    }
  }

  // 规则 7：禁止图片公式
  for (const img of images) {
    const isImageFile = /\.(png|jpe?g|gif|webp|bmp)$/i.test(img.url ?? '');
    if (isImageFile && /公式|formula/i.test(img.alt ?? '')) {
      pe(`图片「${img.url}」用于公式渲染，公式必须用 LaTeX（$...$）`);
    }
  }

  // 规则 8：中文标点混排（警告级）
  const punctIssues = body.match(/[一-龥][,;](?!\d)/g);
  if (punctIssues) pw(`疑似中文语境使用半角标点 ${punctIssues.length} 处`);

  // 规则 9：渲染产物表格降级
  if (distExists && level === 'A') {
    const htmlPath = path.join(DIST, type, fileSlug, 'index.html');
    if (fs.existsSync(htmlPath)) {
      level = downgradeIfNoTable(level, fs.readFileSync(htmlPath, 'utf8'));
    }
  }
  if (d.status === 'published' && level === 'C') {
    pe('published 页面质量分级为 C（核心三件：适用前提≥1、反例≥1、高频误解≥1 不全），禁止发布');
  }

  // 规则 12：重复标题（警告；rehype-slug 会自动追加后缀，但内容上应避免）
  const seenTitles = new Set();
  for (const h of headings) {
    if (seenTitles.has(h.text)) pw(`页面内标题「${h.text}」重复`);
    seenTitles.add(h.text);
  }

  // 规则 13：图片 alt
  for (const img of images) {
    if (img.alt === '' ) pe(`图片「${img.url}」alt 为空字符串（无意义 alt 请直接删除图片）`);
    else if (img.alt == null) pw(`图片「${img.url}」缺少 alt 属性`);
  }

  // 规则 14：课标字典
  if (type === 'textbook' && (!Array.isArray(d.curriculum) || d.curriculum.length === 0)) {
    pe('textbook 页 curriculum 必填');
  }
  for (const msg of validateCurriculum({ grade: d.grade, curriculum: d.curriculum }).errors) {
    pe(msg);
  }

  // 规则 18：教材版本必须在字典内登记（允许「版本 id（YYYY 审定）」写法，年份不参与比对）
  for (const t of d.textbook ?? []) {
    const v = (t?.version ?? '').trim();
    if (!v) {
      pe('textbook[].version 为空，须填 src/data/editions.yaml 中的版本 id');
      continue;
    }
    const base = v.replace(/[（(].*?[)）]\s*$/, '').trim();
    if (
      !editionIds.has(v) &&
      !editionAliases.has(v) &&
      !editionIds.has(base) &&
      !editionAliases.has(base)
    ) {
      pe(`教材版本「${v}」未在 src/data/editions.yaml 登记（写成「版本 id」或「版本 id（YYYY 审定）」）`);
    }
  }

  // 规则 19：时效性——超过 2 年未更新的内容提示复核
  if (d.updated) {
    const updated = new Date(`${d.updated}T00:00:00Z`).getTime();
    if (Number.isFinite(updated)) {
      const days = Math.floor((Date.now() - updated) / 86400000);
      if (days > STALE_DAYS) {
        pw(`距上次更新 ${days} 天（>${STALE_DAYS}），教材版本或考纲可能已变，需复核`);
      }
    }
  }

  // 规则 20：textbook 页 evidence 与 textbook[].version 的审定年份一致
  if (type === 'textbook') {
    const yearOf = (s) => String(s).match(/[（(](\d{4})\s*审定[)）]/)?.[1];
    const verYears = new Set((d.textbook ?? []).map((t) => yearOf(t?.version ?? '')).filter(Boolean));
    const evYears = new Set((d.evidence ?? []).map(yearOf).filter(Boolean));
    if (verYears.size && evYears.size) {
      const same = verYears.size === evYears.size && [...verYears].every((y) => evYears.has(y));
      if (!same) {
        pe(`evidence 审定年份（${[...evYears].join('、')}）与 textbook[].version 审定年份（${[...verYears].join('、')}）不一致`);
      }
    }
  }

  // 规则 21：textbook 页必须登记在 textbook-map.yaml，且章号章名、年级学期一致
  if (type === 'textbook') {
    const ch = mapSlugToChapter.get(d.slug);
    if (!ch) {
      pe(`未在 src/data/textbook-map.yaml 登记（slug「${d.slug}」找不到对应章节）`);
    } else {
      const units = (d.textbook ?? []).map((t) => t?.unit ?? '');
      if (!units.some((u) => u.includes(ch.title))) {
        pe(`textbook[].unit 未包含总账章名「${ch.title}」（${ch.volume} 第 ${ch.no} 章）`);
      }
      if (d.grade !== ch.grade) pe(`页 grade=${d.grade} 与总账年级 ${ch.grade} 不一致`);
      if (d.term !== ch.term) pe(`页 term=${d.term} 与总账学期 ${ch.term} 不一致`);
    }
  }

  // 规则 15：概念登记（警告）
  for (const name of [...(d.priorConcepts ?? []), ...(d.concepts ?? [])]) {
    if (!conceptNames.has(name)) pw(`概念「${name}」未在 concepts.yaml 登记`);
  }

  // 规则 17：占位符残留。published 阻断发布，draft/review 仅提示（便于按列表清理）
  const placeholderHits = [
    ...(body.match(PLACEHOLDER_RE) ?? []),
    ...collectStrings(d).flatMap((s) => s.match(PLACEHOLDER_RE) ?? []),
  ];
  if (placeholderHits.length) {
    const sample = [...new Set(placeholderHits)].slice(0, 3).join('、');
    const msg = `含占位符 ${placeholderHits.length} 处（${sample}），内容未真正写完`;
    if (d.status === 'published') pe(msg);
    else pw(msg);
  }

  // 规则 29：reviewer 为占位值时不得静默 published
  // 站点约定 published = 维护者终审通过（CONTRIBUTING.md §2），而规则 3 只比较字符串是否相等，
  // 拿「待人工复核」当 reviewer 值也能放行。此处补齐：占位 reviewer + published 必须显式豁免。
  if (d.status === 'published' && d.reviewer && PLACEHOLDER_REVIEWER_RE.test(String(d.reviewer))) {
    const waiver = typeof d.reviewWaiver === 'string' ? d.reviewWaiver.trim() : '';
    if (!waiver) {
      pe(
        `published 页 reviewer「${d.reviewer}」是占位值：要么复核后填真实审校人，要么降回 review；` +
          '确需带占位发布必须写 reviewWaiver: <含决定日期的说明>（规则 29）'
      );
    } else if (!/\d{4}-\d{2}-\d{2}/.test(waiver)) {
      pe(`reviewWaiver 必须写明决定日期（YYYY-MM-DD），当前「${waiver}」（规则 29）`);
    }
  }

  // 规则 30：Markdown 表格单元里的数学式不得使用「反斜杠+竖线」转义绝对值
  // GFM 表格用 \| 转义竖线，但 remark-math 先一步把 \| 当成 KaTeX 的平行符 ‖，
  // 结果学生看到的是 ∥a∥ 而不是 |a|，且构建期不报错（2026-10-24 审查发现）。
  for (const [i, line] of body.split('\n').entries()) {
    if (!/^\s*\|.*\|\s*$/.test(line)) continue;
    for (const math of line.match(/\$[^$]+\$/g) ?? []) {
      if (/\\\|/.test(math)) {
        pe(
          `第 ${i + 1} 行表格单元里的数学式使用了「反斜杠+竖线」写法（${math}），` +
            '会被 KaTeX 渲染成平行符 ‖ 而非绝对值；改用 \\lvert ... \\rvert（规则 30）'
        );
      }
    }
  }

  errors.push(...pageErrors);
  warnings.push(...pageWarnings);
  report.push({
    page: `/${type}/${fileSlug}`,
    status: d.status,
    level,
    errors: pageErrors.length,
    warnings: pageWarnings.length,
  });
}

/* ---------- concepts.yaml 内部 prereq 登记（规则 15 数据源侧） ---------- */
for (const c of conceptsList) {
  for (const pre of c.prereq ?? []) {
    if (!conceptNames.has(pre)) {
      addWarn('concepts.yaml', `概念「${c.name}」的 prereq「${pre}」未登记`);
    }
  }
}

/* ---------- 规则 15（数据源侧）：prereq_strength 与 prereq 键必须一一对齐 ---------- */
const VALID_STRENGTH = new Set(['hard', 'soft']);
for (const c of conceptsList) {
  const prereq = c.prereq ?? [];
  const strength = c.prereq_strength;
  if (prereq.length === 0) {
    if (strength !== undefined) {
      addErr('concepts.yaml', `概念「${c.name}」无 prereq，不应有 prereq_strength`);
    }
    continue;
  }
  if (strength === undefined || typeof strength !== 'object' || Array.isArray(strength)) {
    addErr('concepts.yaml', `概念「${c.name}」有 prereq 但缺 prereq_strength（或格式非映射）`);
    continue;
  }
  const keys = Object.keys(strength);
  if (keys.length !== prereq.length || !prereq.every((p) => p in strength)) {
    addErr('concepts.yaml', `概念「${c.name}」的 prereq_strength 键与 prereq 不一致`);
  }
  for (const k of keys) {
    if (!VALID_STRENGTH.has(strength[k])) {
      addErr('concepts.yaml', `概念「${c.name}」的 prereq_strength「${k}」取值非法：${strength[k]}`);
    }
  }
}

/* ---------- 规则 31：同一术语被多条概念条目认领（autolink 目标歧义） ----------
   与 src/plugins/autolink.mjs 的两遍装配口径保持一致：先 name，后别名，同批内先到先得。
   「别名撞了别人的 name」由 name 拥有者胜出，属于已消歧；
   「多个别名认领同一个无主词」只能靠 YAML 行序，必须人工定性。 */
{
  const withPage = conceptsList.filter((c) => c.slug && c.type);
  const hrefOf = (c) => `/${c.type}/${c.slug}`;
  const nameOwner = new Map();
  for (const c of withPage) if (!nameOwner.has(c.name)) nameOwner.set(c.name, c);
  const aliasClaims = new Map();
  for (const c of withPage) {
    for (const a of c.aliases ?? []) {
      if (!aliasClaims.has(a)) aliasClaims.set(a, []);
      aliasClaims.get(a).push(c);
    }
  }
  for (const [term, owners] of aliasClaims) {
    const owner = nameOwner.get(term);
    const hrefs = new Set(owners.map(hrefOf));
    if (owner) hrefs.add(hrefOf(owner)); // name 拥有者也是竞争方，不能只比别名之间
    if (hrefs.size < 2) continue;
    if (owner) {
      const losers = [...new Set(owners.filter((c) => hrefOf(c) !== hrefOf(owner)).map((c) => c.name))];
      if (!losers.length) continue; // 只有 name 拥有者自己把它列为别名，不算冲突
      addWarn(
        'concepts.yaml',
        `术语「${term}」是「${owner.name}」(${hrefOf(owner)}) 的 name，却被 ${losers.join('、')} 列为别名；` +
          `autolink 已固定链向 name 拥有者，请把该别名从 ${losers.join('、')} 摘掉，或给「${owner.name}」写 autolinkName: false 让位（规则 31）`,
      );
    } else {
      addWarn(
        'concepts.yaml',
        `术语「${term}」被 ${hrefs.size} 条条目同时作为别名认领（${owners.map((c) => c.name).join('、')}），` +
          `链向目标由 YAML 行序决定；请保留最对口的一条，其余摘词或写 autolinkName: false（规则 31）`,
      );
    }
  }
}

/* ---------- 规则 32：concepts.yaml 的 type 必须是已注册集合 ----------
   autolink 按 `/${type}/${slug}` 生成链接；type 写错等于批量死链。
   现网有 16 条小学题型挂在 type: pattern（站点没有这个集合），靠 slug=null 侥幸不成死链。 */
{
  const collections = new Set(pages.map((p) => p.type));
  const ghost = conceptsList.filter((c) => c.type && !collections.has(c.type));
  const wouldBreak = ghost.filter((c) => c.slug);
  for (const c of wouldBreak) {
    addErr(
      'concepts.yaml',
      `概念「${c.name}」的 type「${c.type}」不是已注册集合，却已填 slug ${c.slug}；` +
        `autolink 会生成 /${c.type}/${c.slug} 死链，请把 type 改成 def/model/idea 等已有集合（规则 32）`,
    );
  }
  const parked = ghost.filter((c) => !c.slug);
  if (parked.length) {
    const types = [...new Set(parked.map((c) => c.type))].join('、');
    addWarn(
      'concepts.yaml',
      `${parked.length} 个概念登记在不存在的集合「${types}」下（${parked
        .slice(0, 6)
        .map((c) => c.name)
        .join('、')}${parked.length > 6 ? ' 等' : ''}）；slug 均为空所以暂不成死链，` +
        `但这些概念无处安放，请改挂到已有集合或正式建集合（规则 32）`,
    );
  }
}

/* ---------- 规则 33：concepts.yaml 的 slug 必须有对应页面文件 ----------
   autolink 与 resolve-links 都直接拼 `/${type}/${slug}` 且不查文件是否存在，
   写错 slug（如 圆幂定理 曾指向 yuan-mi-ding-li-moxing）= 全站该术语变死链。 */
for (const c of conceptsList) {
  if (!c.slug || !c.type) continue;
  if (!pages.some((p) => p.type === c.type && p.d.slug === c.slug)) {
    addErr(
      'concepts.yaml',
      `概念「${c.name}」登记为 /${c.type}/${c.slug}，但 src/content/${c.type}/${c.slug}.mdx 不存在；` +
        `autolink 会把所有命中的术语链成死链（规则 33）`,
    );
  }
}

/* ---------- 规则 34：concepts.yaml 的稳定 id（外部对接主键） ----------
   导出 schema 1.4 起 concept_index.id 取自本表 id 字段；重复会导致下游引用错乱。 */
{
  const ID_PATTERN = /^concept_[0-9a-f]{12}$/;
  const seenId = new Map();
  for (const c of conceptsList) {
    if (!c.id) {
      addWarn(
        'concepts.yaml',
        `概念「${c.name}」缺少稳定 id（应为 concept_ + 12 位十六进制）；导出时只能按规范名临时生成（规则 34）`,
      );
      continue;
    }
    if (!ID_PATTERN.test(c.id)) {
      addErr(
        'concepts.yaml',
        `概念「${c.name}」的 id「${c.id}」格式非法，应为 concept_ + 12 位小写十六进制（规则 34）`,
      );
    }
    if (seenId.has(c.id)) {
      addErr(
        'concepts.yaml',
        `概念「${c.name}」与「${seenId.get(c.id)}」共用同一个 id「${c.id}」；请拆分为唯一 id（规则 34）`,
      );
    } else {
      seenId.set(c.id, c.name);
    }
  }
}

/* ---------- 规则 21（反向）：总账登记的 slug 必须有对应 textbook 页 ---------- */
/* ---------- 规则 22：总账缺口清单（slug=null 的章 + 未登记概念） ---------- */
const textbookSlugs = new Set(pages.filter((p) => p.type === 'textbook').map((p) => p.d.slug));
const CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
for (const vol of textbookMap) {
  const volName = `${CN_NUM[vol.grade] ?? vol.grade}年级${vol.term}册`;
  const missing = [];
  for (const ch of vol.chapters ?? []) {
    if (ch.slug) {
      if (!textbookSlugs.has(ch.slug)) {
        addErr('textbook-map.yaml', `${volName} 第 ${ch.no} 章《${ch.title}》登记的 slug「${ch.slug}」没有对应 textbook 页`);
      }
    } else {
      missing.push(`第 ${ch.no} 章《${ch.title}》`);
    }
    for (const name of ch.concepts ?? []) {
      if (!conceptNames.has(name)) {
        addWarn('textbook-map.yaml', `${volName}《${ch.title}》概念「${name}」未在 concepts.yaml 登记`);
      }
    }
  }
  if (missing.length) {
    addWarn('textbook-map.yaml', `${volName}（${vol.edition}）${missing.length} 章未建：${missing.join('、')}`);
  }
}

/* ---------- 规则 35：textbook 页 concepts 与总账章节 concepts 一致 ----------
   规则 22 只检查总账概念是否已登记；这里防止页面 frontmatter 与总账各改一边造成漂移。
   比较前按 concepts.yaml 的 name/aliases 归一到规范名。 */
{
  const canonMap = new Map();
  for (const c of conceptsList) {
    canonMap.set(c.name, c.name);
    for (const a of c.aliases ?? []) if (!canonMap.has(a)) canonMap.set(a, c.name);
  }
  const canon = (n) => canonMap.get(n) ?? n;
  const textbookPageBySlug = new Map(
    pages.filter((p) => p.type === 'textbook').map((p) => [p.d.slug, p]),
  );
  for (const vol of textbookMap) {
    const volName = `${CN_NUM[vol.grade] ?? vol.grade}年级${vol.term}册`;
    for (const ch of vol.chapters ?? []) {
      if (ch.page != null) {
        const ok =
          ch.page &&
          Number.isInteger(ch.page.from) &&
          Number.isInteger(ch.page.to) &&
          ch.page.from >= 1 &&
          ch.page.to >= ch.page.from;
        if (!ok) {
          addErr(
            'textbook-map.yaml',
            `${volName} 第 ${ch.no} 章《${ch.title}》的 page 应为 { from, to } 正整数且 from ≤ to（规则 35）`,
          );
        }
      }
      if (!ch.slug) continue;
      const p = textbookPageBySlug.get(ch.slug);
      if (!p) continue; // 规则 21 已报缺页
      const pageSet = new Set((p.d.concepts ?? []).map(canon));
      const mapSet = new Set((ch.concepts ?? []).map(canon));
      const onlyPage = [...pageSet].filter((x) => !mapSet.has(x));
      const onlyMap = [...mapSet].filter((x) => !pageSet.has(x));
      if (onlyPage.length || onlyMap.length) {
        const parts = [];
        if (onlyPage.length) parts.push(`页面多出：${onlyPage.join('、')}`);
        if (onlyMap.length) parts.push(`总账多出：${onlyMap.join('、')}`);
        addErr(
          'textbook-map.yaml',
          `${volName} 第 ${ch.no} 章《${ch.title}》（${ch.slug}）页面 frontmatter concepts 与总账不一致（${parts.join('；')}）（规则 35）`,
        );
      }
    }
  }
}

/* ---------- 规则 23：版本字典的 slug 可用性与唯一性 ---------- */
const editions = editionsList.editions ?? [];
const editionIdSet = new Set(editions.map((e) => e.id));
const editionById = new Map(editions.map((e) => [e.id, e]));
const seenEditionSlugs = new Set();
for (const edition of editions) {
  if (!edition.slug) {
    addWarn('editions.yaml', `版本「${edition.id}」缺少 slug，无法生成 /textbook/edition/ 路由`);
    continue;
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(edition.slug)) {
    addErr('editions.yaml', `版本「${edition.id}」slug「${edition.slug}」须为小写 ASCII（连字符分隔）`);
  }
  if (seenEditionSlugs.has(edition.slug)) {
    addErr('editions.yaml', `slug「${edition.slug}」重复`);
  }
  seenEditionSlugs.add(edition.slug);
}

/* ---------- 规则 24-27：多版本总账一致性 ---------- */
const baseEditionLabel = (text) =>
  String(text ?? '').replace(/[（(].*?[)）]\s*$/, '').trim();
const volumeKeySet = new Set();
const chapterIndex = new Map();

for (const vol of textbookMap) {
  const volName = `${vol.edition ?? '未标版本'} ${CN_NUM[vol.grade] ?? vol.grade}年级${vol.term ?? '?'}册`;

  // 规则 24：版本元数据一致 + 册次唯一
  if (vol.edition_id) {
    const meta = editionById.get(vol.edition_id);
    if (!meta) {
      addErr('textbook-map.yaml', `${volName} 的 edition_id「${vol.edition_id}」未在 editions.yaml 登记`);
    } else {
      const base = baseEditionLabel(vol.edition);
      if (base && base !== meta.id) {
        addErr('textbook-map.yaml', `${volName} 的 edition「${vol.edition}」与 edition_id「${vol.edition_id}」不一致`);
      }
      if (!meta.slug) {
        addErr('textbook-map.yaml', `${volName} 对应版本「${meta.id}」缺 slug，无法生成版本页`);
      }
    }
  } else {
    const base = baseEditionLabel(vol.edition);
    if (!editionIdSet.has(base) && !editionAliases.has(base)) {
      addErr('textbook-map.yaml', `${volName} 的 edition「${vol.edition ?? ''}」无法反查 editions.yaml（或补 edition_id）`);
    }
  }
  const editionKey = vol.edition_id ?? baseEditionLabel(vol.edition);
  const volumeKey = `${editionKey}/${vol.volume}`;
  if (volumeKeySet.has(volumeKey)) {
    addErr('textbook-map.yaml', `册次重复：${volumeKey}`);
  }
  volumeKeySet.add(volumeKey);

  // 规则 25：章序唯一 + slug 格式/全局唯一
  const orderSet = new Set();
  for (const ch of vol.chapters ?? []) {
    const order = ch.order ?? ch.no;
    if (orderSet.has(String(order))) {
      addErr('textbook-map.yaml', `${volName} 章序「${order}」重复（《${ch.title}》）`);
    }
    orderSet.add(String(order));

    if (ch.slug) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(ch.slug)) {
        addErr('textbook-map.yaml', `${volName}《${ch.title}》slug「${ch.slug}」须为小写 ASCII（连字符分隔）`);
      }
      if (chapterIndex.has(ch.slug)) {
        const prev = chapterIndex.get(ch.slug);
        addErr('textbook-map.yaml', `slug「${ch.slug}」重复登记：${prev.volName}《${prev.ch.title}》与 ${volName}《${ch.title}》`);
      }
      chapterIndex.set(ch.slug, { vol, ch, volName });
    }

    const expectedKind = vol.grade <= 6 ? 'unit' : 'chapter';
    if (ch.kind && ch.kind !== expectedKind) {
      addWarn('textbook-map.yaml', `${volName}《${ch.title}》kind=${ch.kind}，按学段应为 ${expectedKind}`);
    }
  }

  // 规则 26：总账核对日期
  if (vol.verified_at != null) {
    const time =
      vol.verified_at instanceof Date
        ? vol.verified_at.getTime()
        : Date.parse(`${vol.verified_at}T00:00:00Z`);
    if (!Number.isFinite(time)) {
      addErr('textbook-map.yaml', `${volName} 的 verified_at「${vol.verified_at}」不是合法日期`);
    } else if (Date.now() - time > 365 * 86400000) {
      addWarn('textbook-map.yaml', `${volName} 的目录核对已超过一年，请复核`);
    }
  } else if (vol.edition_id) {
    addWarn('textbook-map.yaml', `${volName} 未填 verified_at（新录版本应记录核对日期）`);
  }
}

// 规则 27：跨版本对应章必须存在、非自指、双向对称、跨版本
for (const { vol, ch, volName } of chapterIndex.values()) {
  const rawCounterparts = ch.counterparts ?? [];
  const counterparts = rawCounterparts
    .map((item) => (typeof item === 'string' ? item : item?.slug))
    .filter(Boolean);
  if (counterparts.length === 0) continue;
  // 人工复核过的跨年级对应：写成对象 { slug, grade_gap_ok, note } 即视为已确认，
  // 用于记录「该内容在另一版本确实早/晚两个年级」这种编排差异，不再告警。
  const gradeGapReviewed = new Set(
    rawCounterparts
      .filter((item) => item && typeof item === 'object' && item.grade_gap_ok)
      .map((item) => item.slug)
      .filter(Boolean),
  );
  const seen = new Set();
  for (const slug of counterparts) {
    if (slug === ch.slug) {
      addErr('textbook-map.yaml', `${volName}《${ch.title}》的 counterparts 不能指向自身`);
      continue;
    }
    if (seen.has(slug)) {
      addErr('textbook-map.yaml', `${volName}《${ch.title}》的 counterparts 重复登记「${slug}」`);
    }
    seen.add(slug);
    const target = chapterIndex.get(slug);
    if (!target) {
      addErr('textbook-map.yaml', `${volName}《${ch.title}》的对应章「${slug}」不存在于总账`);
      continue;
    }
    const targetSlugs = (target.ch.counterparts ?? [])
      .map((item) => (typeof item === 'string' ? item : item?.slug))
      .filter(Boolean);
    if (!targetSlugs.includes(ch.slug)) {
      addErr('textbook-map.yaml', `对应章关系不对称：${volName}《${ch.title}》指向「${slug}」，但对方未回指`);
    }
    if ((target.vol.edition_id ?? baseEditionLabel(target.vol.edition)) === (vol.edition_id ?? baseEditionLabel(vol.edition))) {
      addErr('textbook-map.yaml', `${volName}《${ch.title}》的对应章「${slug}」属于同一版本，无需登记`);
    }
    // 册次差异本来就是跨版本对应要呈现的信息（同一知识点人教 7 下、北师大 8 上是常态），
    // 年级差 1 不告警；差 ≥2 才可能是挂错，留给人工复核
    const gradeGap = Math.abs((target.vol.grade ?? 0) - (vol.grade ?? 0));
    if (gradeGap >= 2 && !gradeGapReviewed.has(slug)) {
      addWarn('textbook-map.yaml', `${volName}《${ch.title}》的对应章「${slug}」跨 ${gradeGap} 个年级（${vol.grade} → ${target.vol.grade}），请人工复核`);
    }
  }
}

/* ---------- 规则 28：版本状态与总账覆盖一致 ---------- */
const editionVolumeCount = new Map();
for (const vol of textbookMap) {
  const key = vol.edition_id ?? baseEditionLabel(vol.edition);
  editionVolumeCount.set(key, (editionVolumeCount.get(key) ?? 0) + 1);
}
for (const edition of editions) {
  const count = editionVolumeCount.get(edition.id) ?? 0;
  if (edition.status === '未开始' && count > 0) {
    addWarn('editions.yaml', `版本「${edition.id}」标记未开始，但总账已有 ${count} 册目录`);
  }
}
/* ---------- 规则 10：llms.txt / llms-full.txt URL ↔ dist ---------- */
if (distExists) {
  const llmsPath = path.join(DIST, 'llms.txt');
  if (fs.existsSync(llmsPath)) {
    const text = fs.readFileSync(llmsPath, 'utf8');
    const urls = [...text.matchAll(/\]\((https:\/\/libremath\.cn[^)]+)\)/g)].map((m) => m[1]);
    const seen = new Set();
    for (const u of urls) {
      const p = new URL(u).pathname;
      if (seen.has(p)) addErr('llms.txt', `URL 重复：${p}`);
      seen.add(p);
      const target = path.join(DIST, p.replace(/^\/+/, ''), 'index.html');
      if (!fs.existsSync(target)) addErr('llms.txt', `URL 无对应构建产物：${p}`);
    }
    const publishedCount = pages.filter((p) => p.d.status === 'published').length;
    if (seen.size !== publishedCount) {
      addErr('llms.txt', `收录 ${seen.size} 篇，与 published 页面数 ${publishedCount} 不一致`);
    }
  } else {
    addErr('全局', 'dist/llms.txt 不存在（构建后请运行 node scripts/geo-files.mjs）');
  }
}

/* ---------- 规则 11：redirects 目标必须存在 ---------- */
if (distExists) {
  const redirects = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'src/data/redirects.json'), 'utf8'),
  );
  for (const r of redirects) {
    const target = path.join(DIST, r.to.replace(/^\/+/, ''), 'index.html');
    if (!fs.existsSync(target)) addErr('redirects.json', `${r.from} → ${r.to} 目标不存在`);
  }
}

/* ---------- 报表 ---------- */
console.log('\n质量分级与校验报告');
console.log('─'.repeat(72));
for (const r of report) {
  const flag = r.errors > 0 ? '✗' : r.warnings > 0 ? '△' : '✓';
  console.log(
    `${flag} ${r.page.padEnd(48)} ${r.status.padEnd(9)} grade=${r.level}  E${r.errors} W${r.warnings}`,
  );
}
console.log('─'.repeat(72));
console.log(`合计 ${pages.length} 页：${errors.length} errors，${warnings.length} warnings\n`);
for (const w of warnings) console.log(w);
if (errors.length > 0) {
  for (const e of errors) console.log(e);
  process.exit(1);
}
