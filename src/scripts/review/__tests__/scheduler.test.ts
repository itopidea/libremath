import { describe, it, expect } from 'vitest';
import { nextBox, updateSchedule, isDue } from '../scheduler';
import type { Schedule } from '../types';

describe('scheduler', () => {
  describe('nextBox', () => {
    it('forgot 回盒 1', () => {
      expect(nextBox(1, 'forgot')).toBe(1);
      expect(nextBox(3, 'forgot')).toBe(1);
      expect(nextBox(5, 'forgot')).toBe(1);
    });

    it('remembered 进一盒', () => {
      expect(nextBox(1, 'remembered')).toBe(2);
      expect(nextBox(2, 'remembered')).toBe(3);
      expect(nextBox(4, 'remembered')).toBe(5);
      expect(nextBox(5, 'remembered')).toBe(5); // 封顶
    });

    it('easy 进两盒', () => {
      expect(nextBox(1, 'easy')).toBe(3);
      expect(nextBox(2, 'easy')).toBe(4);
      expect(nextBox(3, 'easy')).toBe(5);
      expect(nextBox(4, 'easy')).toBe(5); // 封顶
      expect(nextBox(5, 'easy')).toBe(5);
    });
  });

  describe('updateSchedule', () => {
    it('新卡 forgot 不落盘', () => {
      const result = updateSchedule(null, 'forgot', Date.now());
      expect(result).toBeNull();
    });

    it('新卡 remembered 进盒 2', () => {
      const now = Date.now();
      const result = updateSchedule(null, 'remembered', now);
      expect(result).not.toBeNull();
      expect(result!.box).toBe(2);
      expect(result!.dueAt).toBe(now + 24 * 60 * 60 * 1000);
      expect(result!.lapses).toBe(0);
    });

    it('盒 3 卡片 easy 进盒 5', () => {
      const now = Date.now();
      const schedule: Schedule = {
        cardKey: 'test#qa-0',
        box: 3,
        dueAt: now - 1000,
        lapses: 2,
        lastReview: now - 3 * 24 * 60 * 60 * 1000,
      };
      const result = updateSchedule(schedule, 'easy', now);
      expect(result).not.toBeNull();
      expect(result!.box).toBe(5);
      expect(result!.lapses).toBe(2); // easy 不增加 lapses
    });

    it('盒 5 卡片 forgot 回盒 1 且 lapses++', () => {
      const now = Date.now();
      const schedule: Schedule = {
        cardKey: 'test#judge-1',
        box: 5,
        dueAt: now - 1000,
        lapses: 3,
        lastReview: now - 16 * 24 * 60 * 60 * 1000,
      };
      const result = updateSchedule(schedule, 'forgot', now);
      expect(result).toBeNull(); // 盒 1 不落盘
    });
  });

  describe('isDue', () => {
    it('无调度记录视为到期', () => {
      expect(isDue(null, Date.now())).toBe(true);
    });

    it('dueAt <= now 视为到期', () => {
      const now = Date.now();
      const schedule: Schedule = {
        cardKey: 'test',
        box: 2,
        dueAt: now - 1000,
        lapses: 0,
        lastReview: now - 2 * 24 * 60 * 60 * 1000,
      };
      expect(isDue(schedule, now)).toBe(true);
    });

    it('dueAt > now 未到期', () => {
      const now = Date.now();
      const schedule: Schedule = {
        cardKey: 'test',
        box: 3,
        dueAt: now + 1000,
        lapses: 0,
        lastReview: now - 1000,
      };
      expect(isDue(schedule, now)).toBe(false);
    });
  });
});
