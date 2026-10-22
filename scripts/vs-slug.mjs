// scripts/vs-slug.mjs
// 概念辨析页标题 → 拼音 slug（站点规范：小写拼音+连字符，见 content.config.ts SLUG）
// 例：「自然数 vs 整数」→ ziran-shu-vs-zheng-shu
import { pinyin } from 'pinyin-pro';

const PRE_SUBS = [
  [/π/g, 'pi '],        // 圆周率符号 → pi
  [/×/g, ' cheng '],    // 乘号
  [/÷/g, ' chu '],      // 除号
  [/≠/g, ' bu-deng-yu '],
  [/≥/g, ' dayu-dengyu '],
  [/≤/g, ' xiaoyu-dengyu '],
  [/。/g, ' '],
];

/** 标题转拼音 slug：CJK 逐字拼音，非 CJK 保留原样，非法字符折叠为连字符 */
export function slugFromTitle(title) {
  let s = title.trim();
  for (const [re, to] of PRE_SUBS) s = s.replace(re, to);
  const tokens = pinyin(s, {
    toneType: 'none',
    type: 'array',
    nonZh: 'consecutive',
    v: true, // ü → v（如 圆周率 → yuan-zhou-lv）
  });
  const slug = tokens
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug;
}
