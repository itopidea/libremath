import { describe, it, expect } from 'vitest';
import { buildCustomQueue, buildQueue, removeFromQueue, addToSessionQueue } from '../queue';
import type { Card, Schedule } from '../types';

function makeCard(id: string, sortKey: number[]): Card {
  return {
    id,
    cardKey: id,
    slug: 'test',
    type: 'qa',
    grade: 7,
    sourceUrl: '/test',
    sourceTitle: '测试',
    frontHtml: '正面',
    backHtml: '背面',
    sortKey,
    chapterLabel: '测试章节',
    chapterHref: '/test',
    term: '上',
  };
}

describe('queue', () => {
  describe('buildQueue', () => {
    it('新卡按 sortKey 排序后补齐', () => {
      const cards = [
        makeCard('c3', [0, 3, 0]),
        makeCard('c1', [0, 1, 0]),
        makeCard('c2', [0, 2, 0]),
      ];
      const schedules = new Map<string, Schedule>();
      const now = Date.now();

      const queue = buildQueue(cards, schedules, 3, now);

      expect(queue).toHaveLength(3);
      expect(queue[0].card.id).toBe('c1');
      expect(queue[1].card.id).toBe('c2');
      expect(queue[2].card.id).toBe('c3');
      expect(queue.every(q => q.isNew)).toBe(true);
    });

    it('到期卡优先于新卡', () => {
      const cards = [
        makeCard('new1', [0, 1, 0]),
        makeCard('due1', [0, 2, 0]),
      ];
      const now = Date.now();
      const schedules = new Map<string, Schedule>([
        ['due1', {
          cardKey: 'due1',
          box: 2,
          dueAt: now - 1000,
          lapses: 0,
          lastReview: now - 2 * 24 * 60 * 60 * 1000,
        }],
      ]);

      const queue = buildQueue(cards, schedules, 2, now);

      expect(queue).toHaveLength(2);
      expect(queue[0].card.id).toBe('due1');
      expect(queue[0].isNew).toBe(false);
      expect(queue[1].card.id).toBe('new1');
      expect(queue[1].isNew).toBe(true);
    });

    it('会话内盒 1 队列最优先', () => {
      const cards = [
        makeCard('new1', [0, 1, 0]),
        makeCard('session1', [0, 2, 0]),
      ];
      const schedules = new Map<string, Schedule>();
      const now = Date.now();

      const queue = buildQueue(cards, schedules, 2, now, ['session1']);

      expect(queue).toHaveLength(2);
      expect(queue[0].card.id).toBe('session1');
      expect(queue[0].isNew).toBe(false);
    });

    it('不超过 dailyTarget', () => {
      const cards = Array.from({ length: 10 }, (_, i) => makeCard(`c${i}`, [0, i, 0]));
      const schedules = new Map<string, Schedule>();
      const now = Date.now();

      const queue = buildQueue(cards, schedules, 5, now);

      expect(queue).toHaveLength(5);
    });
  });

  describe('buildCustomQueue', () => {
    const now = 1_730_000_000_000;

    it('新录的错题没有调度记录，当天必出现在队列里', () => {
      const queue = buildCustomQueue([makeCard('custom-1', [7, -2, 0])], new Map(), now);
      expect(queue.map(q => q.card.id)).toEqual(['custom-1']);
      expect(queue[0].isNew).toBe(true);
    });

    it('已评过且到期的自录卡照常参与', () => {
      const schedules = new Map<string, Schedule>([
        ['custom-1', { cardKey: 'custom-1', box: 2, dueAt: now - 1, lapses: 1, lastReview: now - 86_400_000 }],
      ]);
      const queue = buildCustomQueue([makeCard('custom-1', [7, -2, 0])], schedules, now);
      expect(queue).toHaveLength(1);
      expect(queue[0].isNew).toBe(false);
    });

    it('评过但未到期的不打扰', () => {
      const schedules = new Map<string, Schedule>([
        ['custom-1', { cardKey: 'custom-1', box: 3, dueAt: now + 86_400_000, lapses: 0, lastReview: now }],
      ]);
      expect(buildCustomQueue([makeCard('custom-1', [7, -2, 0])], schedules, now)).toEqual([]);
    });

    it('不受 dailyTarget 限制——额度被教材卡占满时错题仍要出现', () => {
      const custom = Array.from({ length: 30 }, (_, i) => makeCard(`custom-${i}`, [7, -2, i]));
      expect(buildCustomQueue(custom, new Map(), now)).toHaveLength(30);
    });
  });

  describe('removeFromQueue', () => {
    it('移除指定卡片', () => {
      const queue = [
        { card: makeCard('c1', [0, 1, 0]), isNew: true },
        { card: makeCard('c2', [0, 2, 0]), isNew: true },
      ];

      const result = removeFromQueue(queue, 'c1');

      expect(result).toHaveLength(1);
      expect(result[0].card.id).toBe('c2');
    });
  });

  describe('addToSessionQueue', () => {
    it('加入新卡片', () => {
      const result = addToSessionQueue(['c1'], 'c2');
      expect(result).toEqual(['c1', 'c2']);
    });

    it('不重复加入', () => {
      const result = addToSessionQueue(['c1', 'c2'], 'c1');
      expect(result).toEqual(['c1', 'c2']);
    });
  });
});
