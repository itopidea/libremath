import type { Card } from './types';

/**
 * 找出「本年级 pack 里已经不存在、但浏览器还留着进度」的 cardKey。
 *
 * 关键约束：schedules 表是**各年级共用一库**（同一个 IndexedDB），
 * 所以绝不能用「全库 key − 本年级合法 key」来判孤儿——那样从 /fuxi/7
 * 进去会把七年级之外的进度全删掉。
 *
 * 判定方式改为按 slug 收口：cardKey 形如 `slug#type-n`，
 * 只有 slug 属于当前 pack（即这个 pack 里有该条目的其它卡片）时，
 * 才有资格判断它是否成了孤儿。条目整个从 pack 消失时其进度会残留，
 * 那是有意的取舍：宁可留几条再也用不上的记录，也不跨年级误删。
 */
export function findOrphanKeys(
  scheduleKeys: Iterable<string>,
  cards: Pick<Card, 'id' | 'slug'>[],
): string[] {
  const valid = new Set<string>();
  const packSlugs = new Set<string>();
  for (const c of cards) {
    valid.add(c.id);
    packSlugs.add(c.slug);
  }

  const orphans: string[] = [];
  for (const key of scheduleKeys) {
    const hash = key.indexOf('#');
    const slug = hash === -1 ? key : key.slice(0, hash);
    if (!packSlugs.has(slug)) continue; // 不属于本 pack，绝不碰
    if (!valid.has(key)) orphans.push(key);
  }
  return orphans;
}

/**
 * 本次 packVersion 是否需要更新（仅作记录与导出标注，不驱动删除）。
 * 孤儿清理由 findOrphanKeys 每次加载都做，版本变更不再是删数据的扳机。
 */
export function packVersionChanged(stored: string | null, current: string): boolean {
  return stored !== current;
}
