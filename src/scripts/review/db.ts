import type { Card, CustomCardRecord, Schedule, Review, Settings, ExportData } from './types';
import { findOrphanKeys, packVersionChanged } from './reconcile';
import { EXPORT_FORMAT, normalizeImport, type NormalizedImport } from './export';

const DB_NAME = 'libremath-review';
/**
 * v2：reviews 改为 autoIncrement 追加流。
 * v1 误把 reviews 建成 keyPath:'cardKey' 的唯一键表，
 * 同一张卡第二次评分时 store.add() 抛 ConstraintError，
 * handleRating 在 await 处中断，复习器表现为「点了评分按钮不跳下一张」。
 */
const DB_VERSION = 2;

const STORE_SCHEDULES = 'schedules';
const STORE_REVIEWS = 'reviews';
const STORE_SETTINGS = 'settings';
const STORE_CUSTOM_CARDS = 'customCards';
const STORE_META = 'meta';

let dbPromise: Promise<IDBDatabase> | null = null;

/**
 * 写操作统一收尾：除了 request.onerror，还必须接 tx.onabort。
 * 事务被中止时 request.onerror 未必触发，否则 promise 永不 settle，
 * UI 表现为「点了没反应」的假死。
 */
function settle(tx: IDBTransaction, req: IDBRequest, resolve: () => void, reject: (e: unknown) => void) {
  req.onsuccess = () => resolve();
  req.onerror = () => reject(req.error);
  tx.onabort = () => reject(tx.error || new Error('事务被中止'));
  tx.onerror = () => reject(tx.error);
}

/**
 * 只读收尾：保留 request 结果。
 */
function settleRead<T>(tx: IDBTransaction, req: IDBRequest, resolve: (v: T) => void, reject: (e: unknown) => void) {
  req.onsuccess = () => resolve(req.result as T);
  req.onerror = () => reject(req.error);
  tx.onabort = () => reject(tx.error || new Error('事务被中止'));
}

/**
 * 打开 IndexedDB
 */
function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      // 结构检查与删除必须在版本变更事务里做：IDBDatabase.getObjectStore()
      // 并非所有 TypeScript lib.dom 版本都声明，事务对象上的 objectStore() 是通用写法。
      const upgradeTx = req.transaction;
      if (!upgradeTx) {
        throw new Error('IndexedDB 升级事务缺失，无法建立复习进度存储');
      }

      // schedules: cardKey -> Schedule
      if (!db.objectStoreNames.contains(STORE_SCHEDULES)) {
        db.createObjectStore(STORE_SCHEDULES, { keyPath: 'cardKey' });
      }

      // reviews: append-only 历史流（autoIncrement，一张卡可有多条评分记录）
      // 旧版结构（keyPath:'cardKey'，每卡至多一条）直接重建，不做迁移保留
      if (db.objectStoreNames.contains(STORE_REVIEWS)) {
        if (upgradeTx.objectStore(STORE_REVIEWS).keyPath === 'cardKey') {
          db.deleteObjectStore(STORE_REVIEWS);
        }
      }
      if (!db.objectStoreNames.contains(STORE_REVIEWS)) {
        const store = db.createObjectStore(STORE_REVIEWS, { autoIncrement: true });
        store.createIndex('cardKey', 'cardKey', { unique: false });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }

      // settings: 单条记录
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS);
      }

      // customCards: 用户自建卡
      if (!db.objectStoreNames.contains(STORE_CUSTOM_CARDS)) {
        db.createObjectStore(STORE_CUSTOM_CARDS, { keyPath: 'id' });
      }

      // meta: 存储 packVersion 等元信息
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null; // 失败不缓存，下一次操作还能重试
      reject(req.error);
    };
    // IDBOpenDBRequest.onabort 规范里有，但 TypeScript 的 lib.dom 没声明，只能窄化转型
    (req as unknown as { onabort: ((ev: Event) => void) | null }).onabort = () => {
      dbPromise = null;
      reject(req.error || new Error('IndexedDB 升级被中止'));
    };
    req.onblocked = () => {
      dbPromise = null;
      reject(new Error('IndexedDB 被其他标签页占用，请关闭其他复习页后刷新'));
    };
  });

  return dbPromise;
}

// ———— Schedules ————

export async function getAllSchedules(): Promise<Map<string, Schedule>> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SCHEDULES, 'readonly');
    const req = tx.objectStore(STORE_SCHEDULES).getAll() as IDBRequest<Schedule[]>;
    settleRead<Schedule[]>(tx, req, rows => {
      const map = new Map<string, Schedule>();
      for (const s of rows) map.set(s.cardKey, s);
      resolve(map);
    }, reject);
  });
}

export async function putSchedule(schedule: Schedule): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SCHEDULES, 'readwrite');
    settle(tx, tx.objectStore(STORE_SCHEDULES).put(schedule), resolve, reject);
  });
}

export async function deleteSchedule(cardKey: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SCHEDULES, 'readwrite');
    settle(tx, tx.objectStore(STORE_SCHEDULES).delete(cardKey), resolve, reject);
  });
}

