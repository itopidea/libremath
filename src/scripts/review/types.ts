// 卡片类型（custom = 学生自录的错题卡，只存在于浏览器本地）
export type CardType = 'cloze' | 'qa' | 'judge' | 'fixerror' | 'custom';

// 自录卡记录（customCards 表，keyPath 'id'）
// front/back 是**纯文本**，渲染前必须过 escapeReviewText；
// 存成 HTML 字符串会让「先转义再渲染」这条纪律失去意义。
export interface CustomCardRecord {
  id: string;
  grade: number;
  front: string;
  back: string;
  createdAt: number;
}

// 单张卡片
export interface Card {
  id: string;           // 唯一标识，如 "dai-shu-shi#cloze-0"
  cardKey: string;      // 同 id，用于 schedules 表关联
  slug: string;         // 源条目 slug
  type: CardType;
  grade: number;        // 7 或 8
  sourceUrl: string;
  sourceTitle: string;
  frontHtml: string;    // 正面 HTML（构建期已渲染 KaTeX）
  backHtml: string;     // 背面 HTML
  truthValue?: boolean; // judge 卡专用
  sortKey: number[];    // 排序键 [grade, chapterIndex, entryIndex]
  chapterLabel: string;
  chapterHref: string;
  term: '上' | '下';
}

// Pack 分片（g{N}-{s|x|u}.json）
export interface PackShard {
  format: 'lm-review-pack-shard-v1';
  grade: number;
  term: '上' | '下' | null;
  part: 'a' | 'b' | null;  // 超 400KB 时自动二分
  packVersion: string;      // 如 "2026-11-03"
  defaultEdition: string;   // 如 "renjiao"
  cards: Card[];
}

// Pack 索引（g{N}.json）—— 字段与 scripts/build-review-packs.mjs 的实际产出逐一对齐
export interface PackIndex {
  format: 'lm-review-pack-index-v1';
  grade: number;
  packVersion: string;
  defaultEdition: string;
  /** order 是教材章节序，用于 §7「今日队列补齐顺序」 */
  chapters: { label: string; href: string; term: '上' | '下'; order: number[] }[];
  /** 分片不是文件名数组，而是带张数的对象；shardInfo.file 才是要 fetch 的路径 */
  shards: { file: string; count: number }[];
}

// Leitner 盒位
export type Box = 1 | 2 | 3 | 4 | 5;

// 调度记录（schedules 表）
export interface Schedule {
  cardKey: string;
  box: Box;
  dueAt: number;        // 时间戳 ms
  lapses: number;       // 忘记次数
  lastReview: number;   // 上次复习时间戳
}

// 复习记录（reviews 表，append-only 历史流）
// 表用 autoIncrement 主键，因此同一 cardKey 可以有多条记录；
// 不要给这个对象加唯一 id 字段，主键由 IndexedDB 生成。
export interface Review {
  cardKey: string;
  timestamp: number;
  rating: 'forgot' | 'remembered' | 'easy';
  boxBefore: Box;
  boxAfter: Box;
}

// 自评等级
export type Rating = 'forgot' | 'remembered' | 'easy';

// 用户设置
export interface Settings {
  dailyTarget: number;      // 每日目标，默认 20
  showPriorConcepts: boolean; // 是否显示前置概念提示
}

// 导出格式
export interface ExportData {
  format: 'lm-review-export-v1';
  exportedAt: string;
  packVersion: string;
  schedules: Schedule[];
  customCards: CustomCardRecord[];
  settings: Settings;
}

// 队列中的卡片（带上下文）
export interface QueueCard {
  card: Card;
  isNew: boolean;           // 是否首次出现
  priorConcepts?: string[]; // 建议先复习的前置概念
}
