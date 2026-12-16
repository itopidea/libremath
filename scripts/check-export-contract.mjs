/**
 * 导出数据契约校验（schema 1.4+，供 arinbe 等下游构建期对接）。
 * 在 `astro build` + `export-data` 之后运行，校验：
 *  - 各导出文件的 schemaVersion / contentVersion 一致；
 *  - 概念 id 全局唯一、格式合法，prerequisites / related / dependents_ids / concept_ids 引用有效；
 *  - 章节 anchors 的 conceptId 属于本章、锚点在构建出的 HTML 中真实存在；
 *  - methods 全部落在 arinbe 8 类词表内；
 *  - manifest 文件的 sha256 / bytes 与实际产物一致；
 *  - concepts.yaml 落盘 id 与 concept_index 一致（防改名/改表漂移）。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import yaml from 'js-yaml';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const errors = [];
const warnings = [];
const err = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);

function readJson(name) {
  const file = path.join(DIST, name);
  if (!fs.existsSync(file)) {
    err(`缺少 dist/${name}，请先运行 astro build 与 export-data`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    err(`dist/${name} 解析失败：${e.message}`);
    return null;
  }
}

const full = readJson('libremath.json');
const ciFile = readJson('concept_index.json');
const tmFile = readJson('textbook-map.json');
const manifest = readJson('manifest.json');
if (!full || !ciFile || !tmFile || !manifest) {
  console.error(errors.join('\n'));
  process.exit(1);
}

const schemaVersion = full.schemaVersion;
for (const [name, file] of [
  ['concept_index.json', ciFile],
  ['textbook-map.json', tmFile],
  ['manifest.json', manifest],
]) {
  if (file.schemaVersion !== schemaVersion) {
    err(`schemaVersion 不一致：libremath.json=${schemaVersion}，${name}=${file.schemaVersion}`);
  }
  if (file.contentVersion !== full.contentVersion) {
    err(`contentVersion 不一致：libremath.json=${full.contentVersion}，${name}=${file.contentVersion}`);
  }
}

const concepts = ciFile.concept_index ?? [];
const volumes = tmFile.volumes ?? [];
const entries = full.entries ?? [];
const ID_RE = /^concept_[0-9a-f]{12}(_\d+)?$/;

/* ---------- 概念主键与引用 ---------- */
const ids = new Map();
for (const c of concepts) {
  if (!c.id || !ID_RE.test(c.id)) err(`概念「${c.name}」id 非法：${JSON.stringify(c.id)}`);
  if (ids.has(c.id)) err(`概念 id 重复：${c.id}（${ids.get(c.id)} / ${c.name}）`);
  else ids.set(c.id, c.name);
}
const checkRef = (owner, field, id) => {
  if (!ids.has(id)) err(`${owner} 的 ${field} 引用了不存在的概念 id「${id}」`);
};
for (const c of concepts) {
  for (const p of c.prerequisites ?? []) checkRef(`概念「${c.name}」`, 'prerequisites', p.id);
  for (const r of c.related ?? []) checkRef(`概念「${c.name}」`, 'related', r);
  for (const r of c.dependents_ids ?? []) checkRef(`概念「${c.name}」`, 'dependents_ids', r);
  if (c.planned !== (c.slug == null)) err(`概念「${c.name}」planned 与 slug 不一致`);
  if (c.href && !c.href.startsWith(`${full.site}/`)) warn(`概念「${c.name}」href 非本站 URL：${c.href}`);
}

/* ---------- 思想方法词表 ---------- */
const vocab = new Set(full.contract?.methodVocabulary?.arinbe ?? []);
if (vocab.size !== 8) err(`contract.methodVocabulary.arinbe 应为 8 类，实际 ${vocab.size} 类`);
const checkMethods = (owner, methods) => {
  for (const m of methods ?? []) {
    if (!vocab.has(m)) err(`${owner} 的 methods 含词表外取值「${m}」`);
  }
};
for (const c of concepts) checkMethods(`概念「${c.name}」`, c.methods);
const methodMapping = full.contract?.methodVocabulary?.siteIdeaToArinbe ?? {};
for (const [idea, method] of Object.entries(methodMapping)) {
  if (!vocab.has(method)) {
    err(`contract.methodVocabulary.siteIdeaToArinbe 的「${idea}」映射到词表外取值「${method}」`);
  }
}

/* ---------- 概念元数据来源与示例/易错点结构 ---------- */
const METHOD_SOURCES = new Set(['explicit', 'derived', 'curriculum']);
const RELATED_SOURCES = new Set(['explicit', 'derived']);
const EXAMPLE_TYPES = new Set(['worked', 'counterexample', 'problem']);
for (const c of concepts) {
  if (c.methods?.length && !METHOD_SOURCES.has(c.methods_source)) {
    err(`概念「${c.name}」methods 非空但 methods_source 非法：${JSON.stringify(c.methods_source)}`);
  }
  if (!c.methods?.length && c.methods_source != null) {
    err(`概念「${c.name}」methods 为空但 methods_source=${JSON.stringify(c.methods_source)}`);
  }
  if (c.related?.length && !RELATED_SOURCES.has(c.related_source)) {
    err(`概念「${c.name}」related 非空但 related_source 非法：${JSON.stringify(c.related_source)}`);
  }
  if (!c.related?.length && c.related_source != null) {
    err(`概念「${c.name}」related 为空但 related_source=${JSON.stringify(c.related_source)}`);
  }
  const exIds = new Set();
  for (const ex of c.examples ?? []) {
    if (!ex.id || exIds.has(ex.id)) err(`概念「${c.name}」example id 缺失或重复：${JSON.stringify(ex.id)}`);
    exIds.add(ex.id);
    if (!ex.text || !ex.href || !EXAMPLE_TYPES.has(ex.type)) {
      err(`概念「${c.name}」example 结构不完整（需 text/href/type）：${JSON.stringify(ex.id)}`);
    }
    if (ex.source && (!ex.source.type || !ex.source.slug)) {
      err(`概念「${c.name}」example source 缺少 type/slug：${JSON.stringify(ex.id)}`);
    }
  }
  const misIds = new Set();
  for (const mis of c.misconceptions ?? []) {
    if (!mis.id || misIds.has(mis.id)) err(`概念「${c.name}」misconception id 缺失或重复：${JSON.stringify(mis.id)}`);
    misIds.add(mis.id);
    if (!mis.text) err(`概念「${c.name}」misconception 缺少 text：${JSON.stringify(mis.id)}`);
  }
}

