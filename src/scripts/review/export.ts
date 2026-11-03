import type { CustomCardRecord, ExportData, Schedule, Settings } from './types';

/**
 * 备份文件的构造与校验——纯逻辑，浏览器与测试共用。
 *
 * 导出格式刻意与站点无关（docs/review-cards-plan.md §6）：
 * 只要 format 字段还是 lm-review-export-v1，用户换设备、甚至将来
 * 把进度搬到独立站，导入都能原样恢复。
 *
 * 「导入后盒位与到期时间完全一致」是硬要求：normalize 只做类型校验，
 * 绝不重算 dueAt、绝不按当前 packVersion 调整盒位——那是调度器的事。
 */

export const EXPORT_FORMAT = 'lm-review-export-v1';

const BOXES = [1, 2, 3, 4, 5];

export interface NormalizedImport {
  schedules: Schedule[];
  customCards: CustomCardRecord[];
  settings: Settings;
  packVersion: string;
  /** 被丢弃的坏记录条数，UI 用它决定要不要提示用户「文件里有些记录不完整」 */
  dropped: { schedules: number; customCards: number };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeSchedule(raw: unknown): Schedule | null {
  if (!isRecord(raw)) return null;
  const { cardKey, box, dueAt, lapses, lastReview } = raw;
  if (typeof cardKey !== 'string' || !cardKey) return null;
  if (typeof box !== 'number' || !BOXES.includes(box)) return null;
  if (typeof dueAt !== 'number' || !Number.isFinite(dueAt)) return null;
  return {
    cardKey,
    box: box as 1 | 2 | 3 | 4 | 5,
    dueAt,
    lapses: typeof lapses === 'number' && Number.isFinite(lapses) ? lapses : 0,
    lastReview:
      typeof lastReview === 'number' && Number.isFinite(lastReview) ? lastReview : 0,
  };
}

function normalizeCustomCard(raw: unknown): CustomCardRecord | null {
  if (!isRecord(raw)) return null;
  const { id, grade, front, back, createdAt } = raw;
  if (typeof id !== 'string' || !id) return null;
  if (typeof front !== 'string' || typeof back !== 'string') return null;
  if (!front.trim() || !back.trim()) return null;
  if (typeof grade !== 'number' || !Number.isInteger(grade)) return null;
  return {
    id,
    grade,
    front: front.slice(0, 500),
    back: back.slice(0, 500),
    createdAt: typeof createdAt === 'number' && Number.isFinite(createdAt) ? createdAt : 0,
  };
}

function normalizeSettings(raw: unknown): Settings {
  const fallback: Settings = { dailyTarget: 20, showPriorConcepts: true };
  if (!isRecord(raw)) return fallback;
  const target = raw.dailyTarget;
  const dailyTarget =
    typeof target === 'number' && Number.isFinite(target)
      ? Math.min(100, Math.max(1, Math.round(target)))
      : fallback.dailyTarget;
  return {
    dailyTarget,
    showPriorConcepts:
      typeof raw.showPriorConcepts === 'boolean'
        ? raw.showPriorConcepts
        : fallback.showPriorConcepts,
  };
}

/**
 * 校验并归一化用户选中的备份文件。
 * 抛错信息一律中文，直接进 UI 文案。
 */
export function normalizeImport(raw: unknown): NormalizedImport {
  if (!isRecord(raw)) throw new Error('备份文件不是有效的 JSON 对象');
  if (raw.format !== EXPORT_FORMAT) {
    throw new Error(
      `无法识别的备份格式（期望 ${EXPORT_FORMAT}，实际 "${String(raw.format ?? '')}"）`,
    );
  }
  const rawSchedules = Array.isArray(raw.schedules) ? raw.schedules : [];
  const rawCards = Array.isArray(raw.customCards) ? raw.customCards : [];
  if (!Array.isArray(raw.schedules) || !Array.isArray(raw.customCards)) {
    throw new Error('备份文件缺少 schedules 或 customCards 字段');
  }
  if (rawSchedules.length === 0 && rawCards.length === 0) {
    throw new Error('这份备份里没有可恢复的进度或自录卡');
  }

  const schedules: Schedule[] = [];
  let droppedSchedules = 0;
  for (const item of rawSchedules) {
    const s = normalizeSchedule(item);
    if (s) schedules.push(s);
    else droppedSchedules++;
  }

  const customCards: CustomCardRecord[] = [];
  let droppedCards = 0;
  const seenIds = new Set<string>();
  for (const item of rawCards) {
    const c = normalizeCustomCard(item);
    if (!c) {
      droppedCards++;
      continue;
    }
    // 同 id 只保留第一条：备份文件是人手拼接的话，静默覆盖比报错更难查
    if (seenIds.has(c.id)) {
      droppedCards++;
      continue;
    }
    seenIds.add(c.id);
    customCards.push(c);
  }

  return {
    schedules,
    customCards,
    settings: normalizeSettings(raw.settings),
    packVersion: typeof raw.packVersion === 'string' ? raw.packVersion : '',
    dropped: { schedules: droppedSchedules, customCards: droppedCards },
  };
}

/** 构造导出对象：字段顺序固定，便于人工 diff 两份备份 */
export function buildExportPayload(parts: {
  schedules: Schedule[];
  customCards: CustomCardRecord[];
  settings: Settings;
  packVersion: string;
  exportedAt: string;
}): ExportData {
  return {
    format: EXPORT_FORMAT,
    exportedAt: parts.exportedAt,
    packVersion: parts.packVersion,
    schedules: parts.schedules,
    customCards: parts.customCards,
    settings: parts.settings,
  };
}
