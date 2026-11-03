import type { Card, CustomCardRecord } from './types';

/**
 * 自录卡（错题本）——纯逻辑，浏览器与测试共用。
 *
 * 安全底线：customCards 是用户输入，而复习器的卡片容器走的是 innerHTML
 * （pack 卡的 frontHtml/backHtml 是构建期预渲染的 HTML，本来就可信）。
 * 所以自录卡必须先经过 escapeReviewText 才能进入同一个渲染路径，
 * 严禁把用户文本直接拼进 HTML 字符串。
 */

/** 题面与答案的字数上限：超过就拒绝写入，避免一条超长文本把队列卡死 */
export const CUSTOM_TEXT_LIMIT = 500;

const ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * 转义 HTML 特殊字符并把换行转成 <br>。
 * 必须先转义再换行——反过来的话 <br> 自己也会被转义掉。
 */
export function escapeReviewText(text: string): string {
  return String(text)
    .replace(/[&<>"']/g, (ch) => ESCAPE_MAP[ch] as string)
    .replace(/\r\n|\r|\n/g, '<br>');
}

/**
 * 由表单输入生成一条自录卡记录。
 * 校验失败一律抛中文错误，UI 直接把 message 显示给用户。
 */
export function createCustomCard(input: {
  front: string;
  back: string;
  grade: number;
  now: number;
}): CustomCardRecord {
  const front = String(input.front ?? '').trim();
  const back = String(input.back ?? '').trim();
  if (!front) throw new Error('题面不能为空');
  if (!back) throw new Error('答案不能为空');
  if (front.length > CUSTOM_TEXT_LIMIT) {
    throw new Error(`题面最长 ${CUSTOM_TEXT_LIMIT} 字，当前 ${front.length} 字`);
  }
  if (back.length > CUSTOM_TEXT_LIMIT) {
    throw new Error(`答案最长 ${CUSTOM_TEXT_LIMIT} 字，当前 ${back.length} 字`);
  }
  if (!Number.isInteger(input.grade)) throw new Error('自录卡必须挂在具体年级下');
  return {
    // 时间戳 + 随机尾巴：同一毫秒内连点两次也要拿到不同 id，
    // 否则第二条会静默覆盖第一条（keyPath 是 id）
    id: `custom-${input.now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    grade: input.grade,
    front,
    back,
    createdAt: input.now,
  };
}

/**
 * 自录卡记录 → 复习器用的卡片对象。
 * sortKey 的章序用 CUSTOM_CHAPTER_ORDER（负数），让它在「新卡补齐」段
 * 排在整本教材之前——学生自己标记的错题理应优先。
 */
export const CUSTOM_CHAPTER_ORDER = -2;

export function customToCard(record: CustomCardRecord, index: number): Card {
  return {
    id: record.id,
    cardKey: record.id,
    // slug 用 id 自身：pack 的 slug 集合里没有它，
    // 对账时会被 findOrphanKeys 直接跳过，绝不会被当成孤儿删掉。
    slug: record.id,
    type: 'custom',
    grade: record.grade,
    sourceUrl: '',
    sourceTitle: '我的自录卡',
    frontHtml: escapeReviewText(record.front),
    backHtml: escapeReviewText(record.back),
    sortKey: [record.grade, CUSTOM_CHAPTER_ORDER, index],
    chapterLabel: '自录卡',
    chapterHref: '',
    term: '上',
  };
}
