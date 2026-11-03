import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildCustomQueue, buildQueue as tsBuildQueue, buildRefillQueue, parseFromHash, seatLinkedCards } from '../queue';
import { nextBox, updateSchedule } from '../scheduler';
import { findOrphanKeys, packVersionChanged } from '../reconcile';
import { createCustomCard, customToCard, escapeReviewText } from '../custom';
import { buildExportPayload, normalizeImport } from '../export';
import type { Box, Card, Rating, Schedule } from '../types';

/**
 * 复习器真正跑在浏览器里的是 [grade].astro 的内联脚本
 * （Astro 客户端 <script define:vars> 不能 import 这些 .ts 模块，逻辑是被复制过去的）。
 * 这份测试把内联的两段纯逻辑区间原样取出来求值，与 .ts 实现逐一对拍，
 * 这样只改一边就会红——否则单测测的是不上线的代码。
 */
const astroFile = path.resolve(
  fileURLToPath(new URL('.', import.meta.url)),
  '../../../pages/fuxi/[grade].astro',
);
const src = readFileSync(astroFile, 'utf8');

/** 取出 [startMark, endMark) 之间的内联代码并求值，返回指定的一批标识符 */
function extractModule(startMark: string, endMark: string, names: string[]) {
  const startIdx = src.indexOf(startMark);
  const endIdx = src.indexOf(endMark);
  if (startIdx < 0 || endIdx < 0 || endIdx <= startIdx) {
    throw new Error(`内联脚本的分节标记变了（${startMark} → ${endMark}），请同步本测试`);
  }
  const code = src.slice(startIdx, endIdx);
  const factory = new Function(`${code}
    return { ${names.join(', ')} };`);
  return factory() as Record<string, unknown>;
}

const CORE_NAMES = [
  'nextBox',
  'nextDueAt',
  'updateSchedule',
  'seededShuffle',
  'buildQueue',
  'buildRefillQueue',
  'seatLinkedCards',
  'parseFromHash',
  'findOrphanKeys',
  'packVersionChanged',
];
const SHELF_NAMES = [
  'CUSTOM_TEXT_LIMIT',
  'EXPORT_FORMAT',
  'escapeReviewText',
  'createCustomCard',
  'customToCard',
  'buildCustomQueue',
  'normalizeImport',
  'buildExportPayload',
];

function inlineModule() {
  return extractModule('// ========== 调度器逻辑 ==========', '// ========== 自录卡与备份逻辑 ==========', CORE_NAMES) as unknown as {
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
    seatLinkedCards: (
      cards: Card[],
      schedules: Map<string, Schedule>,
      queue: { card: Card; isNew: boolean }[],
      slug: string | null,
    ) => { front: { card: Card; isNew: boolean }[]; rest: { card: Card; isNew: boolean }[]; matched: number };
    parseFromHash: (hash: string | null | undefined) => string | null;
    findOrphanKeys: (keys: Iterable<string>, cards: { id: string; slug: string }[]) => string[];
    packVersionChanged: (stored: string | null, current: string) => boolean;
  };
}

function inlineShelfModule() {
  return extractModule('// ========== 自录卡与备份逻辑 ==========', '// ========== IndexedDB 封装 ==========', SHELF_NAMES) as unknown as {
    CUSTOM_TEXT_LIMIT: number;
    EXPORT_FORMAT: string;
    escapeReviewText: (t: string) => string;
    createCustomCard: (i: { front: string; back: string; grade: number; now: number }) => { id: string; grade: number; front: string; back: string; createdAt: number };
    customToCard: (r: Parameters<typeof customToCard>[0], i: number) => Card;
    buildCustomQueue: (cards: Card[], s: Map<string, Schedule>, now: number) => { card: Card; isNew: boolean }[];
    normalizeImport: (raw: unknown) => ReturnType<typeof normalizeImport>;
    buildExportPayload: (parts: Parameters<typeof buildExportPayload>[0]) => ReturnType<typeof buildExportPayload>;
  };
}