/* ---------- 教材章节：concept_ids / anchors / methods ---------- */
const missingHtml = [];
let anchorTotal = 0;
let publishedChapters = 0;
for (const vol of volumes) {
  for (const ch of vol.chapters ?? []) {
    const owner = `${vol.edition_label}/${vol.volume_title} 第${ch.no}章《${ch.title}》`;
    const chIds = new Set(ch.concept_ids ?? []);
    for (const id of chIds) checkRef(owner, 'concept_ids', id);
    if (ch.slug && ch.concept_slugs?.length > 0) {
      for (const id of chIds) {
        const c = concepts.find((x) => x.id === id);
        if (c && c.slug && !ch.concept_slugs.includes(c.slug)) {
          // 允许一页承载多个概念（slug 相同），不视为错误
        }
      }
    }
    checkMethods(owner, ch.methods);
    if (ch.status !== 'published') continue;
    publishedChapters++;
    if (ch.anchors?.length) {
      const candidates = [
        path.join(DIST, 'textbook', ch.slug, 'index.html'),
        path.join(DIST, 'textbook', `${ch.slug}.html`),
      ];
      const htmlFile = candidates.find((p) => fs.existsSync(p));
      if (!htmlFile) {
        missingHtml.push(ch.slug);
        continue;
      }
      const html = fs.readFileSync(htmlFile, 'utf8');
      for (const a of ch.anchors) {
        anchorTotal++;
        if (!a.anchor?.startsWith('#')) err(`${owner} anchor 格式非法：${JSON.stringify(a.anchor)}`);
        if (!chIds.has(a.conceptId)) {
          err(`${owner} anchor 的 conceptId 不在本章 concept_ids 中：${a.conceptId}`);
        }
        if (a.anchor && !html.includes(`id="${a.anchor.slice(1)}"`)) {
          err(`${owner} anchor「${a.anchor}」在 ${path.relative(ROOT, htmlFile)} 中不存在`);
        }
      }
    }
  }
}
for (const slug of missingHtml) {
  err(`已发布章节 ${slug} 的 HTML 不存在，无法校验 anchors（请先完整构建）`);
}

/* ---------- concepts.yaml 落盘 id 与导出一致 ---------- */
const yamlPath = path.join(ROOT, 'src/data/concepts.yaml');
if (fs.existsSync(yamlPath)) {
  const raw = yaml.load(fs.readFileSync(yamlPath, 'utf8'));
  const list = Array.isArray(raw) ? raw : (raw?.concepts ?? []);
  for (const c of list) {
    if (!c.id) {
      warn(`concepts.yaml 概念「${c.name}」缺少落盘 id`);
      continue;
    }
    const exported = concepts.find((x) => x.name === c.name);
    if (!exported) err(`concepts.yaml 概念「${c.name}」未出现在 concept_index 导出中`);
    else if (exported.id !== c.id) err(`概念「${c.name}」导出的 id（${exported.id}）与 concepts.yaml（${c.id}）不一致`);
  }
}

/* ---------- manifest 完整性 ---------- */
const files = manifest.files ?? {};
if (!Object.keys(files).length) err('manifest.json 未列出任何文件');
for (const [name, meta] of Object.entries(files)) {
  const file = path.join(DIST, name);
  if (!fs.existsSync(file)) {
    err(`manifest 列出的 dist/${name} 不存在`);
    continue;
  }
  const buf = fs.readFileSync(file);
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (meta.sha256 !== sha) err(`manifest 校验失败：${name} sha256 不一致`);
  if (meta.bytes !== buf.length) err(`manifest 校验失败：${name} bytes 不一致（${meta.bytes} != ${buf.length}）`);
}

/* ---------- 计数 ---------- */
if (full.counts?.total !== entries.length) {
  err(`libremath.json counts.total=${full.counts?.total} 与 entries.length=${entries.length} 不一致`);
}
if (full.counts?.concepts !== concepts.length) {
  err(`libremath.json counts.concepts=${full.counts?.concepts} 与 concept_index.length=${concepts.length} 不一致`);
}

const lines = [
  `导出契约校验：schema ${schemaVersion}，${entries.length} 篇内容，${concepts.length} 个概念，${volumes.length} 册，${publishedChapters} 个已发布章节，${anchorTotal} 个锚点，manifest ${Object.keys(files).length} 个文件`,
];
for (const w of warnings) lines.push(`△ ${w}`);
for (const e of errors) lines.push(`✗ ${e}`);
if (errors.length) {
  console.error(lines.join('\n'));
  console.error(`\n导出契约校验失败：${errors.length} 个错误`);
  process.exit(1);
}
console.log(lines.join('\n'));
console.log(`✓ 导出契约校验通过${warnings.length ? `（${warnings.length} 条提示）` : ''}`);
