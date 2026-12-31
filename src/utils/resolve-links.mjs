/**
 * 把 frontmatter 中的名称字符串（related / priorConcepts / concepts）
 * 解析为站内链接。规则：
 *  1. 先查已发布页面的 title / aliases → 命中得 /{type}/{slug}
 *  2. 再查 concepts.yaml 的 name / aliases（slug 非空）
 *  3. 都不命中（或概念页未创建）→ 无 href，前端不展示该词条，杜绝死链
 * 装配口径：一个术语只认一个主人——先登记 title / name，再用 aliases 填空，
 * 同词先到先得（见 assembleIndex），与 src/plugins/autolink.mjs 保持一致，
 * 避免正文自动内链与「相关概念」对同一个词给出不同目标。
 * 构建期纯函数，供 6 个 [slug].astro 共用。
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

// dev / build / 校验脚本均从项目根启动，用 cwd 定位可避免 SSR 产物中 import.meta.url 漂移
const conceptsPath = path.join(process.cwd(), 'src/data/concepts.yaml');

// 构建期单进程渲染全部页面，模块级缓存避免每页重复读盘 + YAML 解析 + 重建索引；
// dev 模式不缓存，保证 concepts.yaml 改动即改即见
const useCache = process.env.NODE_ENV === 'production' || process.argv.includes('build');
let conceptsCache = null;
let conceptIndexCache = null;
let conceptIdIndexCache = null;
let pageIndexCache = null;
let pageIndexSource = null;

/** @returns {Array<{name:string, aliases:string[], slug:string|null, type:string}>} */
export function loadConcepts() {
  if (useCache && conceptsCache) return conceptsCache;
  const raw = fs.readFileSync(conceptsPath, 'utf8');
  const parsed = /** @type {any} */ (yaml.load(raw));
  if (useCache) conceptsCache = parsed;
  return parsed;
}

/**
 * 由全部集合条目构建「页面标题/同义词 → href」索引。
 * @param {Record<string, any[]>} collectionsMap  { def: [...entries], ... }
 */
export function buildPageIndex(collectionsMap) {
  if (useCache && pageIndexCache && pageIndexSource === collectionsMap) {
    return pageIndexCache;
  }
  const items = [];
  for (const [type, entries] of Object.entries(collectionsMap)) {
    for (const entry of entries) {
      const d = entry.data ?? entry;
      const slug = entry.id ?? d.slug;
      items.push({ href: `/${type}/${slug}`, name: d.title, aliases: d.aliases });
    }
  }
  const index = assembleIndex(items);
  if (useCache) { pageIndexCache = index; pageIndexSource = collectionsMap; }
  return index;
}

/** concepts.yaml 的 name/aliases → href（slug 为空表示页面未创建，跳过） */
export function buildConceptIndex(concepts = loadConcepts()) {
  if (useCache && conceptIndexCache) return conceptIndexCache;
  const items = [];
  for (const c of concepts) {
    if (!c.slug || !c.type) continue;
    items.push({
      href: `/${c.type}/${c.slug}`,
      name: c.name,
      aliases: c.aliases,
      // autolinkName: false 的条目不让 name 参与装配（同名异义时让位），与 autolink 一致
      nameOptOut: c.autolinkName === false,
    });
  }
  const index = assembleIndex(items);
  if (useCache) conceptIndexCache = index;
  return index;
}

/** concepts.yaml 的 name/aliases → 稳定概念 id（供 fjq.org 演示等外部 id 对齐） */
export function buildConceptIdIndex(concepts = loadConcepts()) {
  if (useCache && conceptIdIndexCache) return conceptIdIndexCache;
  const index = new Map();
  const claim = (term, id) => {
    if (term && !index.has(term)) index.set(term, id);
  };
  const withId = concepts.filter((c) => c.id);
  for (const c of withId) claim(c.name, c.id);
  for (const c of withId) for (const alias of c.aliases ?? []) claim(alias, c.id);
  if (useCache) conceptIdIndexCache = index;
  return index;
}

/**
 * 术语 → href 的统一装配：先登记各条目的「本名」（页面 title / 概念 name），
 * 再用 aliases 填空，同一术语先到先得。
 * 旧实现是一遍 set()，后写覆盖前写，导致一个词链向哪个页面取决于 YAML 行序，
 * 「正弦定理」曾被平面向量页的别名抢走。口径与 src/plugins/autolink.mjs 保持一致。
 * @param {{href:string, name:string, aliases?:string[], nameOptOut?:boolean}[]} items
 */
function assembleIndex(items) {
  const index = new Map();
  const claim = (term, href) => {
    if (term && !index.has(term)) index.set(term, href);
  };
  for (const it of items) if (!it.nameOptOut) claim(it.name, it.href);
  for (const it of items) for (const alias of it.aliases ?? []) claim(alias, it.href);
  return index;
}

/**
 * @param {string[]} names
 * @param {Map<string,string>} pageIndex
 * @param {Map<string,string>} [conceptIndex]
 * @param {string} [selfHref] 排除当前页自链
 * @returns {{label:string, href?:string}[]}
 */
export function resolveLinks(names, pageIndex, conceptIndex, selfHref) {
  const seen = new Set();
  const out = [];
  for (const name of names) {
    if (seen.has(name)) continue;
    seen.add(name);
    const href = pageIndex.get(name) ?? conceptIndex?.get(name);
    out.push({
      label: name,
      ...(href && href !== selfHref ? { href } : {}),
    });
  }
  return out;
}
