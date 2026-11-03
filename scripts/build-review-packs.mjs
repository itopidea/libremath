#!/usr/bin/env node
/**
 * build-review-packs.mjs — 间隔复习自测卡生成器（方案 §8 T1）
 *
 * 输入：dist/libremath.json（export-data.mjs 产物，已含 published 过滤，单次读取，
 *       符合构建内存纪律——不做任何全仓扫描）。
 * 输出：dist/fuxi/data/g{N}.json（卡片分片，KaTeX 构建期预渲染）
 *       /tmp/review-preview.html（每型前 20 张样本人工目检，不进 dist、不进仓库）
 *       stdout：覆盖率报告（每型产出/跳过原因、judge 句式闸门与可猜测度自检、
 *               教材章节关联矩阵与默认版别依据、pack 原始+gzip 体积）
 *
 * 规则出处：docs/review-cards-plan.md §4（卡型）、§3（默认版别）、§6（cardKey/slug）。
 * T1 阶段不产出任何 UI；本脚本失败应阻断构建（卡片是 /fuxi 的数据源）。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import katex from 'katex';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = path.join(ROOT, 'dist/libremath.json');
const OUT_DIR = path.join(ROOT, 'dist/fuxi/data');
const PREVIEW = '/tmp/review-preview.html';

// ———— 常量（方案 §8 T1：范围与默认版别均写死为常量，可回滚） ————
// 年级范围必须与 src/utils/review-deck.ts 的 REVIEW_PACK_GRADES 同步，
// 由 src/scripts/review/__tests__/review-deck.test.ts 直接读本文件源码比对——
// 两边漂移的结果是概念页挂着入口而 /fuxi/{grade}/ 不存在（或反过来白建页面）。
// 2026-11-03 扩到九年级：MAX 仍取 1（不改 g7/g8 已上线的卡片数量，存量进度零回归）。
const BUILD_GRADES = [7, 8, 9];              // M1 初一初二 + M2 第一步：初三
const DEFAULT_EDITION = 'renjiao';           // 命中率矩阵见报告（别名扩展 74%，term 一致 167/175）
const AMBIGUITY_EDITIONS = ['renjiao', 'beishida', 'suke', 'zhejiao']; // 报告打印用
const MAX = { cloze: 1, qa: 2, judge: 2, fixerror: 1 };
const CONTENT_TYPES = ['def', 'theorem', 'formula', 'model', 'idea', 'application', 'problem'];
const TYPE_RANK = { cloze: 0, qa: 1, judge: 2, fixerror: 3 };

// ———— 统计 ————
const stats = {
  attempted: {}, emitted: {},
  skip: {},                      // 型 -> 原因 -> 条数
  judgeCorrectOrigin: { positive: 0, summary: 0 },
  judgeWrongSide: { colonHead: 0, wholePitfall: 0 },
  judgeLeak: { total: 0, hit: 0 },
  judgeLenLeak: { total: 0, hit: 0 },
  clozeSource: { concept: 0, alias: 0, title: 0 },
  fixerrorPool: 0,
  blockFormulaSkipped: 0,        // 含 $$ 的段按纪律不处理，计数
  texFail: 0,
  joinMatrix: {},                // edition -> {hit, termMatch, total}
};
const bump = (m, k, n = 1) => { m[k] = (m[k] || 0) + n; };
const bumpSkip = (type, reason) => { bump(stats.skip[type] ||= {}, reason); };

// ———— 工具：稳定 seed（cardKey 派生，跨构建一致） ————
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ———— 文本 → HTML：转义 + 行内公式 KaTeX 预渲染（纪律：只处理行内式，失败退化纯文本并计数） ————
function textToHtml(text) {
  const s = String(text ?? '');
  if (s.includes('$$')) { stats.blockFormulaSkipped++; return escapeHtml(s); }
  let out = '';
  let i = 0;
  while (i < s.length) {
    const dollar = s.indexOf('$', i);
    if (dollar === -1) { out += escapeHtml(s.slice(i)); break; }
    const close = s.indexOf('$', dollar + 1);
    if (close === -1 || /\n/.test(s.slice(dollar + 1, close))) {
      out += escapeHtml(s.slice(i, dollar + 1)); i = dollar + 1; continue;
    }
    out += escapeHtml(s.slice(i, dollar));
    const math = s.slice(dollar + 1, close);
    try {
      out += katex.renderToString(math, { throwOnError: true, strict: 'ignore', output: 'html' });
    } catch {
      stats.texFail++;
      out += escapeHtml('$' + math + '$');
    }
    i = close + 1;
  }
  return out;
}

// ———— 数据装载 ————
if (!fs.existsSync(SRC)) {
  console.error('✗ 缺少 dist/libremath.json，请在 export-data.mjs 之后运行本脚本');
  process.exit(1);
}
const dump = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const PACK_VERSION = dump.generatedAt;

// 概念别名表：concept_index 元素 {name, aliases, ...}（数组或以序号为键的对象均兼容）
const aliasMap = new Map();
const conceptList = Array.isArray(dump.concept_index) ? dump.concept_index : Object.values(dump.concept_index || {});
for (const c of conceptList) {
  if (!c || !c.name) continue;
  aliasMap.set(c.name, new Set([c.name, ...(c.aliases || [])]));
}
function expandNames(names) {
  const out = new Set();
  for (const n of names) {
    out.add(n);
    const m = aliasMap.get(n);
    if (m) for (const a of m) out.add(a);
  }
  return out;
}

// 默认版别章节序列（仅 BUILD_GRADES 所在学段）
const chapters = [];
for (const v of dump.textbook_map || []) {
  if (v.edition_slug !== DEFAULT_EDITION || !BUILD_GRADES.includes(v.grade)) continue;
  (v.chapters || []).forEach((c, i) =>
    chapters.push({
      grade: v.grade, term: v.term, vorder: v.order, cindex: i,
      title: c.title, href: c.href,
      nameSet: expandNames(c.concepts || []),
    }));
}
chapters.sort((a, b) => (a.grade - b.grade) || (a.vorder - b.vorder) || (a.cindex - b.cindex));

// 关联矩阵报告用：各版别命中率（同匹配逻辑，不产出排序，只打印）
{
  const pool = dump.entries.filter(e => CONTENT_TYPES.includes(e.type) && BUILD_GRADES.includes(e.grade));
  for (const ed of AMBIGUITY_EDITIONS) {
    const chs = [];
    for (const v of dump.textbook_map || []) {
      if (v.edition_slug !== ed || !BUILD_GRADES.includes(v.grade)) continue;
      (v.chapters || []).forEach((c, i) =>
        chs.push({ grade: v.grade, term: v.term, vorder: v.order, cindex: i, nameSet: expandNames(c.concepts || []), title: c.title }));
    }
    let hit = 0, termMatch = 0;
    for (const e of pool) {
      const names = expandNames([...(e.concepts || []), e.title]);
      const m = chs.find(c => c.grade === e.grade && ([...c.nameSet].some(n => names.has(n)) || names.has(c.title)));
      if (m) { hit++; if (m.term === e.term || e.term == null) termMatch++; }
    }
    stats.joinMatrix[ed] = { hit, termMatch, total: pool.length };
  }
}

// 兜底域序：未命中章节的条目按 curriculum 域排序
function domainIndexOf(grade) {
  const set = new Set();
  for (const e of dump.entries) {
    if (e.grade === grade && CONTENT_TYPES.includes(e.type)) for (const c of e.curriculum || []) set.add(c.split('·')[0]);
  }
  const arr = [...set].sort();
  return (d) => { const i = arr.indexOf((d || '未分类').split('·')[0]); return i === -1 ? arr.length : i; };
}
const domainIdx = Object.fromEntries(BUILD_GRADES.map(g => [g, domainIndexOf(g)]));

// ———— 卡片编译 ————
function makeCard(entry, type, idx, part) {
  const cardKey = `${entry.slug}#${type}-${idx}`;
  return {
    id: cardKey, cardKey, slug: entry.slug,
    deckId: `g${entry.grade}`, type, grade: entry.grade,
    sourceUrl: entry.url, sourceTitle: entry.title,
    seed: fnv1a(cardKey),
    ...part,
  };
}

function compileCloze(e) {
  const cards = [];
  const summary = e.summary || '';
  // 候选顺序：每个 concept 先本名、再其规范别名的长名；最后退到 title（§4 v1.1 放宽 + 别名扩展）
  const cands = [];
  for (const c of e.concepts || []) {
    if (!c) continue;
    cands.push({ probe: c, canon: c });
    const m = aliasMap.get(c);
    if (m) {
      const others = [...m].filter((a) => a !== c && a.length >= 2).sort((a, b) => b.length - a.length);
      for (const a of others) cands.push({ probe: a, canon: c });
    }
  }
  if (e.title) cands.push({ probe: e.title, canon: e.title });
  let hit = null;
  for (const cd of cands) {
    const i = summary.indexOf(cd.probe);
    if (i !== -1) { hit = { probe: cd.probe, canon: cd.canon, at: i }; break; }
  }
  if (!hit) { bumpSkip('cloze', '本名/别名/title 均未出现在 summary'); return cards; }
  if (hit.probe !== hit.canon) stats.clozeSource.alias++;
  else if ((e.concepts || []).includes(hit.probe)) stats.clozeSource.concept++;
  else stats.clozeSource.title++;
  const masked = summary.split(hit.probe).join('＿＿＿');
  const ans = hit.probe === hit.canon ? textToHtml(hit.probe)
    : `${textToHtml(hit.probe)}（规范术语：${textToHtml(hit.canon)}）`;
  cards.push(makeCard(e, 'cloze', 0, {
    frontHtml: textToHtml(masked),
    backHtml: `填空：<b>${ans}</b><hr>` + textToHtml(summary),
    clozeAnswer: hit.probe,
    clozeCanonical: hit.canon,
  }));
  return cards;
}

function compileQa(e) {
  const cards = [];
  const faq = (e.faq || []).filter(f => f && f.q && f.a).slice(0, MAX.qa);
  if (!faq.length) { bumpSkip('qa', 'faq 空或缺 q/a'); return cards; }
  faq.forEach((f, i) => cards.push(makeCard(e, 'qa', i, {
    frontHtml: textToHtml(f.q), backHtml: textToHtml(f.a),
  })));
  return cards;
}

// ———— judge 句式闸门（§4 T-c 泄漏的真正来源是句式，不是答案频率） ————
// 误解侧题干若自带解释（「短语：解释」）会直接读出答案，故只取冒号前的主张；
// 两侧都必须通过同一条「可判命题」闸门，否则该条目整体不出 judge 卡（宁缺毋滥）。
const JUDGE_CUE = /^(误以为|误认为|错误地认为|错误认为|认为|以为|觉得|感觉)\s*/;
const JUDGE_BEHAVIOR_HEAD = /^(把|将|画|作|计算|合并|去|移|添|只|直接|盲目|一律|常|易|忘记|忽略|忽视|混淆|比较|判定|判断|求|设|解|凭|看|用|套|先|再)/;
const JUDGE_BEHAVIOR_HIT = /(当成|当作|误为|误取|取错|写成|漏掉|漏写|漏乘|漏加|漏看|忘记|忽略|忽视|不检查|没检查|没注意|误用|错用|盲目|直接套用|白做|搞反|搞错|算错|看错|记错|混用|乱加|记成|漏了)/;
const JUDGE_CLAIM = /(不是|不等于|大于|小于|属于|成立|需要|必须|都是|都有|一定|只能|不能|不可以|可以|平行|垂直|相同|相反|一致|是)/;
const CLAIM_MAX_LEN = 60;
const JUDGE_LEAK_RE = /(^把|^将|^误|当成|当作|漏|忘记|忽略|忽视|混淆|直接|一律|只算|易错|凭感觉|搞反|搞错|算错|看错|记错|不能混|要拆|先|再)/;

