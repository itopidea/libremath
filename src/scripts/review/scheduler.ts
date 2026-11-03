import type { Box, Rating, Schedule } from './types';

// Leitner 5 盒间隔配置
const INTERVALS: Record<Box, number> = {
  1: 10 * 60 * 1000,        // 10 分钟（会话内重排队，不落盘）
  2: 24 * 60 * 60 * 1000,   // 1 天
  3: 3 * 24 * 60 * 60 * 1000, // 3 天
  4: 7 * 24 * 60 * 60 * 1000, // 7 天
  5: 16 * 24 * 60 * 60 * 1000, // 16 天
};

/**
 * 根据自评等级计算新盒位
 * - forgot: 回盒 1，lapses++
 * - remembered: 进一盒
 * - easy: 进两盒
 */
export function nextBox(current: Box, rating: Rating): Box {
  if (rating === 'forgot') return 1;
  if (rating === 'remembered') return Math.min(5, current + 1) as Box;
  // easy
  return Math.min(5, current + 2) as Box;
}

/**
 * 计算新盒位的到期时间
 * 盒 1 特殊：返回 null（会话内重排队，不落盘 dueAt）
 */
export function nextDueAt(box: Box, now: number): number | null {
  if (box === 1) return null;
  return now + INTERVALS[box];
}

/**
 * 更新调度记录
 * 返回新的 schedule，如果进盒 1 则返回 null（不落盘）
 */
export function updateSchedule(
  schedule: Schedule | null,
  rating: Rating,
  now: number
): Schedule | null {
  const currentBox: Box = schedule?.box ?? 1;
  const currentLapses = schedule?.lapses ?? 0;

  const newBox = nextBox(currentBox, rating);
  const newLapses = rating === 'forgot' ? currentLapses + 1 : currentLapses;
  const newDueAt = nextDueAt(newBox, now);

  // 盒 1 不落盘
  if (newBox === 1 || newDueAt === null) return null;

  return {
    cardKey: schedule?.cardKey ?? '',
    box: newBox,
    dueAt: newDueAt,
    lapses: newLapses,
    lastReview: now,
  };
}

/**
 * 判断卡片是否到期
 */
export function isDue(schedule: Schedule | null, now: number): boolean {
  if (!schedule) return true; // 新卡视为到期
  return schedule.dueAt <= now;
}

/**
 * 获取盒位对应的间隔描述（用于 UI 显示）
 */
export function getBoxLabel(box: Box): string {
  const labels: Record<Box, string> = {
    1: '10 分钟后',
    2: '明天',
    3: '3 天后',
    4: '1 周后',
    5: '16 天后',
  };
  return labels[box];
}

// 导出配置供测试使用
export const _test = { INTERVALS };
