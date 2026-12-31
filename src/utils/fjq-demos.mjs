/**
 * fjq.org 动态演示目录的构建期读取与匹配（契约见 docs/fjq-data-requirements.md）。
 * 数据来自 scripts/sync-fjq.mjs 同步的本地缓存 src/data/fjq-demos.json，构建不联网。
 */
import fs from 'node:fs';
import path from 'node:path';
import { buildConceptIdIndex } from './resolve-links.mjs';

export const FJQ_TYPE_LABELS = {
  knowledge: '知识点',
  model: '模型',
  example: '经典例题',
};

const TYPE_ORDER = {
  knowledge: 0,
  model: 1,
  example: 2,
};

let cache = null;

function loadDemos() {
  if (!cache) {
    const file = path.resolve(process.cwd(), 'src/data/fjq-demos.json');
    try {
      cache = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      cache = { demos: [] };
    }
  }
  return cache;
}

/**
 * 按概念名（映射为稳定 concept id）或章节 slug 匹配演示。
 * 排序：命中权重降序 → 知识点/模型/经典例题 → 年级就近 → updatedAt 降序。
 * @param {{ conceptNames?: string[], chapterSlug?: string | null, limit?: number, grade?: number | null }} [options]
 * @returns {{ demos: any[], total: number }}
 */
export function getFjqDemos({ conceptNames = [], chapterSlug = null, limit = 3, grade = null } = {}) {
  const data = loadDemos();
  const demos = Array.isArray(data?.demos) ? data.demos : [];
  const conceptIds = new Set();

  if (conceptNames.length > 0) {
    const idIndex = buildConceptIdIndex();
    for (const name of conceptNames) {
      const id = idIndex.get(name);
      if (id) conceptIds.add(id);
    }
  }

  const scored = [];
  for (const demo of demos) {
    if (demo?.status !== 'published') continue;
    let score = 0;
    if (chapterSlug && demo.chapter?.slug === chapterSlug) score += 2;
    if (conceptIds.size > 0) {
      for (const item of demo.concepts ?? []) {
        if (item?.id && conceptIds.has(item.id)) {
          score += item.role === 'primary' ? 3 : 1;
        }
      }
    }
    if (score > 0) scored.push({ demo, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const typeDiff = (TYPE_ORDER[a.demo.type] ?? 9) - (TYPE_ORDER[b.demo.type] ?? 9);
    if (typeDiff !== 0) return typeDiff;
    if (grade != null) {
      const gradeDiff =
        Math.abs((a.demo.grade ?? 99) - grade) - Math.abs((b.demo.grade ?? 99) - grade);
      if (gradeDiff !== 0) return gradeDiff;
    }
    return String(b.demo.updatedAt ?? '').localeCompare(String(a.demo.updatedAt ?? ''));
  });

  return {
    demos: scored.slice(0, Math.max(0, limit)).map((item) => item.demo),
    total: scored.length,
  };
}
