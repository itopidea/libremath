/**
 * B 批次白名单静态排雷脚本模板（libremath-textbook-batch 技能资产）
 *
 * 用法：
 *   1. cp 本文件 /tmp/bN-check.mjs
 *   2. 修改 ROOT 下方 groups：列出本批【全部触达文件】——新建 textbook 页 + 被改 evidence/挂靠的已发布页
 *   3. NEW_TEXTBOOK 填本批新建的 textbook slug（status 必须 review）
 *   4. REQUIRED_NEW 填本批在 concepts.yaml 新登记/挂靠的名称
 *   5. MAP_VOLUMES 填本批重写的 volume id（如 ['jiushang','jiuxia']）
 *   6. node /tmp/bN-check.mjs，0 问题后再把六条门禁交给用户
 *
 * 依赖：仓库已装 gray-matter、js-yaml（content 构建本身使用）
 */
import { createRequire } from 'module';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/home/itopidea/文档/libremath';
const require = createRequire(path.join(ROOT, 'package.json'));
const matter = require('gray-matter');
const yaml = require('js-yaml');

// ============ 每批配置区（必改） ============
const groups = {
  // def: ['slug-a', 'slug-b'],
  // theorem: [...],
  // formula: [...],
  // model: [...],
  textbook: [
    // 'renjiao-jiushang-er-ci-han-shu',
  ],
};
const NEW_TEXTBOOK = new Set([
  // 本批新建 textbook slug（要求 status: review）
]);
const REQUIRED_NEW = [
  // 本批在 concepts.yaml 补登的挂靠名/新概念名
];
const MAP_VOLUMES = [
  // 'jiushang',
];
// ============ 配置区结束 ============

const errors = [];
const warn = (f, m) => errors.push(`${f}: ${m}`);

// ---------- 数据文件 ----------
const cRaw = yaml.load(fs.readFileSync(path.join(ROOT, 'src/data/concepts.yaml'), 'utf8'));
const cEntries = Array.isArray(cRaw) ? cRaw : cRaw.concepts;
const cNames = new Set();
for (const e of cEntries) {
  cNames.add(e.name);
  for (const a of (e.aliases || [])) cNames.add(a);
}
const tRaw = yaml.load(fs.readFileSync(path.join(ROOT, 'src/data/taxonomy.yaml'), 'utf8'));
const curLegal = new Set();
for (const d of tRaw.domains)
  for (const stageThemes of Object.values(d.themes))
    for (const t of stageThemes) curLegal.add(`${d.name}·${t}`);

// 注意：textbook-map.yaml 顶层是数组，不是 { volumes: [...] }
const mapDoc = yaml.load(fs.readFileSync(path.join(ROOT, 'src/data/textbook-map.yaml'), 'utf8'));
const volumes = Array.isArray(mapDoc) ? mapDoc : (mapDoc.volumes || []);
const mapSlugs = new Set();
for (const v of volumes) for (const ch of v.chapters || []) if (ch.slug) mapSlugs.add(ch.slug);

for (const n of REQUIRED_NEW) if (!cNames.has(n)) warn('concepts.yaml', `本批新登记名缺失「${n}」`);

