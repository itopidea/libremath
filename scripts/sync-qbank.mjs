/**
 * 从 club.libremath.cn 题库同步与知识点对应的题目（构建期，只读）。
 *
 * 用法：
 *   QBANK_APP_ID=xxx QBANK_APP_SECRET=yyy pnpm sync:qbank
 *
 * 安全约定：
 * - 密钥只存在于构建环境，不会进入前端产物；
 * - 接口不返回答案/解析，答案统一回 club 站点；
 * - 网络或鉴权失败时保留上一次的缓存文件并退出 0，避免阻断站点构建。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT = path.join(ROOT, 'src/data/qbank-practice.json');
const API_BASE = (process.env.QBANK_API_BASE || 'https://club.libremath.cn/api/v1').replace(/\/+$/, '');
const APP_ID = process.env.QBANK_APP_ID || '';
const APP_SECRET = process.env.QBANK_APP_SECRET || '';
const PER_CONCEPT = Math.max(1, Math.min(10, Number(process.env.QBANK_PER_CONCEPT || 5)));
const PAGE_SIZE = 200;

function cleanStem(stem) {
  return String(stem ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n')
    .replace(/<\/?p[^>]*>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function rank(item) {
  return [
    -(Number(item.is_featured) || 0),
    -(Number(item.quality_score) || 0),
    Number(item.difficulty) || 0,
    Number(item.id) || 0,
  ];
}

function compareRank(a, b) {
  const ra = rank(a);
  const rb = rank(b);
  for (let i = 0; i < ra.length; i++) {
    if (ra[i] !== rb[i]) return ra[i] - rb[i];
  }
  return 0;
}

async function fetchPage(cursor) {
  const url = new URL(`${API_BASE}/qbank/questions`);
  url.searchParams.set('limit', String(PAGE_SIZE));
  if (cursor) url.searchParams.set('cursor', cursor);

  const res = await fetch(url, {
    headers: {
      'X-App-Id': APP_ID,
      'X-App-Secret': APP_SECRET,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`qbank API HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const body = await res.json();
  if (body.code !== 0 || !body.data) {
    throw new Error(`qbank API error: ${body.msg || 'unknown'}`);
  }
  return body.data;
}

async function main() {
  if (!APP_ID || !APP_SECRET) {
    console.warn('[sync-qbank] 未设置 QBANK_APP_ID / QBANK_APP_SECRET，跳过同步并沿用现有缓存。');
    return;
  }

  const bySlug = new Map();
  let cursor = '';
  let pages = 0;
  let fetched = 0;

  while (true) {
    const data = await fetchPage(cursor);
    const items = Array.isArray(data.items) ? data.items : [];
    fetched += items.length;
    pages += 1;

    for (const item of items) {
      const slugs = Array.isArray(item.concept_slugs) ? item.concept_slugs : [];
      if (slugs.length === 0) continue;

      const stem = cleanStem(item.stem);
      if (!stem) continue;

      const normalized = {
        id: item.id,
        type: item.type,
        grade: item.grade,
        difficulty: item.difficulty,
        knowledge: Array.isArray(item.knowledge) ? item.knowledge : [],
        stem,
        options: Array.isArray(item.options) ? item.options.map((o) => cleanStem(o)) : [],
        source_url: item.source_url,
        detail_url: item.detail_url || `https://club.libremath.cn/q-${item.id}.htm`,
        is_featured: item.is_featured,
        quality_score: item.quality_score,
        content_hash: item.content_hash,
      };

      for (const slug of slugs) {
        if (!bySlug.has(slug)) bySlug.set(slug, new Map());
        const bucket = bySlug.get(slug);
        if (!bucket.has(normalized.content_hash)) bucket.set(normalized.content_hash, normalized);
      }
    }

    if (!data.has_more || !data.next_cursor) break;
    cursor = data.next_cursor;
  }

  const concepts = {};
  let questionCount = 0;
  for (const [slug, bucket] of [...bySlug.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const items = [...bucket.values()].sort(compareRank).slice(0, PER_CONCEPT).map((item) => {
      const { is_featured, quality_score, content_hash, ...rest } = item;
      return rest;
    });
    if (items.length === 0) continue;
    concepts[slug] = { total: bucket.size, items };
    questionCount += items.length;
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    source: API_BASE.replace(/\/api\/v1$/, ''),
    schemaVersion: '1.0',
    conceptCount: Object.keys(concepts).length,
    questionCount,
    perConcept: PER_CONCEPT,
    concepts,
  };

  const tmp = `${OUTPUT}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  await fs.rename(tmp, OUTPUT);

  console.log(
    `[sync-qbank] ${pages} 页 / ${fetched} 题 → ${payload.conceptCount} 个知识点 / ${payload.questionCount} 张题卡`,
  );
}

main().catch((err) => {
  console.warn(`[sync-qbank] 同步失败，沿用现有缓存：${err.message}`);
});