function toClaim(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const i = s.indexOf('：');
  const head = (i > 0 ? s.slice(0, i) : s).trim();
  const explain = i > 0 ? s.slice(i + 1).trim() : null;
  const stripped = head.replace(JUDGE_CUE, '').trim();
  const claim = stripped.length >= 4 ? stripped : head;
  if (claim.length < 4 || claim.length > CLAIM_MAX_LEN) return null;
  if (JUDGE_BEHAVIOR_HEAD.test(claim) || JUDGE_BEHAVIOR_HIT.test(claim)) return null;
  if (!JUDGE_CLAIM.test(claim)) return null;
  if (CONTEXT_REF.test(claim)) return null;
  if (SELF_EXPLANATORY.test(claim)) return null;
  return { claim, explain, full: s };
}

// 提取中文关键词（2-gram 和 3-gram，覆盖更多可能的匹配）
function extractKeywords(s) {
  const text = String(s).replace(/[^\u4e00-\u9fff]/g, ''); // 只保留汉字
  const keywords = new Set();
  // 提取所有 2-gram 和 3-gram
  for (let i = 0; i < text.length - 1; i++) {
    keywords.add(text.slice(i, i + 2));
    if (i < text.length - 2) keywords.add(text.slice(i, i + 3));
  }
  return keywords;
}

