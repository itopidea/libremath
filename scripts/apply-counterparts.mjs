#!/usr/bin/env node
/**
 * 把 scripts/data/counterparts-*.mjs 的跨版本对应章分组写回 src/data/textbook-map.yaml。
 *
 * 用法：
 *   node scripts/apply-counterparts.mjs          # dry-run，只打印计划与统计，预览落 /tmp/lm-cp-preview.yaml
 *   node scripts/apply-counterparts.mjs --write  # 落盘（原文先备份到 /tmp/textbook-map.yaml.bak）
 *
 * 约束：
 *   - 只动章条目里的 counterparts 一行，其余行逐字节保持不动（不用 YAML.stringify，避免注释与字段顺序被重排）
 *   - 分组双向登记，天然满足规则 27 的对称要求
 *   - 同版本成员互相排除（规则 27 判「同一版本无需登记」为 error）
 *   - 分组里消失的章会清掉旧 counterparts，保证 YAML 与映射表一致
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(import.meta.dirname, '..');
const req = createRequire(path.join(ROOT, 'package.json'));
const yaml = req('js-yaml');
const MAP = path.join(ROOT, 'src/data/textbook-map.yaml');
const WRITE = process.argv.includes('--write');

// 两张映射表分学段维护：初中（4 版本）与小学（人教 / 北师大）
const TABLES = [
  { name: '初中', file: 'scripts/data/counterparts-junior.mjs' },
  { name: '小学', file: 'scripts/data/counterparts-primary.mjs' },
];
for (const t of TABLES) {
  const mod = await import(path.join(ROOT, t.file));
  t.GROUPS = mod.GROUPS;
  t.UNPAIRED = mod.UNPAIRED ?? [];
}

const doc = yaml.load(fs.readFileSync(MAP, 'utf8'));
const baseLabel = (t) => String(t ?? '').replace(/[（(].*?[)）]\s*$/, '').trim();

/** slug -> { edition, grade, term, title } */
const info = new Map();
for (const vol of doc) {
  const edition = vol.edition_id ?? baseLabel(vol.edition);
  for (const ch of vol.chapters ?? []) {
    if (!ch.slug) continue;
    info.set(ch.slug, { slug: ch.slug, edition, grade: vol.grade, term: vol.term, title: ch.title });
  }
}

/* ---------- 分组校验 + 生成计划 ---------- */
const problems = [];
let intraEditionSkips = 0;
const plan = new Map(); // slug -> Set(对应章 slug)
const fromTable = new Map(); // slug -> 学段标签（用于分学段统计）
const link = (a, b) => {
  if (!plan.has(a)) plan.set(a, new Set());
  plan.get(a).add(b);
};

for (const table of TABLES) {
  table.GROUPS.forEach((group, gi) => {
    const tag = `${table.name} 组 ${gi + 1}`;
    for (const slug of group) if (!info.has(slug)) problems.push(`${tag}：总账里没有章「${slug}」`);
    if (new Set(group).size !== group.length) problems.push(`${tag}：组内有重复 slug`);
    for (const a of group) {
      for (const b of group) {
        if (a === b) continue;
        const ia = info.get(a);
        const ib = info.get(b);
        if (!ia || !ib) continue;
        // 同版本成员只作「分组内的知识簇」参照，彼此不登记（规则 27 判为 error）
        if (ia.edition === ib.edition) {
          intraEditionSkips += 1;
          continue;
        }
        link(a, b);
        fromTable.set(a, table.name);
      }
    }
  });
  for (const slug of table.UNPAIRED) {
    if (!info.has(slug)) problems.push(`${table.name} UNPAIRED 里的「${slug}」不存在`);
  }
}
for (const [slug, set] of plan) if (set.size === 0) problems.push(`「${slug}」的对应集为空`);

/* ---------- 统计 ---------- */
let adjacentPairs = 0;
const gap2 = [];
for (const [slug, set] of plan) {
  for (const other of set) {
    if (slug >= other) continue; // 每对数一次
    const d = Math.abs(info.get(slug).grade - info.get(other).grade);
    if (d >= 2) gap2.push(`${slug}（${info.get(slug).grade}${info.get(slug).term}《${info.get(slug).title}》）↔ ${other}（${info.get(other).grade}${info.get(other).term}《${info.get(other).title}》）`);
    else if (d === 1) adjacentPairs += 1;
  }
}
const gap2Pairs = gap2.length;
const bands = [
  { label: '小学', range: (g) => g >= 1 && g <= 6 },
  { label: '初中', range: (g) => g >= 7 && g <= 9 },
  { label: '高中', range: (g) => g >= 10 },
];
const allChapterValues = [...info.values()];
const sizes = [...plan.values()].map((s) => s.size).sort((a, b) => b - a);
const maxEntry = sizes[0] ?? 0;

