/** textbook-map.mjs 的类型声明（Astro/TS 页面共享） */

export interface EditionMeta {
  id: string;
  slug: string;
  publisher?: string;
  alias?: string[];
  regions?: string[];
  priority?: string;
  status?: string;
  note?: string;
  label: string;
  sortOrder: number;
}

export type CoverageKey = 'unbuilt' | 'draft' | 'review' | 'published';

export interface CoverageState {
  key: CoverageKey;
  label: string;
  rank: number;
}

export interface Chapter {
  key: string;
  editionId: string;
  editionSlug: string;
  editionLabel: string;
  editionOrder: number;
  editionDisplay: string;
  revision: number | null;
  revisionType: string | null;
  stage: string;
  grade: number;
  term: string;
  volume: string;
  volumeKey: string;
  volumeTitle: string;
  volumeOrder: number;
  order: number;
  index: number;
  no: string | number | null;
  title: string;
  kind: 'chapter' | 'unit';
  slug: string | null;
  href: string | null;
  concepts: string[];
  curriculum: string[];
  counterparts: string[];
  source: string | null;
  verifiedAt: string | null;
  note: string | null;
}

export interface Volume {
  key: string;
  volume: string;
  title: string;
  editionId: string;
  editionSlug: string;
  editionDisplay: string;
  editionLabel: string;
  editionOrder: number;
  revision: number | null;
  revisionType: string | null;
  revisionLabel: string;
  stage: string;
  grade: number;
  term: string;
  inUse: string | null;
  source: string | null;
  verifiedAt: string | null;
  order: number;
  chapters: Chapter[];
  totalChapters: number;
}

export interface EditionRevisionGroup {
  stage: string;
  revision: number | null;
  revisionType: string | null;
  revisionLabel: string;
  label: string;
  volumes: Volume[];
}

export interface CoverageSummary {
  total: number;
  published: number;
  review: number;
  draft: number;
  unbuilt: number;
  launchedPercent: number;
}

export interface EditionStats extends CoverageSummary {
  volumes: number;
}

export type StatusMap = Map<string, string> | Record<string, string> | null | undefined;

export interface ChapterContextData {
  editionId: string;
  editionLabel: string;
  editionDisplay: string;
  editionSlug: string;
  editionHref: string;
  revisionLabel: string;
  volume: string;
  volumeTitle: string;
  volumeHref: string;
  chapterLabel: string;
  grade: number;
  term: string;
  counterparts: {
    slug: string;
    href: string;
    label: string;
    editionLabel: string;
    editionHref: string;
    volumeTitle: string;
  }[];
}

export const COVERAGE: Record<CoverageKey, CoverageState>;

export function cnNumberToInt(text: string | number): number;
export function parseChapterOrder(no: unknown): number;
export function gradeLabel(grade: number): string;
export function volumeTitle(volume: Pick<Volume, 'title' | 'volume' | 'grade' | 'term'>): string;
export function formatChapterLabel(
  chapter: Pick<Chapter, 'no' | 'kind' | 'title'>,
): string;

export function getEditions(): EditionMeta[];
export function getEditionMeta(slugOrId: string): EditionMeta | null;
export function getVolumes(): Volume[];
export function getEditionVolumes(editionSlug: string): Volume[];
export function getEditionChapters(editionSlug: string): Chapter[];
export function getVolumeByKey(volumeKey: string): Volume | null;
export function getChapterBySlug(slug: string): Chapter | null;
export function getChaptersByConcept(concept: string): Chapter[];
export function getChapterNeighbors(
  slug: string,
  include?: (chapter: Chapter) => boolean,
): {
  prev: Chapter | null;
  next: Chapter | null;
};
export function getCounterparts(chapter: Chapter | null | undefined): Chapter[];
export function getEditionRevisions(editionSlug: string): EditionRevisionGroup[];

export function coverageOf(
  chapter: Chapter | null | undefined,
  statusBySlug?: StatusMap,
): CoverageState;
export function summarizeCoverage(
  chapters: Chapter[],
  statusBySlug?: StatusMap,
): CoverageSummary;
export function editionStats(
  editionSlug: string,
  statusBySlug?: StatusMap,
): EditionStats;
export function volumeStats(
  volume: Volume | null | undefined,
  statusBySlug?: StatusMap,
): CoverageSummary;
export function getAdjacentVolumes(volume: Volume | null | undefined): {
  prev: Volume | null;
  next: Volume | null;
};
export function chapterContext(chapter: Chapter | null | undefined): ChapterContextData | null;
export function getEditionSummaries(
  statusBySlug?: StatusMap,
): Array<
  EditionMeta & {
    revisions: EditionRevisionGroup[];
    stats: EditionStats;
  }
>;

export function editionHref(editionSlug: string): string;
export function volumeHref(volume: Pick<Volume, 'editionSlug' | 'volume'>): string;
export function chapterHref(chapter: Pick<Chapter, 'href'> | null | undefined): string;
export function resetTextbookMapCache(): void;