// 检查两个 claim 是否主题相关（至少共享 2 个关键词，或共享 1 个 3-gram）
function isTopicallyRelated(a, b) {
  const kwA = extractKeywords(a.claim + ' ' + (a.full || ''));
  const kwB = extractKeywords(b.claim + ' ' + (b.full || ''));
  let shared2 = 0, shared3 = 0;
  for (const w of kwA) {
    if (kwB.has(w)) {
      if (w.length >= 3) shared3++;
      if (w.length >= 2) shared2++;
    }
  }
  // 至少共享 2 个 2-gram 或 1 个 3-gram
  return shared2 >= 2 || shared3 >= 1;
}

function compileJudge(e) {
  const cards = [];
  const wrong = (e.pitfalls || []).filter(Boolean).map(toClaim).find(Boolean);
  if (!wrong) { bumpSkip('judge', '误解侧无可判命题句式'); return cards; }
  let right = null, origin = 'positive';
  // 从正例中选一个与误解侧主题相关的（共享关键词）
  for (const p of (e.examples?.positive || []).filter(Boolean)) {
    const c = toClaim(p);
    if (c && isTopicallyRelated(wrong, c)) { right = c; break; }
  }
  // 兜底：summary
  if (!right) {
    const c = toClaim(e.summary);
    if (c && isTopicallyRelated(wrong, c)) { right = c; origin = 'summary'; }
  }
  // 如果正例和 summary 都不相关，跳过该条目（宁缺毋滥）
  if (!right) { bumpSkip('judge', '正例侧与误解侧主题不相关'); return cards; }
  stats.judgeCorrectOrigin[origin]++;
  stats.judgeWrongSide[wrong.explain ? 'colonHead' : 'wholePitfall']++;
  // 自检：用一条「小学生也能用的句式判别规则」预测答案，准确率就是该型的可猜测程度
  for (const [claim, truth] of [[wrong.claim, false], [right.claim, true]]) {
    stats.judgeLeak.total++;
    if (JUDGE_LEAK_RE.test(claim) === !truth) stats.judgeLeak.hit++;
  }
  // 自检 2：长度线索——「长的那句是正确表述」这类捷径的命中率
  stats.judgeLenLeak.total++;
  if ((right.claim.length > wrong.claim.length) === true) stats.judgeLenLeak.hit++;
  cards.push(makeCard(e, 'judge', 0, {
    frontHtml: textToHtml(wrong.claim),
    backHtml: `这个说法<b>不对</b>。<hr>${textToHtml(wrong.explain || right.claim)}`,
    truthValue: false,
  }));
  cards.push(makeCard(e, 'judge', 1, {
    frontHtml: textToHtml(right.claim),
    backHtml: `这个说法<b>正确</b>。<hr>易混误解（勿采信）：${textToHtml(wrong.full)}`,
    truthValue: true,
  }));
  return cards;
}

