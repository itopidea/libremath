/**
 * 把 frontmatter 中的名称字符串（related / priorConcepts / concepts）
 * 解析为站内链接。规则：
 *  1. 先查已发布页面的 title / aliases → 命中得 /{type}/{slug}
 *  2. 再查 concepts.yaml 的 name / aliases（slug 非空）
 *  3. 都不命中（或概念页未创建）→ 无 href，前端不展示该词条，杜绝死链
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
  const index = new Map();
  for (const [type, entries] of Object.entries(collectionsMap)) {
    for (const entry of entries) {
      const d = entry.data ?? entry;
      const slug = entry.id ?? d.slug;
      const href = `/${type}/${slug}`;
      index.set(d.title, href);
      for (const alias of d.aliases ?? []) index.set(alias, href);
    }
  }
  if (useCache) { pageIndexCache = index; pageIndexSource = collectionsMap; }
  return index;
}

/** concepts.yaml 的 name/aliases → href（slug 为空表示页面未创建，跳过） */
export function buildConceptIndex(concepts = loadConcepts()) {
  if (useCache && conceptIndexCache) return conceptIndexCache;
  const index = new Map();
  for (const c of concepts) {
    if (!c.slug || !c.type) continue;
    const href = `/${c.type}/${c.slug}`;
    index.set(c.name, href);
    for (const alias of c.aliases ?? []) index.set(alias, href);
  }
  if (useCache) conceptIndexCache = index;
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
