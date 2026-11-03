import { describe, expect, it } from 'vitest';
import { findOrphanKeys, packVersionChanged } from '../reconcile';
import type { Card } from '../types';

const card = (id: string, slug = id.split('#')[0]): Pick<Card, 'id' | 'slug'> => ({ id, slug });

describe('findOrphanKeys', () => {
  it('同一 slug 里消失的 cardKey 判为孤儿', () => {
    const cards = [card('you-li-shu#qa-0'), card('you-li-shu#cloze-0')];
    const keys = ['you-li-shu#qa-0', 'you-li-shu#qa-1', 'you-li-shu#cloze-0'];
    expect(findOrphanKeys(keys, cards)).toEqual(['you-li-shu#qa-1']);
  });

  it('不属于本 pack 的 slug 一律不碰（各年级共用一个库，跨年级误删是最贵的 bug）', () => {
    const g7Cards = [card('you-li-shu#qa-0')];
    const keys = ['you-li-shu#qa-0', 'yi-ci-han-shu#qa-0', 'er-yuan-yi-ci#cloze-2'];
    expect(findOrphanKeys(keys, g7Cards)).toEqual([]);
  });

  it('cardKey 没有 # 时按整串当 slug 处理', () => {
    expect(findOrphanKeys(['other'], [card('you-li-shu#qa-0')])).toEqual([]);
    expect(findOrphanKeys(['you-li-shu'], [card('you-li-shu#qa-0')])).toEqual(['you-li-shu']);
  });

  it('空 pack 不删任何东西', () => {
    expect(findOrphanKeys(['a#qa-0', 'b#cloze-1'], [])).toEqual([]);
  });

  it('接受 Map.keys() 这类迭代器', () => {
    const m = new Map([['you-li-shu#qa-1', {}], ['you-li-shu#qa-0', {}]]);
    expect(findOrphanKeys(m.keys(), [card('you-li-shu#qa-0')])).toEqual(['you-li-shu#qa-1']);
  });
});

describe('packVersionChanged', () => {
  it('首次（null）与不一致都算变更，一致则不动库', () => {
    expect(packVersionChanged(null, '2026-11-03')).toBe(true);
    expect(packVersionChanged('2026-11-02', '2026-11-03')).toBe(true);
    expect(packVersionChanged('2026-11-03', '2026-11-03')).toBe(false);
  });
});