// ———— T-d 改错卡（原「反例识别」，2026-11-03 依实测数据重定义） ————
// 实测：本仓 examples.negative 是「错误示范 + 讲解」复合句（用 ——／： 分隔），不是裸反例。
// 直接当选项必然泄漏：讲解里带「是错的 / 应为 / 不是…」，作答案时自证、作干扰项时可反向排除。
// 因此该字段只用于生成式回忆卡：题面 = 示范部分（切掉讲解），背面 = 讲解部分。无选项，无从盲猜。
const ERROR_SPLIT = /(——|—|：)/;
const VERDICT_IN_HEAD = /(是错的|错了|不对|应为|正确应|错在|这是错|误将|误把|不能|不应|不可以|才是|才叫|未必)/;
const CONTEXT_REF = /(方程①|方程②|方程③|方程④|方程⑤|图 [①②③④⑤]|上一步|前面|由.*得|根据.*可知)/;
const SELF_EXPLANATORY = /（[^）]*(无关|只要求|实际上|正确是|应该是|不必|不需要|只要|关键在于)[^）]*）/;
const ACTION_WORD = /(用|选|办|以为|画成|写成|算成|得|认为|列式|计算|代入|化简|展开|合并|移项|设|解|所以|因此|因为|先|再|然后|步骤|做法|方法|\d+[+\-×÷=]|把|将|让|使|给|求|判断|比较|分析|考虑|忽略|忘记|漏|错)/;
function splitError(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const m = s.match(ERROR_SPLIT);
  if (!m || m.index === undefined) return null;
  const head = s.slice(0, m.index).trim().replace(/[，,、]?\s*(错|错了|不对|有误|不准确)\s*$/, '').trim();
  const tail = s.slice(m.index + m[0].length).trim();
  if (head.length < 4 || head.length > 56) return null;
  if (tail.length < 6) return null;
  if (VERDICT_IN_HEAD.test(head)) return null;
  if (CONTEXT_REF.test(head)) return null;  // 示范段引用了未给出的上下文（方程编号、图等），无法独立判断
  if (SELF_EXPLANATORY.test(head)) return null;  // 示范段自带解释（括号内说明答案），题干泄漏
  if (!ACTION_WORD.test(head)) return null;  // 示范段只是结果陈述，没有展示推理/计算步骤
  return { head, tail };
}

