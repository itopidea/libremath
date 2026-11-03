import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  REVIEW_CARD_SOURCE_TYPES,
  REVIEW_GRADE_COPY,
  REVIEW_PACK_PATHS,
  REVIEW_PACK_GRADES,
  hasReviewDeck,
  reviewDeckHref,
} from '../../../utils/review-deck';

/**
 * 概念页的「复习这一节」入口和 /fuxi/[grade] 页面能不能存在，取决于构建期生成器
 * 到底为哪些年级、哪些条目类型产出了卡片。这两个常量在两边各写了一份：
 *   scripts/build-review-packs.mjs → BUILD_GRADES / CONTENT_TYPES（运行期 node，读 dist/libremath.json）
 *   src/utils/review-deck.ts       → REVIEW_PACK_GRADES / REVIEW_CARD_SOURCE_TYPES（Astro 编译期，读内容集合）
 * 时机不同、无法共享 import，一旦漂移就会出现「概念页挂着入口，点进去 404 或空队列」，
 * 而静态检查与构建都不会报错。本测试直接读生成器源码做比对，把漂移变成红灯。
 */
const generatorFile = path.resolve(
  fileURLToPath(new URL('.', import.meta.url)),
  '../../../../scripts/build-review-packs.mjs',
);

/** 从生成器源码里抓 `const NAME = [ ... ]` 的字面量数组 */
function readGeneratorArray(source: string, name: string): (string | number)[] {
  const re = new RegExp(`^const ${name} = \\[([^\\]]*)\\];`, 'm');
  const m = source.match(re);
  if (!m) throw new Error(`生成器里找不到 const ${name} = [...]，请同步 src/utils/review-deck.ts 与本测试`);
  return m[1]
    .split(',')
    .map(s => s.replace(/\/\/.*$/, '').trim())
    .filter(Boolean)
    .map(s => (s.startsWith("'") || s.startsWith('"') ? s.slice(1, -1) : Number(s)));
}

const generatorSource = readFileSync(generatorFile, 'utf8');

describe('复习卡包覆盖范围与生成器同源', () => {
  it('BUILD_GRADES 与 REVIEW_PACK_GRADES 同集合', () => {
    const buildGrades = readGeneratorArray(generatorSource, 'BUILD_GRADES');
    expect(buildGrades.every(g => Number.isInteger(g))).toBe(true);
    expect([...REVIEW_PACK_GRADES].sort()).toEqual([...buildGrades].map(Number).sort((a, b) => a - b));
  });

  it('CONTENT_TYPES 与 REVIEW_CARD_SOURCE_TYPES 同集合', () => {
    const contentTypes = readGeneratorArray(generatorSource, 'CONTENT_TYPES');
    expect(contentTypes.every(t => typeof t === 'string')).toBe(true);
    expect([...REVIEW_CARD_SOURCE_TYPES].sort()).toEqual([...contentTypes].map(String).sort());
  });

  it('路由参数就是年级字符串，且不含无卡包的年级', () => {
    expect(REVIEW_PACK_PATHS).toEqual(REVIEW_PACK_GRADES.map(String));
    expect(REVIEW_PACK_PATHS).toContain('7');
    expect(REVIEW_PACK_PATHS).toContain('9');
    // 生成器还没覆盖的年级绝不能出页面，否则概念页入口会指向 404
    expect(REVIEW_PACK_PATHS).not.toContain('10');
    expect(REVIEW_PACK_PATHS).not.toContain('6');
  });

  it('年级选择页对每个卡包年级都有文案，不靠手写两行链接', () => {
    for (const grade of REVIEW_PACK_GRADES) {
      const copy = REVIEW_GRADE_COPY[grade];
      expect(copy, `年级 ${grade} 缺文案`).toBeTruthy();
      expect(copy.label, `年级 ${grade} 缺标题`).toBeTruthy();
      expect(copy.note.length, `年级 ${grade} 缺描述`).toBeGreaterThan(0);
    }
  });
});

describe('概念页入口的显示条件', () => {
  it('有卡包年级的内容型条目才显示入口', () => {
    for (const type of REVIEW_CARD_SOURCE_TYPES) {
      expect(hasReviewDeck(type, 7), type).toBe(true);
      expect(hasReviewDeck(type, 8), type).toBe(true);
      expect(hasReviewDeck(type, 9), type).toBe(true);
    }
  });

  it('非卡源类型与无卡包年级都不显示', () => {
    expect(hasReviewDeck('timeline', 7)).toBe(false);
    expect(hasReviewDeck('person', 8)).toBe(false);
    expect(hasReviewDeck('story', 9)).toBe(false);
    // 十年级（高中）与六年级都不在卡包范围内，绝不能出入口
    expect(hasReviewDeck('def', 10)).toBe(false);
    expect(hasReviewDeck('def', 6)).toBe(false);
    expect(hasReviewDeck('def', undefined)).toBe(false);
    expect(hasReviewDeck('def', null)).toBe(false);
  });

  it('深链形状是 /fuxi/{grade}/#from-{slug}', () => {
    expect(reviewDeckHref(7, 'you-li-shu')).toBe('/fuxi/7/#from-you-li-shu');
    // 哈希只在客户端生效，静态服务器上多余的路径段会 404
    expect(reviewDeckHref(8, 'zheng-shu')).toMatch(/^\/fuxi\/8\/#from-/);
  });
});
