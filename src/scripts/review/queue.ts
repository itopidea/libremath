import type { Card, QueueCard, Schedule } from './types';
import { isDue } from './scheduler';

/**
 * 确定性洗牌（Fisher-Yates，用 seed 生成伪随机数）
 */
function seededShuffle<T>(arr: T[], seed: number): T[] {
  const result = [...arr];
  let s = seed;
  for (let i = result.length - 1; i > 0; i--) {
    // 简单的 LCG 伪随机
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * 生成今日队列
 * @param cards 所有可用卡片（已按 sortKey 排序）
 * @param schedules 调度记录 Map
 * @param dailyTarget 每日目标数量
 * @param now 当前时间戳
 * @param sessionQueue 会话内盒 1 队列（不落盘的卡片）
 */
export function buildQueue(
  cards: Card[],
  schedules: Map<string, Schedule>,
  dailyTarget: number,
  now: number,
  sessionQueue: string[] = []
): QueueCard[] {
  const result: QueueCard[] = [];
  const seen = new Set<string>();

  // 1. 先加入会话内盒 1 队列（立即重排队的卡片）
  for (const cardKey of sessionQueue) {
    const card = cards.find(c => c.id === cardKey);
    if (card && !seen.has(cardKey)) {
      result.push({ card, isNew: false });
      seen.add(cardKey);
    }
  }

  // 2. 加入到期的卡片（dueAt <= now）
  const dueCards = cards.filter(c => {
    if (seen.has(c.id)) return false;
    const schedule = schedules.get(c.id);
    return schedule && isDue(schedule, now);
  });

  // 按 sortKey 排序，然后洗牌（避免同类型连续出现）
  dueCards.sort((a, b) => {
    for (let i = 0; i < Math.max(a.sortKey.length, b.sortKey.length); i++) {
      const diff = (a.sortKey[i] ?? 0) - (b.sortKey[i] ?? 0);
      if (diff !== 0) return diff;
    }
    return 0;
  });

  // 用日期作为 seed，保证同一天内队列稳定
  const daySeed = Math.floor(now / (24 * 60 * 60 * 1000));
  const shuffledDue = seededShuffle(dueCards, daySeed);

  for (const card of shuffledDue) {
    if (result.length >= dailyTarget) break;
    result.push({ card, isNew: false });
    seen.add(card.id);
  }

  // 3. 如果不足 dailyTarget，从新卡池补齐
  if (result.length < dailyTarget) {
    const newCards = cards.filter(c => {
      if (seen.has(c.id)) return false;
      const schedule = schedules.get(c.id);
      return !schedule; // 无调度记录 = 新卡
    });

    // 按 sortKey 排序（教材章节顺序，新卡不洗牌，保持稳定的学习路径）
    newCards.sort((a, b) => {
      for (let i = 0; i < Math.max(a.sortKey.length, b.sortKey.length); i++) {
        const diff = (a.sortKey[i] ?? 0) - (b.sortKey[i] ?? 0);
        if (diff !== 0) return diff;
      }
      return 0;
    });

    for (const card of newCards) {
      if (result.length >= dailyTarget) break;
      result.push({ card, isNew: true });
      seen.add(card.id);
    }
  }

  return result;
}

/**
 * 自录卡（错题本）入队：不受 dailyTarget 挤压。
 *
 * 不复用 buildQueue 是因为那条路的额度是硬顶：今日额度被教材卡占满时，
 * 学生刚记下的错题就再也不会出现——那错题本就等于没做。
 * 规则与主队列一致（isDue：无调度记录视为到期），只是排在最前、且不限量。
 */
export function buildCustomQueue(
  customCards: Card[],
  schedules: Map<string, Schedule>,
  now: number
): QueueCard[] {
  const result: QueueCard[] = [];
  for (const card of customCards) {
    const schedule = schedules.get(card.id);
    if (isDue(schedule ?? null, now)) {
      result.push({ card, isNew: !schedule });
    }
  }
  return result;
}

/**
 * 深链落位（#from-{slug}）：把「刚在知识页看完的那一节」的卡排到最前。
 *
 * 只看现有队列是不够的——这一节的卡如果没到期、又赶上今日额度已被占满，
 * 学生点「复习这一节」进来会看到别人的卡，等于这个入口白做。
 * 所以未在队列里的也一并拉进来（isNew 按有无调度记录判断），
 * 宁可今日张数略超额度。
 *
 * 返回 { front, rest }：front 为空时（无深链 / 该条目无卡）
 * 调用方的队列形状与不调用本函数完全一致，这是「空队列回退」的定义。
 */
export function seatLinkedCards(
  cards: Card[],
  schedules: Map<string, Schedule>,
  queue: QueueCard[],
  slug: string | null
): { front: QueueCard[]; rest: QueueCard[]; matched: number } {
  if (!slug) return { front: [], rest: queue, matched: 0 };

  const inQueue = new Map(queue.map(q => [q.card.id, q]));
  const picked = new Set<string>();
  const front: QueueCard[] = [];

  // 按传入顺序取，保持教材章节序（cards 是 pack 顺序）
  for (const card of cards) {
    if (card.slug !== slug || picked.has(card.id)) continue;
    picked.add(card.id);
    front.push(inQueue.get(card.id) ?? { card, isNew: !schedules.get(card.id) });
  }

  const rest = queue.filter(q => !picked.has(q.card.id));
  return { front, rest, matched: front.length };
}

/**
 * 从 location.hash 里取 #from-{slug}。不是这个形状就返回 null（正常队列）。
 * slug 是拼音加连字符，不需要 decode，但防御性地去掉可能的编码与空白。
 */
export function parseFromHash(hash: string | null | undefined): string | null {
  const raw = String(hash ?? '').replace(/^#/, '').trim();
  if (!raw.startsWith('from-')) return null;
  const slug = raw.slice('from-'.length).trim();
  return slug ? decodeURIComponent(slug) : null;
}

/**
 * 会话内「忘了」重排队专用：只把待重排的卡排成一小段队列。
 * 不复用 buildQueue——那会因为 dailyTarget 不满而把新卡也补进来，
 * 让「今日 20 张」变成停不下来的无限会话。
 */
export function buildRefillQueue(cards: Card[], pendingKeys: string[]): QueueCard[] {
  const result: QueueCard[] = [];
  const seen = new Set<string>();
  for (const cardKey of pendingKeys) {
    if (seen.has(cardKey)) continue;
    const card = cards.find(c => c.id === cardKey);
    if (card) {
      result.push({ card, isNew: false });
      seen.add(cardKey);
    }
  }
  return result;
}

/**
 * 从队列中移除已处理的卡片
 */
export function removeFromQueue(
  queue: QueueCard[],
  cardKey: string
): QueueCard[] {
  return queue.filter(q => q.card.id !== cardKey);
}

/**
 * 将卡片加入会话内盒 1 队列（不落盘）
 */
export function addToSessionQueue(
  sessionQueue: string[],
  cardKey: string
): string[] {
  if (sessionQueue.includes(cardKey)) return sessionQueue;
  return [...sessionQueue, cardKey];
}

/**
 * 从会话内盒 1 队列移除卡片
 */
export function removeFromSessionQueue(
  sessionQueue: string[],
  cardKey: string
): string[] {
  return sessionQueue.filter(k => k !== cardKey);
}