function compileFixerror(e) {
  const cards = [];
  const negs = (e.examples?.negative || []).filter(Boolean);
  if (!negs.length) { bumpSkip('fixerror', '无 negative 例子'); return cards; }
  const found = negs.map(splitError).find(Boolean);
  if (!found) { bumpSkip('fixerror', '负例无「示范——讲解」可切结构，或题面自带判词'); stats.fixerrorPool += 0; return cards; }
  stats.fixerrorPool += negs.filter((t) => splitError(t)).length;
  cards.push(makeCard(e, 'fixerror', 0, {
    frontHtml: `下面这一步错在哪里？（${textToHtml(e.title)}）<blockquote>${textToHtml(found.head)}</blockquote>`,
    backHtml: textToHtml(found.tail),
  }));
  return cards;
}

// ———— 排序键：默认版别章节槽 → 域槽 → 型内序 ————
function chapterOf(e) {
  const names = expandNames([...(e.concepts || []), e.title]);
  return chapters.find((c) => c.grade === e.grade &&
    ((c.title && names.has(c.title)) || [...c.nameSet].some((n) => names.has(n))));
}
function sortKeyOf(e, ch) {
  if (ch) return [0, ch.vorder, ch.cindex];
  return [1, domainIdx[e.grade](e.curriculum?.[0]), 0];
}

// ———— 主流程 ————
const byGrade = Object.fromEntries(BUILD_GRADES.map(g => [g, []]));
let totalCards = 0;
for (const e of dump.entries) {
  if (!CONTENT_TYPES.includes(e.type) || !BUILD_GRADES.includes(e.grade)) continue;
  const all = [
    ...compileCloze(e), ...compileQa(e), ...compileJudge(e),
    ...compileFixerror(e),
  ];
  const ch = chapterOf(e);
  const key = sortKeyOf(e, ch);
  for (const c of all) {
    c.sortKey = key;
    c.chapterLabel = ch ? ch.title : null;
    c.chapterHref = ch ? ch.href : null;
    c.deckId = `g${e.grade}`;
    c.term = e.term || null;
    bump(stats.emitted, c.type);
  }
  byGrade[e.grade].push(...all);
  totalCards += all.length;
}