// ———— Reviews ————

export async function addReview(review: Review): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_REVIEWS, 'readwrite');
    settle(tx, tx.objectStore(STORE_REVIEWS).add(review), resolve, reject);
  });
}

export async function getAllReviews(): Promise<Review[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_REVIEWS, 'readonly');
    settleRead<Review[]>(tx, tx.objectStore(STORE_REVIEWS).getAll(), resolve, reject);
  });
}

// ———— Settings ————

const DEFAULT_SETTINGS: Settings = {
  dailyTarget: 20,
  showPriorConcepts: true,
};

export async function getSettings(): Promise<Settings> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, 'readonly');
    const req = tx.objectStore(STORE_SETTINGS).get('settings');
    req.onsuccess = () => resolve((req.result as Settings | undefined) ?? DEFAULT_SETTINGS);
    req.onerror = () => reject(req.error);
    tx.onabort = () => reject(tx.error || new Error('事务被中止'));
  });
}

export async function saveSettings(settings: Settings): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, 'readwrite');
    settle(tx, tx.objectStore(STORE_SETTINGS).put(settings, 'settings'), resolve, reject);
  });
}

// ———— Custom Cards ————

export async function getCustomCards(): Promise<CustomCardRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CUSTOM_CARDS, 'readonly');
    settleRead<CustomCardRecord[]>(tx, tx.objectStore(STORE_CUSTOM_CARDS).getAll(), resolve, reject);
  });
}

export async function putCustomCard(card: CustomCardRecord): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CUSTOM_CARDS, 'readwrite');
    settle(tx, tx.objectStore(STORE_CUSTOM_CARDS).put(card), resolve, reject);
  });
}

export async function deleteCustomCard(cardId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CUSTOM_CARDS, 'readwrite');
    settle(tx, tx.objectStore(STORE_CUSTOM_CARDS).delete(cardId), resolve, reject);
  });
}

// ———— Meta (packVersion 对账) ————

export async function getPackVersion(): Promise<string | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).get('packVersion');
    req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
    req.onerror = () => reject(req.error);
    tx.onabort = () => reject(tx.error || new Error('事务被中止'));
  });
}

export async function setPackVersion(version: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    settle(tx, tx.objectStore(STORE_META).put(version, 'packVersion'), resolve, reject);
  });
}

// ———— Export / Import ————

export async function exportData(): Promise<ExportData> {
  const [schedules, customCards, settings, packVersion] = await Promise.all([
    getAllSchedules(),
    getCustomCards(),
    getSettings(),
    getPackVersion(),
  ]);

  return {
    format: EXPORT_FORMAT,
    exportedAt: new Date().toISOString(),
    packVersion: packVersion ?? '',
    schedules: Array.from(schedules.values()),
    customCards,
    settings,
  };
}

/**
 * 导入备份：先整体校验，再在**同一个事务**里清空并写回。
 *
 * 拆成「clear 一个事务 + 逐条 put 各一个事务」是危险的——中途失败会留下
 * 一个被清空的库，用户进度直接没了。单事务里 IndexedDB 要么全成要么全废。
 * schedules 是全年级共用一库，导出也是全量的，所以这里整库替换是自洽的。
 */
export async function importData(raw: unknown): Promise<NormalizedImport> {
  const parsed = normalizeImport(raw);
  const db = await openDB();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORE_SCHEDULES, STORE_CUSTOM_CARDS, STORE_SETTINGS, STORE_META],
      'readwrite',
    );
    const scheduleStore = tx.objectStore(STORE_SCHEDULES);
    const cardStore = tx.objectStore(STORE_CUSTOM_CARDS);
    scheduleStore.clear();
    cardStore.clear();
    tx.objectStore(STORE_SETTINGS).clear();
    tx.objectStore(STORE_META).clear();
    for (const s of parsed.schedules) scheduleStore.put(s);
    for (const c of parsed.customCards) cardStore.put(c);
    tx.objectStore(STORE_SETTINGS).put(parsed.settings, 'settings');
    tx.objectStore(STORE_META).put(parsed.packVersion, 'packVersion');
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('导入事务被中止'));
    tx.onerror = () => reject(tx.error);
  });

  return parsed;
}

/**
 * packVersion 对账 + 孤儿清理。
 * 清理范围由 findOrphanKeys 收口到「当前年级 pack 的 slug」，
 * 因为 schedules 是各年级共用一库；版本变更不再是删数据的扳机，
 * 每次加载都做一次幂等清理。
 */
export async function reconcilePackVersion(
  currentVersion: string,
  cards: Pick<Card, 'id' | 'slug'>[],
): Promise<string[]> {
  const stored = await getAllSchedules();
  const orphans = findOrphanKeys(stored.keys(), cards);
  for (const cardKey of orphans) {
    await deleteSchedule(cardKey);
  }
  if (packVersionChanged(await getPackVersion(), currentVersion)) {
    await setPackVersion(currentVersion);
  }
  return orphans;
}
