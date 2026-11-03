/**
 * 间隔复习（/fuxi）卡包覆盖范围——与构建期生成器同源的两个常量。
 *
 * scripts/build-review-packs.mjs 里的 BUILD_GRADES 与 CONTENT_TYPES 是本文件的唯一事实来源，
 * 两边漂移会造成「概念页挂着入口、点进去 404 或空队列」，
 * 因此 __tests__/review-deck.test.ts 会在测试里直接读生成器源码做比对。
 * 生成器是构建期 node 脚本（读 dist/libremath.json），页面是 astro 编译期（读内容集合），
 * 两者的运行时机不同，无法共享 import，只能靠这条测试钉住。
 */

/** 已生成卡包的年级（须与生成器 BUILD_GRADES 一致，由 review-deck.test.ts 钉住） */
export const REVIEW_PACK_GRADES = [7, 8, 9];

/** 会产出卡片的知识条目类型（与生成器的 CONTENT_TYPES 一致） */
export const REVIEW_CARD_SOURCE_TYPES = [
  'def',
  'theorem',
  'formula',
  'model',
  'idea',
  'application',
  'problem',
] as const;

/** 复习器路由参数（[grade].astro 的 getStaticPaths 用它，只建有数据的年级） */
export const REVIEW_PACK_PATHS = REVIEW_PACK_GRADES.map(String);

/**
 * 年级选择页的文案表。放在这里而不是写死在组件里，是为了让
 * review-deck.test.ts 能钉住「每个有卡包的年级都必须有文案」——
 * 否则新增卡包年级后，/fuxi 会漏掉它或渲染出 undefined。
 */
export const REVIEW_GRADE_COPY: Record<number, { label: string; note: string }> = {
  7: { label: '七年级', note: '有理数、整式、一元一次方程、几何图形初步' },
  8: { label: '八年级', note: '二元一次方程组、一次函数、三角形、全等三角形' },
  9: { label: '九年级', note: '一元二次方程、二次函数、圆、相似与锐角三角函数' },
};

/** 该页该不该挂复习入口：年级有卡包、且条目类型是卡源 */
export function hasReviewDeck(type: string, grade?: number | null): boolean {
  if (typeof grade !== 'number') return false;
  if (!REVIEW_PACK_GRADES.includes(grade)) return false;
  return (REVIEW_CARD_SOURCE_TYPES as readonly string[]).includes(type);
}

/** 概念页 → 复习器的深链：队列会把该条目的卡排到最前（计划文档 §5） */
export function reviewDeckHref(grade: number, slug: string): string {
  return `/fuxi/${grade}/#from-${slug}`;
}
