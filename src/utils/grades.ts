/** 年级元信息：义务教育 1-9 年级 + 高中 10-12（高一/高二/高三） */

export interface GradeMeta {
  grade: number;
  label: string;
  stage: '小学' | '初中' | '高中';
}

export const GRADES: GradeMeta[] = [
  { grade: 1, label: '一年级', stage: '小学' },
  { grade: 2, label: '二年级', stage: '小学' },
  { grade: 3, label: '三年级', stage: '小学' },
  { grade: 4, label: '四年级', stage: '小学' },
  { grade: 5, label: '五年级', stage: '小学' },
  { grade: 6, label: '六年级', stage: '小学' },
  { grade: 7, label: '七年级', stage: '初中' },
  { grade: 8, label: '八年级', stage: '初中' },
  { grade: 9, label: '九年级', stage: '初中' },
  { grade: 10, label: '高一', stage: '高中' },
  { grade: 11, label: '高二', stage: '高中' },
  { grade: 12, label: '高三', stage: '高中' },
];

export const GRADE_STAGES: { label: GradeMeta['stage']; grades: number[] }[] = [
  { label: '小学', grades: [1, 2, 3, 4, 5, 6] },
  { label: '初中', grades: [7, 8, 9] },
  { label: '高中', grades: [10, 11, 12] },
];

export function gradeMeta(grade: number): GradeMeta {
  return GRADES.find((g) => g.grade === grade) ?? { grade, label: `${grade} 年级`, stage: '小学' };
}

const CN_DIGIT: Record<string, number> = {
  零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9,
};

/** 把「十一」「二十三」这类章号转成整数；无法识别时返回 999 排到末尾 */
export function cnNumberToInt(text: string): number {
  if (!text.includes('十')) return CN_DIGIT[text] ?? 999;
  const [tens, ones] = text.split('十');
  return (tens ? CN_DIGIT[tens] : 1) * 10 + (ones ? CN_DIGIT[ones] : 0);
}

/** 从 textbook.unit（如「八年级下册 第二十章《勾股定理》（…）」）取章号用于排序 */
export function chapterOfUnit(unit?: string): number {
  if (!unit) return 999;
  const matched = unit.match(/第([零一二三四五六七八九十百\d]+)\s*(?:单元|章)/);
  if (!matched) return 999;
  const raw = matched[1];
  if (/^\d+$/.test(raw)) return Number(raw);
  return cnNumberToInt(raw);
}

export interface NeighborEntry {
  id: string;
  data: {
    title: string;
    grade?: number;
    term?: '上' | '下';
    textbook?: { unit: string }[];
  };
}

const termOrder = (term?: string) => (term === '上' ? 0 : term === '下' ? 1 : 2);

/** 学习顺序：册次 → 教材章号（textbook）→ 标题 */
export function sortForLearning<T extends NeighborEntry>(entries: T[], isTextbook = false): T[] {
  return entries.slice().sort((a, b) => {
    const byTerm = termOrder(a.data.term) - termOrder(b.data.term);
    if (byTerm !== 0) return byTerm;
    if (isTextbook) {
      const byChapter =
        chapterOfUnit(a.data.textbook?.[0]?.unit) - chapterOfUnit(b.data.textbook?.[0]?.unit);
      if (byChapter !== 0) return byChapter;
    }
    return a.data.title.localeCompare(b.data.title, 'zh-Hans');
  });
}

/** 同集合相邻页（上一篇 / 下一篇） */
export function findNeighbors<T extends NeighborEntry>(
  entries: T[],
  currentId: string,
  isTextbook = false,
): { prev: T | null; next: T | null } {
  const sorted = sortForLearning(entries, isTextbook);
  const index = sorted.findIndex((entry) => entry.id === currentId);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? sorted[index - 1] : null,
    next: index < sorted.length - 1 ? sorted[index + 1] : null,
  };
}

