/**
 * fjq.org 动态演示目录契约校验公共逻辑（契约见 docs/fjq-data-requirements.md）。
 * sync-fjq.mjs（写缓存前校验）与 check-fjq-contract.mjs（独立校验）共用。
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

export const FJQ_SCHEMA = 'fjq-demos/1.0';
export const FJQ_METHODS = [
  '数形结合',
  '化归转化',
  '分类讨论',
  '方程思想',
  '函数思想',
  '模型思想',
  '归纳类比',
  '统计随机',
];

const ID_RE = /^fjq_demo_[0-9a-f]{12}$/;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const CONCEPT_ID_RE = /^concept_[0-9a-f]{12}$/;
const DEMO_TYPES = new Set(['knowledge', 'model', 'example']);
const ROLES = new Set(['primary', 'related']);
const TERMS = new Set(['上', '下']);
const URL_BASE = 'https://fjq.org/d/';

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time)) return false;
  return new Date(time).toISOString().slice(0, 10) === value;
}

/** 读取本地概念表与教材总账，构造校验用的 id / 章节集合 */
export function loadLocalIndexes(root = process.cwd()) {
  const concepts = yaml.load(
    fs.readFileSync(path.join(root, 'src/data/concepts.yaml'), 'utf8'),
  );
  const volumes = yaml.load(
    fs.readFileSync(path.join(root, 'src/data/textbook-map.yaml'), 'utf8'),
  );

  const conceptIds = new Map();
  for (const concept of concepts ?? []) {
    if (concept?.id) conceptIds.set(concept.id, concept.name);
  }

  const chapterSlugs = new Set();
  for (const volume of volumes ?? []) {
    for (const chapter of volume.chapters ?? []) {
      if (chapter?.slug) chapterSlugs.add(chapter.slug);
    }
  }

  return { conceptIds, chapterSlugs };
}

/**
 * 按契约校验目录 JSON。
 * @param {any} data
 * @param {{ conceptIds?: Map<string,string>, chapterSlugs?: Set<string> }} indexes
 */
