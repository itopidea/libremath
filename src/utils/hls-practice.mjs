import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

/**
 * 构建期读取 HLS 配套自测快照（scripts/fetch-hls-practice.mjs 生成）。
 * 快照不存在或章节未接入时返回 null，页面不渲染题块。
 */
let cache = null;

export function getChapterPractice(slug) {
  if (!cache) {
    const file = path.resolve(process.cwd(), 'src/data/hls-practice.json');
    try {
      cache = existsSync(file)
        ? JSON.parse(readFileSync(file, 'utf8'))
        : { chapters: {} };
    } catch {
      cache = { chapters: {} };
    }
  }
  return cache.chapters?.[slug] ?? null;
}
