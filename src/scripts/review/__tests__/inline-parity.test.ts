import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildQueue as tsBuildQueue, buildRefillQueue } from '../queue';
import { nextBox, updateSchedule } from '../scheduler';
import { findOrphanKeys, packVersionChanged } from '../reconcile';
import type { Box, Card, Rating, Schedule } from '../types';

/**
 * 复习器真正跑在浏览器里的是 [grade].astro 的内联脚本
 * （Astro 客户端 <script> 不能 import 这些 .ts 模块，逻辑是被复制过去的）。
 * 这份测试把内联的「调度器 + 队列」区间原样取出来求值，与 .ts 实现逐一对拍，
 * 这样只改一边就会红——否则单测测的是不上线的代码。
 */
const astroFile = path.resolve(
  fileURLToPath(new URL('.', import.meta.url)),
  '../../../pages/fuxi/[grade].astro',
);
const src = readFileSync(astroFile, 'utf8');
const START = '// ========== 调度器逻辑 ==========';
const END = '// ========== IndexedDB 封装 ==========';
const startIdx = src.indexOf(START);
const endIdx = src.indexOf(END);

function inlineModule() {
  if (startIdx < 0 || endIdx < 0 || endIdx <= startIdx) {
    throw new Error('内联脚本的分节标记变了，请同步本测试的 START/END');
  }
  const code = src.slice(startIdx, endIdx);
  const factory = new Function(
    `${code}
     return { nextBox, nextDueAt, updateSchedule, seededShuffle, buildQueue, buildRefillQueue, findOrphanKeys, packVersionChanged };`,
  );
  return factory() as {
    nextBox: (current: Box, rating: Rating) => Box;
    updateSchedule: (s: Schedule | null, r: Rating, now: number) => Schedule | null;
    buildQueue: (
      cards: Card[],
      schedules: Map<string, Schedule>,
      dailyTarget: number,
      now: number,
      sessionQueue?: string[],
    ) => { card: Card; isNew: boolean }[];
    buildRefillQueue: (cards: Card[], pendingKeys: string[]) => { card: Card; isNew: boolean }[];
    findOrphanKeys: (keys: Iterable<string>, cards: { id: string; slug: string }[]) => string[];
    packVersionChanged: (stored: string | null, current: string) => boolean;
  };
}

const inline = inlineModule();

const RATINGS: Rating[] = ['forgot', 'remembered', 'easy'];
const BOXES: Box[] = [1, 2, 3, 4, 5];

function fakeCard(i: number): Card {
  return {
    id: `c${i}`,
    cardKey: `c${i}`,
    slug: `s${i}`,
    type: (['cloze', 'qa', 'judge', 'fixerror'] as const)[i % 4],
    grade: 7,
    sourceUrl: `/def/s${i}`,
    sourceTitle: `条目 ${i}`,
    frontHtml: 'f',
    backHtml: 'b',
    sortKey: [7, Math.floor(i / 3), i % 3],
    chapterLabel: '章',
    chapterHref: '/textbook/x',
    term: i % 2 ? '上' : '下',
  };
}

