/**
 * 集合加载与分类元信息（6 个 [slug].astro 与分类索引页共用）。
 * 生产构建只取 published；dev 模式全部可见（Dev Spec v3 §5.1）。
 */
import { getCollection } from 'astro:content';

export const COLLECTION_TYPES = [
  'problem',
  'idea',
  'model',
  'application',
  'def',
  'theorem',
  'formula',
  'textbook',
  'story',
  'guide',
] as const;

export type CollectionType = (typeof COLLECTION_TYPES)[number];

export const COLLECTION_LABELS: Record<CollectionType, string> = {
  problem: '经典例题',
  idea: '思想方法',
  model: '数学模型',
  application: '生活应用',
  def: '概念辨析',
  theorem: '定理推导',
  formula: '公式速查',
  textbook: '教材同步',
  story: '数学故事',
  guide: '使用指南',
};

/**
 * 顶部导航：只放「学习主线」高频分类，按使用顺序排列
 * （教材同步 → 概念 → 定理 → 公式 → 思想 → 模型）。
 * 其余分类（例题/应用/故事/指南）放首页卡片与分类索引，避免顶栏拥挤。
 */
export const NAV_TYPES: CollectionType[] = [
  'textbook',
  'def',
  'theorem',
  'formula',
  'idea',
  'model',
];

/**
 * 首页内容分类的分组，按使用场景与频率排列：
 * 学习主线（高频）→ 应用拓展（中频）→ 兴趣阅读（低频）→ 站点帮助。
 *
 * `extraLinks` 放不属于内容集合的站内工具入口：它不是某一类内容，
 * 而是把这些内容「用起来」的方式，所以按组挂在同一个网格里，
 * 不新增分类、也不进顶部导航。
 * `externalLinks` 放跳出本站的合作资源（新窗口打开），与站内工具同网格展示。
 */
export const CATEGORY_GROUPS: {
  label: string;
  hint: string;
  types: CollectionType[];
  extraLinks?: { name: string; href: string; note: string }[];
  externalLinks?: { name: string; href: string; note: string; cta?: string }[];
}[] = [
  {
    label: '学习主线',
    hint: '按教材进度系统学习，学生日常高频使用',
    types: ['textbook', 'def', 'theorem', 'formula', 'idea', 'model'],
  },
  {
    label: '应用拓展',
    hint: '把数学用进真实问题，学以致用',
    types: ['problem', 'application'],
    extraLinks: [
      {
        name: '间隔复习',
        href: '/fuxi/',
        note: '把学过的概念和公式变成自测卡，按遗忘曲线安排今日队列',
      },
    ],
  },
  {
    label: '兴趣阅读',
    hint: '课余了解数学史与数学家故事',
    types: ['story'],
  },
  {
    label: '站点帮助',
    hint: '按角色查看本站使用方法',
    types: ['guide'],
    externalLinks: [
      {
        name: '好老师工作台',
        href: 'https://hls.cc/login?mode=register&ref=V9NNVJM8',
        note: '按章节出题、生成练习纸、建班级自动批改；注册链接已自动带入邀请码 V9NNVJM8',
        cta: '免费注册 ↗',
      },
      {
        name: '练习纸',
        href: 'https://www.worksheets.cn/?subject=math',
        note: '按知识点生成可打印的数学练习纸',
      },
      {
        name: '在线题库',
        href: 'https://club.libremath.cn/qbank.htm',
        note: '按年级、题型、知识点筛选，在线浏览 K12 数学题目',
      },
      {
        name: '家长锦囊',
        href: 'https://www.61star.com/',
        note: '给家长的陪伴与引导资源',
      },
      {
        name: '建议反馈',
        href: 'https://club.libremath.cn/forums.htm',
        note: '遇到问题或想参与内容共建',
        cta: '前往论坛 ↗',
      },
    ],
  },
];

const isVisible = ({ data }: { data: { status: string } }) =>
  import.meta.env.PROD ? data.status === 'published' : true;

// 构建期单进程渲染全部页面，模块级缓存让 300+ 页共享同一份结果；
// dev 模式不缓存，保证内容改动即改即见
let entriesCache: Record<CollectionType, unknown[]> | null = null;

/** 载入全部可见条目（getCollection 有构建期缓存，可在多页重复调用） */
export async function getAllEntries() {
  if (import.meta.env.PROD && entriesCache) {
    return entriesCache as ReturnType<typeof buildEntries>;
  }
  const result = buildEntries(
    await Promise.all(COLLECTION_TYPES.map((type) => getCollection(type, isVisible))),
  );
  if (import.meta.env.PROD) entriesCache = result as Record<CollectionType, unknown[]>;
  return result;
}

function buildEntries(lists: Awaited<ReturnType<typeof getCollection>>[]) {
  return Object.fromEntries(
    COLLECTION_TYPES.map((type, i) => [type, lists[i]]),
  ) as Record<CollectionType, Awaited<ReturnType<typeof getCollection>>>;
}

/**
 * 教材页 slug → status，不按发布状态过滤。
 * 版本页/册目录需要显示「审校中/整理中」，生产构建不能只拿到 published。
 */
export async function getTextbookStatusMap(): Promise<Map<string, string>> {
  const entries = await getCollection('textbook');
  return new Map(entries.map((entry) => [entry.id, entry.data.status]));
}

/** 只返回当前有可见条目的分类：首页卡片与顶部导航据此隐藏空入口 */
export function nonEmptyTypes(all: Record<CollectionType, { length: number }>) {
  return COLLECTION_TYPES.filter((type) => (all[type]?.length ?? 0) > 0);
}