// ---------- 逐文件 ----------
const FORBIDDEN_H2 = /^##\s+(易错|正例|反例|FAQ)/;
const COMP_TAGS = /<\/?[A-Z][A-Za-z0-9]*(?:\s[^>]*?)?\/?>/g;
let total = 0;
for (const [dir, arr] of Object.entries(groups)) {
  for (const slug of arr) {
    total++;
    const rel = `${dir}/${slug}.mdx`;
    const fp = path.join(ROOT, 'src/content', rel);
    let raw, data, body;
    try { raw = fs.readFileSync(fp, 'utf8'); ({ data, content: body } = matter(raw)); }
    catch (e) { warn(rel, 'frontmatter 解析失败: ' + e.message); continue; }

    if (data.slug !== slug) warn(rel, `slug 不一致：${data.slug}`);
    for (const k of ['title', 'summary', 'curriculum', 'evidence', 'author', 'reviewer', 'status', 'updated'])
      if (data[k] === undefined) warn(rel, `缺字段 ${k}`);
    if (data.author !== '王老师' || data.reviewer !== '李老师') warn(rel, '署名异常');
    // 注意：gray-matter 会把日期解析成 Date 对象，只能对 raw 文本跑正则
    if (!/^updated: \d{4}-\d{2}-\d{2}$/m.test(raw)) warn(rel, `updated 异常：${(raw.match(/^updated: .*$/m) || [''])[0]}`);
    if (NEW_TEXTBOOK.has(slug) && data.status !== 'review') warn(rel, '新建 textbook 页 status 应为 review');

    for (const c of (data.curriculum || [])) if (!curLegal.has(c)) warn(rel, `curriculum 非法「${c}」`);
    for (const c of (data.concepts || [])) if (!cNames.has(c)) warn(rel, `concepts 未登记「${c}」`);
    for (const c of (data.related || [])) if (!cNames.has(c)) warn(rel, `related 未登记「${c}」`);

    for (const block of Object.values(data.examples || {}))
      for (const s of (Array.isArray(block) ? block : []))
        if ((String(s).split('"').length - 1) % 2) warn(rel, `examples 半角双引号不成对：${String(s).slice(0, 30)}`);

    let inFence = false;
    body.split('\n').forEach((line, i) => {
      if (line.startsWith('```')) { inFence = !inFence; return; }
      if (inFence) return;
      if (FORBIDDEN_H2.test(line)) warn(rel, `L${i + 1} 禁用 h2：${line.trim()}`);
      if (/^\s*\|/.test(line)) {
        for (const cell of line.replace(/^\s*\|/, '').split('|')) {
          for (const m of (cell.match(/\$[^$]*\$/g) || [])) {
            const inner = m.slice(1, -1).replace(/\\(?:lvert|rvert|vert|mid|\\|)/g, '');
            if (inner.includes('|')) warn(rel, `L${i + 1} 表格数学段含裸竖线：${m}`);
          }
        }
      }
      // 裸尖括号探测：先剥 blockquote 行首 >、行内代码、数学段、大写组件标签
      const probe = line
        .replace(/^\s*>\s?/, '')
        .replace(/`[^`]*`/g, '')
        .replace(/\$\$[^$]*\$\$/g, '')
        .replace(/\$[^$]*\$/g, '')
        .replace(COMP_TAGS, '');
      if (/[<>]/.test(probe)) warn(rel, `L${i + 1} 疑似裸尖括号：${line.trim().slice(0, 60)}`);
    });

    if (dir === 'textbook') {
      if (!mapSlugs.has(slug)) warn(rel, 'textbook-map 总账无此 slug');
      if (!data.textbook?.[0]?.unit) warn(rel, '缺 textbook.unit');
      for (const h of ['## 定义', '## 学习顺序', '## 本章的三条主线结论', '## 自测', '## 学完本章之后'])
        if (!body.includes(h)) warn(rel, `缺章节 ${h}`);
    }
  }
}

// 总账双向核对
for (const s of NEW_TEXTBOOK) {
  if (!mapSlugs.has(s)) warn('textbook-map.yaml', `缺 slug ${s}`);
  if (!fs.existsSync(path.join(ROOT, 'src/content/textbook', `${s}.mdx`)))
    warn('textbook-map.yaml', `slug ${s} 无对应文件`);
}
// 仅校验本批开建（slug 非 null）章的 concepts，未开建章缺名留给后续批次
for (const v of volumes.filter((x) => MAP_VOLUMES.includes(x.volume)))
  for (const ch of (v.chapters || []).filter((c) => c.slug))
    for (const c of (ch.concepts || []))
      if (!cNames.has(c)) warn('textbook-map.yaml', `${v.volume} 第${ch.no}章 concepts 未登记「${c}」`);

if (errors.length) {
  console.log(`发现 ${errors.length} 个问题：`);
  console.log([...new Set(errors)].sort().join('\n'));
  process.exit(1);
}
console.log(`排雷通过：白名单 ${total} 个文件 + 数据文件，未发现问题。`);