describe('内联脚本与 .ts 实现对拍', () => {
  it('astro 文件里的分节标记仍然存在', () => {
    expect(startIdx).toBeGreaterThan(0);
    expect(endIdx).toBeGreaterThan(startIdx);
  });

  it('nextBox 在 5 盒 × 3 档上完全一致', () => {
    for (const box of BOXES) {
      for (const rating of RATINGS) {
        expect(inline.nextBox(box, rating), `box=${box} rating=${rating}`).toBe(
          nextBox(box, rating),
        );
      }
    }
  });

  it('updateSchedule 在「有新旧 schedule × 3 档」上一致', () => {
    const now = 1_700_000_000_000;
    for (const box of BOXES) {
      for (const rating of RATINGS) {
        const old: Schedule = {
          cardKey: 'c1',
          box,
          dueAt: now - 1000,
          lapses: 2,
          lastReview: now - 86_400_000,
        };
        expect(inline.updateSchedule(old, rating, now), `old box=${box} ${rating}`).toEqual(
          updateSchedule(old, rating, now),
        );
        expect(inline.updateSchedule(null, rating, now), `null ${rating}`).toEqual(
          updateSchedule(null, rating, now),
        );
      }
    }
  });

  it('buildQueue 在「到期/新卡/会话盒1 混合」上一致', () => {
    const now = 1_700_000_000_000;
    const cards = Array.from({ length: 30 }, (_, i) => fakeCard(i));
    const schedules = new Map<string, Schedule>();
    // 0–9 有记录：偶数已到期、奇数未到期；10–29 无记录（新卡）
    for (let i = 0; i < 10; i++) {
      schedules.set(`c${i}`, {
        cardKey: `c${i}`,
        box: 3,
        dueAt: i % 2 === 0 ? now - 1 : now + 86_400_000,
        lapses: 0,
        lastReview: now - 86_400_000,
      });
    }
    const sessionQueue = ['c11', 'c3', 'c11'];

    for (const target of [1, 5, 12, 20, 40]) {
      const a = inline.buildQueue(cards, schedules, target, now, sessionQueue);
      const b = tsBuildQueue(cards, schedules, target, now, sessionQueue);
      expect(a.map(x => `${x.card.id}:${x.isNew ? 'new' : 'old'}`).join(','), `target=${target}`).toBe(
        b.map(x => `${x.card.id}:${x.isNew ? 'new' : 'old'}`).join(','),
      );
    }
  });

  it('findOrphanKeys 跨年级不误删，两份实现同结论', () => {
    // 这里的 id 必须形如 slug#type-n，才符合 cardKey 的真实构造规则
    const g7 = [
      { id: 'you-li-shu#qa-0', slug: 'you-li-shu' },
      { id: 'zheng-shi#cloze-0', slug: 'zheng-shi' },
    ];
    const keys = ['you-li-shu#qa-0', 'yi-ci-han-shu#qa-0', 'zheng-shi#qa-1'];
    expect(inline.findOrphanKeys(keys, g7)).toEqual(findOrphanKeys(keys, g7));
    expect(findOrphanKeys(keys, g7)).toEqual(['zheng-shi#qa-1']);
    expect(inline.packVersionChanged(null, '2026-11-03')).toBe(packVersionChanged(null, '2026-11-03'));
  });

  it('buildRefillQueue 只排待重排的卡，不会被 dailyTarget 拉进新卡', () => {
    const cards = Array.from({ length: 12 }, (_, i) => fakeCard(i));
    const pending = ['c5', 'c5', 'c1', 'c99'];
    expect(inline.buildRefillQueue(cards, pending).map(x => x.card.id)).toEqual(['c5', 'c1']);
    expect(buildRefillQueue(cards, pending).map(x => x.card.id)).toEqual(['c5', 'c1']);
  });

  it('同一天同输入下队列可复现（seed 稳定的前提是它真的稳定）', () => {
    const now = 1_700_000_000_000;
    const cards = Array.from({ length: 25 }, (_, i) => fakeCard(i));
    const schedules = new Map<string, Schedule>();
    for (let i = 0; i < 12; i++) {
      schedules.set(`c${i}`, { cardKey: `c${i}`, box: 2, dueAt: now - 1, lapses: 0, lastReview: 0 });
    }
    const first = inline.buildQueue(cards, schedules, 20, now).map(x => x.card.id).join(',');
    const second = inline.buildQueue(cards, schedules, 20, now).map(x => x.card.id).join(',');
    expect(first).toBe(second);
  });

  it('新卡补齐段保持教材章节序，不被洗牌打乱', () => {
    const now = 1_700_000_000_000;
    const cards = Array.from({ length: 20 }, (_, i) => fakeCard(i));
    const ids = inline.buildQueue(cards, new Map(), 20, now).map(x => x.card.id);
    expect(ids).toEqual(Array.from({ length: 20 }, (_, i) => `c${i}`));
  });
});