fs.mkdirSync(OUT_DIR, { recursive: true });
// 清掉上一次运行的分片：卡型规则变更后 cardKey 集合会变，孤儿文件会被旧 manifest 引用不到却仍在站上
for (const f of fs.readdirSync(OUT_DIR)) {
  if (/^g\d+(-[sxu](-[ab])?)?\.json$/.test(f)) fs.rmSync(path.join(OUT_DIR, f));
}
const TERM_SLUG = { 上: 's', 下: 'x' };
const sizeRows = [];
for (const g of BUILD_GRADES) {
  const cards = byGrade[g].sort((a, b) =>
    (a.sortKey[0] - b.sortKey[0]) || (a.sortKey[1] - b.sortKey[1]) || (a.sortKey[2] - b.sortKey[2]) ||
    (TYPE_RANK[a.type] - TYPE_RANK[b.type]) || a.cardKey.localeCompare(b.cardKey));
  const groups = { s: [], x: [], u: [] };
  for (const c of cards) groups[TERM_SLUG[c.term] || 'u'].push(c);
  const shardsMeta = [];
  const emitShard = (key, termLabel, list, partLabel) => {
    const json = JSON.stringify({
      format: 'lm-review-pack-shard-v1', grade: g, term: termLabel, part: partLabel || null,
      packVersion: PACK_VERSION, defaultEdition: DEFAULT_EDITION, cards: list,
    });
    const file = `g${g}-${key}${partLabel ? '-' + partLabel : ''}.json`;
    fs.writeFileSync(path.join(OUT_DIR, file), json);
    sizeRows.push({ label: file, n: list.length, raw: json.length, gz: zlib.gzipSync(json).length });
    shardsMeta.push({ file, count: list.length });
  };
  const PART_A = ['cloze', 'qa'];
  for (const key of ['s', 'x', 'u']) {
    if (!groups[key].length) continue;
    const termLabel = key === 's' ? '上' : key === 'x' ? '下' : null;
    const jsonLen = JSON.stringify(groups[key]).length;
    if (jsonLen > 400 * 1024) {
      emitShard(key, termLabel, groups[key].filter((c) => PART_A.includes(c.type)), 'a');
      emitShard(key, termLabel, groups[key].filter((c) => !PART_A.includes(c.type)), 'b');
    } else {
      emitShard(key, termLabel, groups[key], null);
    }
  }
  const manifest = {
    format: 'lm-review-pack-index-v1', grade: g, packVersion: PACK_VERSION, defaultEdition: DEFAULT_EDITION,
    chapters: chapters.filter((c) => c.grade === g).map((c) => ({ label: c.title, href: c.href, term: c.term, order: [c.vorder, c.cindex] })),
    shards: shardsMeta,
  };
  const mj = JSON.stringify(manifest);
  fs.writeFileSync(path.join(OUT_DIR, `g${g}.json`), mj);
  sizeRows.push({ label: `g${g}.json（manifest）`, n: cards.length, raw: mj.length, gz: zlib.gzipSync(mj).length });
}