const inline = inlineModule();
const shelf = inlineShelfModule();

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
    // 两个区间都能成功求值就说明标记没丢（extractModule 找不到会直接抛）
    expect(Object.keys(inline).length).toBeGreaterThan(0);
    expect(Object.keys(shelf).length).toBe(SHELF_NAMES.length);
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

  it('深链落位：未到期/被额度挤掉的本节卡片也拉进队首，两份实现同结论', () => {
    const now = 1_700_000_000_000;
    const cards = Array.from({ length: 10 }, (_, i) => fakeCard(i));
    // c3 与 c7 同属一节（概念页入口一次要带出这节的每张卡）
    cards[0].slug = 'you-li-shu';
    cards[3].slug = 'yi-ci-han-shu';
    cards[7].slug = 'yi-ci-han-shu';
    const schedules = new Map<string, Schedule>([
      // c3 有记录且没到期：常规队列里不会出现，但深链必须把它捞回来
      ['c3', { cardKey: 'c3', box: 4, dueAt: now + 86_400_000, lapses: 0, lastReview: now - 86_400_000 }],
    ]);
    // 额度只给 2 张，制造「本节被挤掉」的场景
    const base = tsBuildQueue(cards, schedules, 2, now);

    const hit = inline.seatLinkedCards(cards, schedules, base, 'yi-ci-han-shu');
    const hitTs = seatLinkedCards(cards, schedules, base, 'yi-ci-han-shu');
    expect(hit.front.map(x => x.card.id)).toEqual(['c3', 'c7']);
    expect(hit.front.map(x => x.isNew)).toEqual([false, true]);
    expect(hit.matched).toBe(2);
    expect(hit).toEqual(hitTs);
    // rest 不含本节，也不含已在 front 的其它卡
    expect(hit.rest.some(q => q.card.id === 'c3' || q.card.id === 'c7')).toBe(false);
    // front + rest 覆盖原队列，且不重复计数
    expect(hit.front.length + hit.rest.length).toBeGreaterThanOrEqual(base.length);
    const duplicated = [...hit.front, ...hit.rest].map(q => q.card.id);
    expect(new Set(duplicated).size).toBe(duplicated.length);
  });

  it('空队列回退：无深链或该节无卡时，队列形状与原队列完全一致', () => {
    const now = 1_700_000_000_000;
    const cards = Array.from({ length: 8 }, (_, i) => fakeCard(i));
    const base = tsBuildQueue(cards, new Map(), 5, now);
    for (const slug of [null, '', 'mei-you-zhe-jie']) {
      const a = inline.seatLinkedCards(cards, new Map(), base, slug);
      const b = seatLinkedCards(cards, new Map(), base, slug);
      expect(a.matched).toBe(0);
      expect(a.front).toEqual([]);
      expect(a.rest.map(x => x.card.id)).toEqual(base.map(x => x.card.id));
      expect(a).toEqual(b);
    }
  });

  it('parseFromHash 只认 #from-{slug}，其它哈希一律 null', () => {
    const cases = [
      '#from-yi-ci-han-shu',
      'from-yi-ci-han-shu',
      '#from-%E4%B8%AD',
      '#from-',
      '#from-   ',
      '#you-li-shu',
      '#',
      '',
      null,
      undefined,
    ];
    for (const hash of cases) {
      expect(inline.parseFromHash(hash), String(hash)).toBe(parseFromHash(hash));
    }
    expect(parseFromHash('#from-fu-hao')).toBe('fu-hao');
    expect(parseFromHash('#from-%E4%B8%AD')).toBe('中');
    expect(parseFromHash('#from-')).toBeNull();
    expect(parseFromHash('#top')).toBeNull();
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

describe('内联「自录卡与备份」与 .ts 实现对拍', () => {
  const NOW = 1_730_000_000_000;

  it('常量一致', () => {
    expect(shelf.CUSTOM_TEXT_LIMIT).toBe(500);
    expect(shelf.EXPORT_FORMAT).toBe('lm-review-export-v1');
  });

  it('escapeReviewText 对同一批危险输入产出逐字节相同', () => {
    const samples = [
      '<script>alert(1)</script>',
      'a & b "quoted" \'single\' <tag>',
      '第一行\n第二行\r\n第三行',
      '由 $-2x>6$ 得 $x<-3$',
      '<img src=x onerror=alert(1)>',
      '纯文本 no escape needed',
    ];
    for (const s of samples) {
      expect(shelf.escapeReviewText(s), s).toBe(escapeReviewText(s));
    }
  });

  it('createCustomCard 的校验分支与产出一致（id 带随机尾巴，只比对形状与前缀）', () => {
    const cases = [
      { front: '  什么是有理数 ', back: '整数与分数', grade: 7, now: NOW },
      { front: '', back: 'b', grade: 7, now: NOW },
      { front: 'a', back: '   ', grade: 7, now: NOW },
      { front: '一'.repeat(501), back: 'b', grade: 7, now: NOW },
      { front: 'a', back: '一'.repeat(501), grade: 7, now: NOW },
      { front: 'a', back: 'b', grade: 7.5, now: NOW },
    ];
    for (const input of cases) {
      let inlineErr: string | null = null;
      let tsErr: string | null = null;
      let inlineRec: { id: string; grade: number; front: string; back: string; createdAt: number } | null = null;
      let tsRec: ReturnType<typeof createCustomCard> | null = null;
      try {
        inlineRec = shelf.createCustomCard(input);
      } catch (e) {
        inlineErr = (e as Error).message;
      }
      try {
        tsRec = createCustomCard(input);
      } catch (e) {
        tsErr = (e as Error).message;
      }
      expect(inlineErr, JSON.stringify(input)).toBe(tsErr);
      if (tsRec && inlineRec) {
        const a = inlineRec as { id: string; grade: number; front: string; back: string; createdAt: number };
        expect(a.id.startsWith('custom-'), '内联 id 形状').toBe(true);
        expect({ ...a, id: tsRec.id }).toEqual(tsRec);
      }
    }
  });

  it('customToCard 把用户文本转义后才交给 innerHTML 路径', () => {
    const record = {
      id: 'custom-x',
      grade: 8,
      front: '<b>有理数</b>是什么',
      back: '整数\n和分数',
      createdAt: NOW,
    };
    expect(shelf.customToCard(record, 2)).toEqual(customToCard(record, 2));
    const card = customToCard(record, 2);
    expect(card.frontHtml).toBe('&lt;b&gt;有理数&lt;/b&gt;是什么');
    expect(card.backHtml).toBe('整数<br>和分数');
    expect(card.slug).toBe(record.id);
    expect(card.type).toBe('custom');
  });

  it('buildCustomQueue 两份实现同结论', () => {
    const records = [
      { id: 'custom-1', grade: 7, front: '一', back: 'A', createdAt: NOW },
      { id: 'custom-2', grade: 7, front: '二', back: 'B', createdAt: NOW },
      { id: 'custom-3', grade: 7, front: '三', back: 'C', createdAt: NOW },
    ];
    const cards = records.map((r, i) => customToCard(r, i));
    const schedules = new Map<string, Schedule>([
      ['custom-2', { cardKey: 'custom-2', box: 3, dueAt: NOW + 86_400_000, lapses: 0, lastReview: NOW }],
      ['custom-3', { cardKey: 'custom-3', box: 2, dueAt: NOW - 1, lapses: 1, lastReview: NOW - 86_400_000 }],
    ]);
    const expected = ['custom-1', 'custom-3'];
    expect(shelf.buildCustomQueue(cards, schedules, NOW).map(x => x.card.id)).toEqual(expected);
    expect(buildCustomQueue(cards, schedules, NOW).map(x => x.card.id)).toEqual(expected);
  });

  it('normalizeImport 对同一批文件的接受/拒绝与错误文案一致', () => {
    const good = {
      format: 'lm-review-export-v1',
      exportedAt: 'x',
      packVersion: '2026-11-03',
      schedules: [{ cardKey: 'a#qa-0', box: 3, dueAt: NOW, lapses: 1, lastReview: NOW }],
      customCards: [{ id: 'custom-1', grade: 7, front: 'f', back: 'b', createdAt: NOW }],
      settings: { dailyTarget: 15, showPriorConcepts: false },
    };
    const junk = [
      null,
      [],
      { format: 'other' },
      { format: 'lm-review-export-v1' },
      { format: 'lm-review-export-v1', schedules: [], customCards: [] },
      { ...good, schedules: [{ cardKey: 'x', box: 9, dueAt: 1 }] },
      { ...good, customCards: [{ id: 'custom-1', grade: 7, front: '', back: '', createdAt: 1 }] },
      { ...good, settings: { dailyTarget: 9999 } },
    ];
    expect(shelf.normalizeImport(good)).toEqual(normalizeImport(good));
    for (const raw of junk) {
      let inlineErr: string | null = null;
      let tsErr: string | null = null;
      try {
        shelf.normalizeImport(raw);
      } catch (e) {
        inlineErr = (e as Error).message;
      }
      try {
        normalizeImport(raw);
      } catch (e) {
        tsErr = (e as Error).message;
      }
      expect(inlineErr, JSON.stringify(raw)).toBe(tsErr);
    }
  });

  it('导出对象两份实现逐字段一致，且能被对方读回', () => {
    const parts: Parameters<typeof buildExportPayload>[0] = {
      schedules: [{ cardKey: 'a#qa-0', box: 2 as Box, dueAt: NOW + 1000, lapses: 0, lastReview: NOW }],
      customCards: [{ id: 'custom-9', grade: 8, front: 'f', back: 'b', createdAt: NOW }],
      settings: { dailyTarget: 20, showPriorConcepts: true },
      packVersion: '2026-11-03',
      exportedAt: '2026-11-03T00:00:00.000Z',
    };
    const a = shelf.buildExportPayload(parts);
    const b = buildExportPayload(parts);
    expect(a).toEqual(b);
    // 内联导出的文件，.ts 侧要能原样恢复盒位与到期时间
    expect(normalizeImport(a).schedules).toEqual(parts.schedules);
    expect(shelf.normalizeImport(b).customCards).toEqual(parts.customCards);
  });
});
