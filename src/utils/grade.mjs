/**
 * 质量分级纯函数（页面与 scripts/validate-content.mjs 共用，禁止两边各写一份）。
 * Dev Spec v3 §4.4：
 *   C：核心三件不全（prerequisites≥1、negative≥1、pitfalls≥1）；published 的 C 级阻断
 *   A：核心齐全且 pitfalls≥3、faq≥3、evidence≥1，且渲染后 HTML 含 <table>
 *   B：其余
 */

/**
 * 第一层：仅依据 frontmatter 判定
 * @param {{
 *   prerequisites: unknown[],
 *   pitfalls: unknown[],
 *   faq: unknown[],
 *   examples: { negative: unknown[] },
 *   evidence?: unknown[],
 * }} d
 * @returns {'A' | 'B' | 'C'}
 */
export function gradeFromData(d) {
  const core =
    Array.isArray(d.prerequisites) &&
    d.prerequisites.length >= 1 &&
    Array.isArray(d.examples?.negative) &&
    d.examples.negative.length >= 1 &&
    Array.isArray(d.pitfalls) &&
    d.pitfalls.length >= 1;
  if (!core) return 'C';
  const strong =
    d.pitfalls.length >= 3 &&
    Array.isArray(d.faq) &&
    d.faq.length >= 3 &&
    Array.isArray(d.evidence) &&
    d.evidence.length >= 1;
  return strong ? 'A' : 'B';
}

/**
 * 第二层：用渲染产物校正——没有对比表（真 <table>）的页面不得评为 A。
 * @param {'A' | 'B' | 'C'} level
 * @param {string} html
 * @returns {'A' | 'B' | 'C'}
 */
export function downgradeIfNoTable(level, html) {
  if (/<table[\s>]/i.test(html)) return level;
  return level === 'A' ? 'B' : level;
}