// ———— 样本预览（每型前 20 张） ————
{
  const groups = {};
  for (const g of BUILD_GRADES) for (const c of byGrade[g]) (groups[c.type] ||= []).push(c);
  const rows = [];
  for (const t of ['cloze', 'qa', 'judge', 'fixerror']) {
    rows.push(`<h2>${t}（共 ${stats.emitted[t] || 0} 张，显示前 20）</h2>`);
    for (const c of (groups[t] || []).slice(0, 20)) {
      const q = c.frontHtml;
      const opts = c.options ? '<ol>' + c.options.map((o, i) => `<li${i === c.answerIndex ? ' style="color:#0a7d32;font-weight:bold"' : ''}>${o}</li>`).join('') + '</ol>' : '';
      rows.push(`<div class="card"><div class="meta">${c.cardKey} · ${c.sourceTitle} · ${c.chapterLabel || '未关联章节'} · ${c.truthValue === undefined ? '' : 'truth=' + c.truthValue}</div>` +
        `<div class="front">${q}</div>${opts}<details><summary>背面</summary>${c.backHtml}</details></div>`);
    }
  }
  fs.writeFileSync(PREVIEW, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="file://${path.join(ROOT, 'node_modules/katex/dist/katex.min.css')}"><style>body{font-family:sans-serif;max-width:880px;margin:auto;padding:16px}.card{border:1px solid #ccc;border-radius:8px;padding:10px;margin:8px 0}.meta{color:#888;font-size:12px}hr{margin:6px 0}</style><h1>复习卡样本目检（T1）</h1>${rows.join('\n')}`);
}

// ———— 报告 ————
const attempted = BUILD_GRADES.reduce((n, g) => n + dump.entries.filter(e => e.grade === g && CONTENT_TYPES.includes(e.type)).length, 0);
console.log('═══ build-review-packs 报告 ═══');
console.log(`输入：${dump.entries.length} 条 published 条目 → 卡包范围（grade ${BUILD_GRADES.join('/')}，内容型）${attempted} 条，packVersion=${PACK_VERSION}`);
console.log('\n—— 每型产出/跳过 ——');
for (const t of ['cloze', 'qa', 'judge', 'fixerror']) {
  const skipped = Object.entries(stats.skip[t] || {});
  console.log(`${t.padEnd(10)} 产出 ${String(stats.emitted[t] || 0).padStart(4)}  跳过 ${skipped.length ? skipped.map(([r, n]) => `${r}×${n}`).join('，') : '无'}`);
}
{
  const clozeSkipped = (stats.skip.cloze || {})['本名/别名/title 均未出现在 summary'] || 0;
  console.log(`cloze 实际跳过率：${(clozeSkipped / attempted * 100).toFixed(1)}%（${clozeSkipped}/${attempted} 条三源皆不中；术语来源：concepts 本名 ${stats.clozeSource.concept} / 别名 ${stats.clozeSource.alias} / title ${stats.clozeSource.title}）`);
}
const judgeEntries = stats.emitted.judge ? stats.emitted.judge / 2 : 0;
const gateFail = Object.entries(stats.skip.judge || {});
console.log(`judge 出卡条目：${judgeEntries}/${attempted}（${(judgeEntries / attempted * 100).toFixed(0)}%），跳过 ${gateFail.map(([r, n]) => `${r}×${n}`).join('，') || '无'}`);
console.log(`judge 配平率：${judgeEntries ? '100%' : 'n/a'}（每条目 1 对 1 错；"对"卡来源 positive ${stats.judgeCorrectOrigin.positive} / summary ${stats.judgeCorrectOrigin.summary}；"错"卡题干来源 冒号前主张 ${stats.judgeWrongSide.colonHead} / 整条误解 ${stats.judgeWrongSide.wholePitfall}）`);
{
  const acc = stats.judgeLeak.total ? stats.judgeLeak.hit / stats.judgeLeak.total : 0;
  console.log(`judge 可猜测度自检：仅按句式判别（把/当成/漏/忘记…→错，否则→对）命中率 ${(acc * 100).toFixed(1)}%（${stats.judgeLeak.hit}/${stats.judgeLeak.total}）——越接近 50% 越安全，>85% 说明该型可被盲选`);
}
{
  const acc = stats.judgeLenLeak.total ? stats.judgeLenLeak.hit / stats.judgeLenLeak.total : 0;
  console.log(`judge 长度线索自检：「较长的一句是对的」命中率 ${(acc * 100).toFixed(1)}%（${stats.judgeLenLeak.hit}/${stats.judgeLenLeak.total}）——接近 50% 说明题干长度不透露答案`);
}
{
  let usable = 0, pool = 0, total = 0;
  for (const e of dump.entries) {
    if (!CONTENT_TYPES.includes(e.type)) continue;
    total++;
    const hits = (e.examples?.negative || []).filter(Boolean).map(splitError).filter(Boolean).length;
    if (hits) { usable++; pool += hits; }
  }
  console.log(`fixerror 组成：题面取「示范」段（背面给讲解），池内可出 ${stats.fixerrorPool} 张 / 当前产出 ${stats.emitted.fixerror || 0} 张（MAX=1，余量留给后续提 MAX）`);
  console.log(`fixerror 全站上限：${usable}/${total} 条可切，共 ${pool} 张素材（因 MAX=1 只取 ${stats.emitted.fixerror || 0}）`);
}

console.log('\n—— 教材章节关联矩阵（别名扩展，grade 匹配） ——');
for (const [ed, m] of Object.entries(stats.joinMatrix)) {
  console.log(`${ed.padEnd(9)} 命中 ${m.hit}/${m.total}（${(m.hit / m.total * 100).toFixed(0)}%），其中 term 一致 ${m.termMatch}${ed === DEFAULT_EDITION ? '   ← DEFAULT_EDITION（选定）' : ''}`);
}
const unjoined = BUILD_GRADES.reduce((n, g) => n + byGrade[g].filter(c => !c.chapterLabel).length, 0);
console.log(`未命中章节的卡片数：${unjoined}（按课程域序兜底排在同年级末尾）`);

console.log('\n—— pack 体积（manifest + 按 term 分片，T2 fetch g{N}.json 后按 shards 列表取分片）——');
for (const r of sizeRows) {
  const flag = r.raw > 400 * 1024 ? ' ⚠ 超 400KB' : '';
  console.log(`${r.label.padEnd(16)} ${String(r.n).padStart(4)} 张，原始 ${(r.raw / 1024).toFixed(1)} KB，gzip ${(r.gz / 1024).toFixed(1)} KB${flag}`);
}
console.log(`\nKaTeX：块级 $$ 跳过段 ${stats.blockFormulaSkipped}，行内渲染失败退化 ${stats.texFail}`);
console.log(`合计 ${totalCards} 张 → ${OUT_DIR}`);
console.log(`样本目检页 → ${PREVIEW}`);