console.log(`映射表：${TABLES.map((t) => `${t.name} ${t.GROUPS.length} 组`).join('｜')}`);
console.log(`counterparts 条目合计 ${sizes.reduce((a, b) => a + b, 0)} 条，单章最多 ${maxEntry} 条`);
for (const band of bands) {
  const chapters = allChapterValues.filter((v) => band.range(v.grade));
  if (!chapters.length) continue;
  const covered = chapters.filter((v) => plan.has(v.slug));
  console.log(`${band.label}：覆盖 ${covered.length} / ${chapters.length} 章（${((covered.length / chapters.length) * 100).toFixed(1)}%）`);
}
console.log(`跨年级的「对」：差 1 个年级 ${adjacentPairs} 对，差 ≥2 个年级 ${gap2Pairs} 对`);
console.log(`  规则 27 旧口径「年级号不同即 warning」→ warning ≈ ${2 * (adjacentPairs + gap2Pairs)} 条`);
console.log(`  规则 27 现行口径「年级差 ≥2 才 warning」→ warning ≈ ${2 * gap2Pairs} 条`);
for (const g of gap2) console.log(`   ! 跨两级，需人工确认：${g}`);
console.log(`同版本成员互不登记（跳过）${intraEditionSkips} 次`);
const byEdition = new Map();
for (const slug of plan.keys()) {
  const e = info.get(slug).edition;
  byEdition.set(e, (byEdition.get(e) ?? 0) + 1);
}
console.log(`按版本覆盖：${[...byEdition].map(([e, n]) => `${e} ${n} 章`).join('｜')}`);
for (const band of bands) {
  const chapters = allChapterValues.filter((v) => band.range(v.grade) && !plan.has(v.slug));
  if (!chapters.length) continue;
  console.log(`未配对的${band.label}章 ${chapters.length} 个：`);
  for (const v of chapters) console.log(`   - ${v.slug}（${v.edition} ${v.grade}${v.term}《${v.title}》）`);
}

if (problems.length) {
  console.log(`\n!! 校验问题 ${problems.length} 条，未做任何改动：`);
  for (const p of problems) console.log('   - ' + p);
  process.exit(1);
}

/* ---------- 文本级写回 ---------- */
const applyText = (text) => {
  const ls = text.split('\n');
  const res = [];
  let added = 0;
  let replaced = 0;
  let cleared = 0;
  let i = 0;
  while (i < ls.length) {
    const line = ls[i];
    if (!/^ {4}- no:/.test(line)) { res.push(line); i += 1; continue; }
    const blk = [line];
    i += 1;
    while (i < ls.length) {
      const nx = ls[i];
      if (/^ {4}- /.test(nx) || /^ {2}\S/.test(nx) || /^\S/.test(nx)) break; // 下一条章 / 下一册 / 顶层
      blk.push(nx);
      i += 1;
    }
    // 条目尾部的空行不属于条目内容，单独回填
    const trailing = [];
    while (blk.length && blk[blk.length - 1].trim() === '') trailing.unshift(blk.pop());
    const slugLine = blk.find((l) => /^ {6}slug: /.test(l));
    const slug = slugLine ? slugLine.replace(/^ {6}slug: /, '').trim() : null;
    const set = slug ? plan.get(slug) : null;
    const cpIdx = blk.map((l, k) => (/^ {6}counterparts:/.test(l) ? k : -1)).filter((k) => k >= 0);
    if (set && set.size) {
      const next = `      counterparts: [${[...set].sort().join(', ')}]`;
      if (cpIdx.length) {
        for (const k of cpIdx) { blk[k] = next; replaced += 1; }
      } else {
        blk.push(next);
        added += 1;
      }
    } else if (cpIdx.length) {
      for (const k of cpIdx.reverse()) blk.splice(k, 1);
      cleared += 1;
    }
    res.push(...blk, ...trailing);
  }
  return { text: res.join('\n'), added, replaced, cleared };
};

const src = fs.readFileSync(MAP, 'utf8');
const result = applyText(src);
console.log(`\n写回计划：新增 ${result.added} 行、改写 ${result.replaced} 行、清空 ${result.cleared} 行`);
console.log(`行数 ${src.split('\n').length} → ${result.text.split('\n').length}`);

if (!WRITE) {
  fs.writeFileSync('/tmp/lm-cp-preview.yaml', result.text);
  console.log('dry-run：预览已写 /tmp/lm-cp-preview.yaml，仓库文件未改动（加 --write 落盘）');
} else {
  fs.copyFileSync(MAP, '/tmp/textbook-map.yaml.bak');
  fs.writeFileSync(MAP, result.text);
  console.log(`已写回 src/data/textbook-map.yaml，原文件备份在 /tmp/textbook-map.yaml.bak`);
}
