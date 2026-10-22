/**
 * 教材位置反查：概念名 → 教材同步页。
 * 同一概念会命中多个版本，按版本分组展示；同版本最多保留 2 章，避免堆叠。
 */
import { getAllEntries } from './collections';
import { chapterOfUnit } from './grades';
import {
  formatChapterLabel,
  getChapterBySlug,
} from './textbook-map.mjs';

export interface TextbookRef {
  href: string;
  label: string;
  title: string;
  editionId: string;
  editionLabel: string;
  editionSlug: string;
  editionOrder: number;
  volumeTitle: string;
  volumeOrder: number;
  chapterOrder: number;
}

export interface TextbookRefGroup {
  editionId: string;
  editionLabel: string;
  editionSlug: string;
  editionOrder: number;
  refs: TextbookRef[];
}

interface TextbookEntry {
  id: string;
  data: {
    title: string;
    concepts?: string[];
    textbook?: { version?: string; unit: string }[];
  };
}

let cache: Map<string, TextbookRef[]> | null = null;

export async function getTextbookIndex(): Promise<Map<string, TextbookRef[]>> {
  if (import.meta.env.PROD && cache) return cache;

  const all = await getAllEntries();
  const index = new Map<string, TextbookRef[]>();

  for (const entry of all.textbook as unknown as TextbookEntry[]) {
    const chapter = getChapterBySlug(entry.id);
    const version = entry.data.textbook?.[0]?.version ?? '';
    const unit = entry.data.textbook?.[0]?.unit ?? '';
    const fallbackEdition = version.replace(/[（(].*?[)）]\s*$/, '').trim();

    const ref: TextbookRef = chapter
      ? {
          href: `/textbook/${entry.id}`,
          label: `${chapter.volumeTitle} · ${formatChapterLabel(chapter)}`,
          title: entry.data.title,
          editionId: chapter.editionId,
          editionLabel: chapter.editionLabel,
          editionSlug: chapter.editionSlug,
          editionOrder: chapter.editionOrder,
          volumeTitle: chapter.volumeTitle,
          volumeOrder: chapter.volumeOrder,
          chapterOrder: chapter.order,
        }
      : {
          href: `/textbook/${entry.id}`,
          label: unit.replace(/（.*$/, '').trim() || entry.data.title,
          title: entry.data.title,
          editionId: fallbackEdition || '未标注版本',
          editionLabel: fallbackEdition || '版本未标注',
          editionSlug: '',
          editionOrder: 99,
          volumeTitle: unit.replace(/（.*$/, '').trim() || '教材位置',
          volumeOrder: 99,
          chapterOrder: chapterOfUnit(unit),
        };

    for (const concept of entry.data.concepts ?? []) {
      const refs = index.get(concept) ?? [];
      if (!refs.some((item) => item.href === ref.href)) refs.push(ref);
      index.set(concept, refs);
    }
  }

  if (import.meta.env.PROD) cache = index;
  return index;
}

/**
 * 按页面 concepts 顺序取教材位置：第一个能命中的概念决定结果，
 * 再将命中的章节按版本分组（每版本最多 2 章）。
 */
export function findTextbookRefGroups(
  concepts: string[],
  index: Map<string, TextbookRef[]>,
  selfHref?: string,
): TextbookRefGroup[] {
  for (const concept of concepts) {
    const refs = (index.get(concept) ?? []).filter((ref) => ref.href !== selfHref);
    if (refs.length === 0) continue;

    const groups = new Map<string, TextbookRefGroup>();
    for (const ref of refs) {
      const key = ref.editionSlug || ref.editionId;
      const group = groups.get(key) ?? {
        editionId: ref.editionId,
        editionLabel: ref.editionLabel,
        editionSlug: ref.editionSlug,
        editionOrder: ref.editionOrder,
        refs: [],
      };
      if (group.refs.length < 2 && !group.refs.some((item) => item.href === ref.href)) {
        group.refs.push(ref);
      }
      groups.set(key, group);
    }

    return [...groups.values()]
      .filter((group) => group.refs.length > 0)
      .sort((a, b) => a.editionOrder - b.editionOrder || a.editionLabel.localeCompare(b.editionLabel, 'zh-Hans'))
      .map((group) => ({
        ...group,
        refs: group.refs.sort(
          (a, b) => a.volumeOrder - b.volumeOrder || a.chapterOrder - b.chapterOrder,
        ),
      }));
  }
  return [];
}