export function validateFjqData(data, { conceptIds = new Map(), chapterSlugs = new Set() } = {}) {
  const errors = [];
  const warnings = [];
  const stats = {
    total: 0,
    published: 0,
    filtered: 0,
    conceptRefs: 0,
    conceptMatched: 0,
    primaryRefs: 0,
    primaryMatched: 0,
    chapterSet: new Set(),
    chapters: 0,
    chapterMatched: 0,
    conceptHitRate: 1,
    chapterHitRate: 1,
    unmatchedConcepts: [],
    unmatchedChapters: [],
    posters: 0,
    methodsCovered: new Set(),
    grades: new Set(),
    types: new Map(),
  };

  if (!isObject(data)) {
    errors.push('顶层必须是 JSON 对象');
    return { errors, warnings, stats };
  }

  if (typeof data.schema !== 'string' || !/^fjq-demos\/1\.\d+$/.test(data.schema)) {
    errors.push(`schema 非法：${JSON.stringify(data.schema)}（应为 ${FJQ_SCHEMA}）`);
  } else if (data.schema !== FJQ_SCHEMA) {
    warnings.push(`schema 为 ${data.schema}，当前校验器针对 ${FJQ_SCHEMA}`);
  }

  if (typeof data.generatedAt !== 'string' || Number.isNaN(Date.parse(data.generatedAt))) {
    errors.push('generatedAt 缺失或不是合法 ISO 8601 时间');
  }

  if (!isObject(data.site)) {
    errors.push('site 缺失或不是对象');
  } else {
    for (const key of ['name', 'url', 'license', 'attribution']) {
      if (typeof data.site[key] !== 'string' || !data.site[key].trim()) {
        errors.push(`site.${key} 缺失`);
      }
    }
    if (data.site.license && data.site.license !== 'CC BY 4.0') {
      warnings.push(`site.license 为「${data.site.license}」，契约要求 CC BY 4.0`);
    }
  }

  let methodVocabulary = FJQ_METHODS;
  if (!Array.isArray(data.methodVocabulary)) {
    errors.push('methodVocabulary 缺失或不是数组');
  } else {
    methodVocabulary = data.methodVocabulary;
    for (const method of FJQ_METHODS) {
      if (!methodVocabulary.includes(method)) {
        errors.push(`methodVocabulary 缺少「${method}」`);
      }
    }
    for (const method of methodVocabulary) {
      if (!FJQ_METHODS.includes(method)) {
        warnings.push(`methodVocabulary 含 8 类词表外方法「${method}」`);
      }
    }
  }
  const vocab = new Set(methodVocabulary);

  if (!Array.isArray(data.demos)) {
    errors.push('demos 缺失或不是数组');
    return { errors, warnings, stats };
  }

  stats.total = data.demos.length;
  const seenIds = new Map();
  const seenSlugs = new Map();
  const missingConcepts = new Map();
  const missingChapters = new Map();

  const recordMissingConcept = (key, id, name) => {
    if (!missingConcepts.has(key)) {
      missingConcepts.set(key, { id, name, count: 0 });
      warnings.push(
        id
          ? `概念 id 未命中 concepts.yaml：${id}（${name || '无名'}）`
          : `概念缺少有效 id：${name || '无名'}`,
      );
    }
    missingConcepts.get(key).count += 1;
  };
  const recordMissingChapter = (slug) => {
    if (!missingChapters.has(slug)) {
      missingChapters.set(slug, { slug, count: 0 });
      warnings.push(`章节 slug 未命中 textbook-map.yaml：${slug}`);
    }
    missingChapters.get(slug).count += 1;
  };

  for (let i = 0; i < data.demos.length; i += 1) {
    const demo = data.demos[i];
    if (!isObject(demo)) {
      errors.push(`demos[${i}] 不是对象`);
      continue;
    }
    if (demo.status !== 'published') {
      stats.filtered += 1;
      continue;
    }
    stats.published += 1;
    const label = `demos[${i}]（${demo.id || demo.slug || demo.title || '无 id'}）`;

    if (typeof demo.id !== 'string' || !ID_RE.test(demo.id)) {
      errors.push(`${label}：id 非法（须为 fjq_demo_ + 12 位小写十六进制）`);
    } else if (seenIds.has(demo.id)) {
      errors.push(`${label}：id 重复（与 demos[${seenIds.get(demo.id)}] 相同）`);
    } else {
      seenIds.set(demo.id, i);
    }

    if (typeof demo.slug !== 'string' || !SLUG_RE.test(demo.slug)) {
      errors.push(`${label}：slug 非法（须为小写拼音+连字符）`);
    } else if (seenSlugs.has(demo.slug)) {
      errors.push(`${label}：slug 重复（与 demos[${seenSlugs.get(demo.slug)}] 相同）`);
    } else {
      seenSlugs.set(demo.slug, i);
    }

    if (typeof demo.title !== 'string' || !demo.title.trim()) {
      errors.push(`${label}：title 缺失`);
    } else if (demo.title.length < 4 || demo.title.length > 60) {
      warnings.push(`${label}：title 长度 ${demo.title.length} 超出 4–60`);
    }

    if (typeof demo.summary !== 'string' || !demo.summary.trim()) {
      errors.push(`${label}：summary 缺失`);
    } else if (demo.summary.length < 20 || demo.summary.length > 120) {
      warnings.push(`${label}：summary 长度 ${demo.summary.length} 超出 20–120`);
    }

    if (!DEMO_TYPES.has(demo.type)) {
      errors.push(`${label}：type 非法（${JSON.stringify(demo.type)}）`);
    } else {
      stats.types.set(demo.type, (stats.types.get(demo.type) ?? 0) + 1);
    }

    if (!Number.isInteger(demo.grade) || demo.grade < 1 || demo.grade > 12) {
      errors.push(`${label}：grade 须为 1–12 整数`);
    } else {
      stats.grades.add(demo.grade);
    }

    if (!TERMS.has(demo.term)) {
      errors.push(`${label}：term 须为「上」或「下」`);
    }

    if (!Array.isArray(demo.concepts) || demo.concepts.length === 0) {
      errors.push(`${label}：concepts 须为非空数组`);
    } else {
      let primaryCount = 0;
      for (let j = 0; j < demo.concepts.length; j += 1) {
        const item = demo.concepts[j];
        if (!isObject(item)) {
          errors.push(`${label}：concepts[${j}] 不是对象`);
          continue;
        }
        const role = item.role;
        if (typeof item.name !== 'string' || !item.name.trim()) {
          errors.push(`${label}：concepts[${j}].name 缺失`);
        }
        if (!ROLES.has(role)) {
          errors.push(`${label}：concepts[${j}].role 非法（${JSON.stringify(role)}）`);
        }
        stats.conceptRefs += 1;
        if (role === 'primary') {
          primaryCount += 1;
          stats.primaryRefs += 1;
        }

        if (item.id == null) {
          recordMissingConcept(`null:${item.name ?? ''}`, null, item.name);
        } else if (typeof item.id !== 'string' || !CONCEPT_ID_RE.test(item.id)) {
          errors.push(`${label}：concepts[${j}].id 格式非法（${JSON.stringify(item.id)}）`);
        } else if (conceptIds.size > 0 && !conceptIds.has(item.id)) {
          recordMissingConcept(item.id, item.id, item.name);
        } else {
          stats.conceptMatched += 1;
          if (role === 'primary') stats.primaryMatched += 1;
        }
      }
      if (primaryCount === 0) {
        errors.push(`${label}：concepts 至少需要 1 条 role=primary`);
      }
    }

    if (demo.chapter != null) {
      if (!isObject(demo.chapter) || typeof demo.chapter.slug !== 'string' || !demo.chapter.slug) {
        errors.push(`${label}：chapter.slug 缺失或非法`);
      } else {
        const slug = demo.chapter.slug;
        stats.chapterSet.add(slug);
        if (chapterSlugs.size > 0 && !chapterSlugs.has(slug)) {
          recordMissingChapter(slug);
        }
      }
    }

    if (!Array.isArray(demo.methods)) {
      errors.push(`${label}：methods 须为数组`);
    } else {
      for (const method of demo.methods) {
        if (typeof method !== 'string' || !FJQ_METHODS.includes(method) || !vocab.has(method)) {
          errors.push(`${label}：methods 含词表外取值「${method}」`);
        } else {
          stats.methodsCovered.add(method);
        }
      }
    }

    if (typeof demo.slug === 'string') {
      const expectedUrl = `${URL_BASE}${demo.slug}/`;
      const expectedEmbed = `${URL_BASE}${demo.slug}/embed/`;
      if (demo.url !== expectedUrl) {
        errors.push(`${label}：url 应为 ${expectedUrl}`);
      }
      if (demo.embedUrl !== expectedEmbed) {
        errors.push(`${label}：embedUrl 应为 ${expectedEmbed}`);
      }
    } else {
      for (const field of ['url', 'embedUrl']) {
        if (typeof demo[field] !== 'string' || !/^https:\/\//.test(demo[field])) {
          errors.push(`${label}：${field} 须为 HTTPS 地址`);
        }
      }
    }

    if (demo.poster != null) {
      if (typeof demo.poster !== 'string' || !/^https:\/\//.test(demo.poster)) {
        errors.push(`${label}：poster 须为 HTTPS 地址`);
      } else {
        stats.posters += 1;
        if (!/\.jpe?g(\?|$)/i.test(demo.poster)) {
          warnings.push(`${label}：poster 不是 JPEG（${demo.poster}）`);
        }
      }
    }

    if (demo.embedHeight != null && (!Number.isInteger(demo.embedHeight) || demo.embedHeight < 100)) {
      errors.push(`${label}：embedHeight 须为不小于 100 的整数`);
    }

    if (!isValidDate(demo.updatedAt)) {
      errors.push(`${label}：updatedAt 缺失或非法（须为 YYYY-MM-DD）`);
    }
    if (demo.reviewedAt != null && !isValidDate(demo.reviewedAt)) {
      errors.push(`${label}：reviewedAt 非法（须为 YYYY-MM-DD）`);
    }
    if (demo.tags != null && (!Array.isArray(demo.tags) || demo.tags.some((t) => typeof t !== 'string'))) {
      errors.push(`${label}：tags 须为字符串数组`);
    }
  }

  stats.chapters = stats.chapterSet.size;
  stats.chapterMatched = [...stats.chapterSet].filter(
    (slug) => chapterSlugs.size === 0 || chapterSlugs.has(slug),
  ).length;
  stats.conceptHitRate = stats.conceptRefs ? stats.conceptMatched / stats.conceptRefs : 1;
  stats.chapterHitRate = stats.chapters ? stats.chapterMatched / stats.chapters : 1;
  stats.unmatchedConcepts = [...missingConcepts.values()];
  stats.unmatchedChapters = [...missingChapters.values()];

  if (stats.published > 0 && stats.conceptHitRate < 0.95) {
    warnings.push(`概念命中率 ${(stats.conceptHitRate * 100).toFixed(1)}% 低于 95% 阈值`);
  }
  if (stats.chapters > 0 && stats.chapterHitRate < 0.9) {
    warnings.push(`章节命中率 ${(stats.chapterHitRate * 100).toFixed(1)}% 低于 90% 阈值`);
  }

  return { errors, warnings, stats };
}
