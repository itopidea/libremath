import { describe, expect, it } from 'vitest';
import { buildExportPayload, normalizeImport } from '../export';
import type { CustomCardRecord, Schedule } from '../types';

const NOW = 1_730_000_000_000;

function payload(over: Record<string, unknown> = {}) {
  return {
    format: 'lm-review-export-v1',
    exportedAt: new Date(NOW).toISOString(),
    packVersion: '2026-11-03',
    schedules: [],
    customCards: [],
    settings: { dailyTarget: 20, showPriorConcepts: true },
    ...over,
  };
}

describe('normalizeImport 拒收', () => {
  it('非对象 / 缺 format / 错 format 都给出可读的中文原因', () => {
    expect(() => normalizeImport(null)).toThrow('备份文件不是有效的 JSON 对象');
    expect(() => normalizeImport([1, 2])).toThrow('备份文件不是有效的 JSON 对象');
    expect(() => normalizeImport({ schedules: [], customCards: [] })).toThrow('无法识别的备份格式');
    expect(() => normalizeImport(payload({ format: 'lm-review-export-v2' }))).toThrow(
      '期望 lm-review-export-v1',
    );
  });

  it('缺 schedules 或 customCards 字段直接拒（不是当成空数组静默通过）', () => {
    expect(() => normalizeImport(payload({ customCards: undefined }))).toThrow(
      '缺少 schedules 或 customCards 字段',
    );
    expect(() => normalizeImport(payload({ schedules: {} }))).toThrow(
      '缺少 schedules 或 customCards 字段',
    );
  });

  it('空备份拒收，避免用户误拿一个空文件把现有进度清掉', () => {
    expect(() => normalizeImport(payload())).toThrow('没有可恢复的进度或自录卡');
  });

  it('盒位不在 1–5 的记录被判为坏记录，而不是写进库', () => {
    const bad = { cardKey: 'a#qa-0', box: 9, dueAt: NOW, lapses: 0, lastReview: NOW };
    const res = normalizeImport(payload({ schedules: [bad] }));
    expect(res.schedules).toEqual([]);
    expect(res.dropped.schedules).toBe(1);
  });
});

describe('normalizeImport 收下', () => {
  const schedules: Schedule[] = [
    { cardKey: 'you-li-shu#qa-0', box: 3, dueAt: NOW + 86_400_000, lapses: 2, lastReview: NOW },
    { cardKey: 'zheng-shi#cloze-0', box: 5, dueAt: NOW - 1, lapses: 0, lastReview: NOW - 5000 },
  ];
  const customCards: CustomCardRecord[] = [
    { id: 'custom-abc', grade: 7, front: '错题一', back: '答案一', createdAt: NOW },
  ];

  const res = normalizeImport(payload({ schedules, customCards }));

  it('盒位、到期时间、lapses、lastReview 逐字段原样恢复', () => {
    expect(res.schedules).toEqual(schedules);
    expect(res.schedules[0].dueAt).toBe(NOW + 86_400_000);
    expect(res.schedules[0].box).toBe(3);
    expect(res.schedules[0].lapses).toBe(2);
    expect(res.schedules[1].box).toBe(5);
  });

  it('自录卡与 packVersion 一并恢复', () => {
    expect(res.customCards).toEqual(customCards);
    expect(res.packVersion).toBe('2026-11-03');
  });

  it('坏记录只丢自己，好记录照常收下并计数', () => {
    const mixed = normalizeImport(
      payload({
        schedules: [schedules[0], { cardKey: '', box: 2, dueAt: 1 }, { box: 2 }],
        customCards: [customCards[0], { id: 'x', front: '', back: '' }],
      }),
    );
    expect(mixed.schedules.length).toBe(1);
    expect(mixed.dropped.schedules).toBe(2);
    expect(mixed.customCards.length).toBe(1);
    expect(mixed.dropped.customCards).toBe(1);
  });

  it('同 id 的自录卡只保留第一条', () => {
    const dup = normalizeImport(
      payload({
        customCards: [
          { id: 'custom-abc', grade: 7, front: '第一条', back: 'A', createdAt: NOW },
          { id: 'custom-abc', grade: 7, front: '第二条', back: 'B', createdAt: NOW },
        ],
      }),
    );
    expect(dup.customCards).toHaveLength(1);
    expect(dup.customCards[0].front).toBe('第一条');
    expect(dup.dropped.customCards).toBe(1);
  });

  it('settings 缺失或越界时回到可用范围，不带崩队列', () => {
    // 空备份会被整份拒收（见上一条用例），所以这里带一条有效进度再测 settings
    const one = payload({ schedules: [schedules[0]] });
    expect(normalizeImport({ ...one, settings: undefined }).settings).toEqual({
      dailyTarget: 20,
      showPriorConcepts: true,
    });
    expect(normalizeImport({ ...one, settings: { dailyTarget: 9999 } }).settings.dailyTarget).toBe(100);
    expect(normalizeImport({ ...one, settings: { dailyTarget: 0 } }).settings.dailyTarget).toBe(1);
    expect(normalizeImport({ ...one, settings: { dailyTarget: '20' } }).settings.dailyTarget).toBe(20);
    expect(normalizeImport({ ...one, settings: { showPriorConcepts: 'yes' } }).settings.showPriorConcepts).toBe(true);
  });
});

describe('导出 → 导入 闭环', () => {
  it('buildExportPayload 的产物能原样喂给 normalizeImport', () => {
    const schedules: Schedule[] = [
      { cardKey: 'a#judge-0', box: 4, dueAt: NOW + 7 * 86_400_000, lapses: 1, lastReview: NOW },
    ];
    const customCards: CustomCardRecord[] = [
      { id: 'custom-z', grade: 8, front: '题干', back: '答案', createdAt: NOW },
    ];
    const settings = { dailyTarget: 15, showPriorConcepts: false };
    const json = buildExportPayload({
      schedules,
      customCards,
      settings,
      packVersion: '2026-11-03',
      exportedAt: new Date(NOW).toISOString(),
    });

    const restored = normalizeImport(JSON.parse(JSON.stringify(json)));
    expect(restored.schedules).toEqual(schedules);
    expect(restored.customCards).toEqual(customCards);
    expect(restored.settings).toEqual(settings);
    expect(restored.packVersion).toBe('2026-11-03');
    expect(restored.dropped).toEqual({ schedules: 0, customCards: 0 });
  });
});
