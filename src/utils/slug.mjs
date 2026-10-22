/**
 * slug 规则：小写字母/数字 + 连字符，首尾必须是字母或数字。
 * 页面与校验脚本共用这一处定义，禁止双写。
 * @type {RegExp}
 */
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** @param {string} value */
export function isValidSlug(value) {
  return SLUG_PATTERN.test(value);
}
