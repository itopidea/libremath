/**
 * 教材总账共享读取层（Astro 页面 + Node 校验/导出脚本共用）。
 *
 * 兼容两种数据形态：
 *   - 旧版 volume 只有 edition 字符串 → 从 editions.yaml 反查 edition_id，从括号反查年份
 *   - 新版 volume 可显式写 edition_id / title / order / kind / counterparts
 *
 * 所有查询都返回按「版本 → 册次 → 章序」排好序的对象，调用方不再自行解析章号。
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const DATA_DIR = path.join(process.cwd(), 'src/data');

const GRADE_LABELS = {
  1: '一年级',
  2: '二年级',
  3: '三年级',
  4: '四年级',
  5: '五年级',
  6: '六年级',
  7: '七年级',
  8: '八年级',
  9: '九年级',
  10: '高一',
  11: '高二',
  12: '高三',
};

const VOLUME_TITLES = {
  yishang: '一年级上册',
  yixia: '一年级下册',
  ershang: '二年级上册',
  erxia: '二年级下册',
  sanshang: '三年级上册',
  sanxia: '三年级下册',
  sishang: '四年级上册',
  sixia: '四年级下册',
  wushang: '五年级上册',
  wuxia: '五年级下册',
  liushang: '六年级上册',
  liuxia: '六年级下册',
  qishang: '七年级上册',
  qixia: '七年级下册',
  bashang: '八年级上册',
  baxia: '八年级下册',
  jiushang: '九年级上册',
  jiuxia: '九年级下册',
  'bixiu-yi': '必修第一册',
  'bixiu-er': '必修第二册',
  'xuanbi-yi': '选择性必修第一册',
  'xuanbi-er': '选择性必修第二册',
  'xuanbi-san': '选择性必修第三册',
};

const PRIORITY_ORDER = { 最高: 0, 高: 1, 中: 2, 低: 3 };

export const COVERAGE = {
  unbuilt: { key: 'unbuilt', label: '未开始', rank: 0 },
  draft: { key: 'draft', label: '整理中', rank: 1 },
  review: { key: 'review', label: '审校中', rank: 2 },
  published: { key: 'published', label: '已上线', rank: 3 },
};

let editionsCache = null;
let mapCache = null;

/* ---------- 基础解析 ---------- */

// js-yaml 会把裸 YYYY-MM-DD 解析成 Date，展示前统一回转成日期文本
function normalizeDate(value) {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return String(value);
}

const CN_DIGIT = {
  零: 0,
  一: 1,
  二: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
};

export function cnNumberToInt(text) {
  const value = String(text ?? '').trim();
  if (!value) return 999;
  if (!value.includes('十')) return CN_DIGIT[value] ?? 999;
  const [tens, ones] = value.split('十');
  return (tens ? CN_DIGIT[tens] : 1) * 10 + (ones ? CN_DIGIT[ones] : 0);
}

/** 章号：阿拉伯数字 / 中文数字 / ☆ 过渡章；无法识别排到末尾 */
export function parseChapterOrder(no) {
  if (typeof no === 'number' && Number.isFinite(no)) return no;
  const text = String(no ?? '').trim();
  if (!text) return 999;
  if (/^[☆★*]/.test(text)) return 0;
  const arabic = text.match(/\d+/);
  if (arabic) return Number(arabic[0]);
  const chinese = text.match(/[零一二三四五六七八九十]+/);
  return chinese ? cnNumberToInt(chinese[0]) : 999;
}

function stageOfGrade(grade) {
  if (grade <= 6) return '小学';
  if (grade <= 9) return '初中';
  return '高中';
}

function baseEditionLabel(text) {
  return String(text ?? '')
    .replace(/[（(].*?[)）]\s*$/, '')
    .trim();
}

function parseRevision(text) {
  const matched = String(text ?? '').match(/[（(](\d{4})\s*(审定|课标)[)）]/);
  if (!matched) return { revision: null, revisionType: null, revisionLabel: '' };
  return {
    revision: Number(matched[1]),
    revisionType: matched[2],
    revisionLabel: `${matched[1]} ${matched[2]}`,
  };
}

function termOrder(term) {
  return term === '上' ? 0 : term === '下' ? 1 : 2;
}

export function gradeLabel(grade) {
  return GRADE_LABELS[grade] ?? `${grade} 年级`;
}

export function volumeTitle(volume) {
  return (
    volume.title ||
    VOLUME_TITLES[volume.volume] ||
    `${gradeLabel(volume.grade)}${volume.term ?? ''}册`
  );
}

export function formatChapterLabel(chapter) {
  const prefix = /^[☆★*]/.test(String(chapter.no ?? ''))
    ? ''
    : `第${chapter.no}${chapter.kind === 'unit' ? '单元' : '章'} `;
  return `${prefix}${chapter.title}`;
}

/* ---------- 版本字典 ---------- */

function loadEditionData() {
  if (editionsCache) return editionsCache;
  const raw = yaml.load(fs.readFileSync(path.join(DATA_DIR, 'editions.yaml'), 'utf8'));
  const list = (raw?.editions ?? []).map((edition, index) => {
    const base = baseEditionLabel(edition.id);
    return {
      ...edition,
      slug: edition.slug ?? '',
      label: base,
      // 优先级分层（最高→低），同层按字典顺序排，保证北师大版紧跟人教版
      sortOrder: (PRIORITY_ORDER[edition.priority] ?? 9) * 1000 + index,
    };
  });
  const byId = new Map();
  const bySlug = new Map();
  const byAlias = new Map();
  for (const edition of list) {
    byId.set(edition.id, edition);
    if (edition.slug) bySlug.set(edition.slug, edition);
    for (const alias of edition.alias ?? []) byAlias.set(alias, edition);
  }
  editionsCache = { meta: raw?.meta ?? {}, list, byId, bySlug, byAlias };
  return editionsCache;
}

/** 版本字典（含 slug，按优先级排序） */
export function getEditions() {
  return loadEditionData().list.slice().sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getEditionMeta(slugOrId) {
  const { bySlug, byId } = loadEditionData();
  return bySlug.get(slugOrId) ?? byId.get(slugOrId) ?? null;
}

function resolveEdition(display) {
  const { byId, byAlias, list } = loadEditionData();
  const base = baseEditionLabel(display);
  const direct = byId.get(base) ?? byAlias.get(base);
  if (direct) return direct;
  // 「人教A版」必须先于「人教版」命中
  return (
    list
      .slice()
      .sort((a, b) => b.id.length - a.id.length)
      .find((edition) => base.startsWith(edition.id)) ?? null
  );
}

/* ---------- 总账 ---------- */

function normalizeVolumes(raw) {
  const volumes = Array.isArray(raw) ? raw : (raw?.volumes ?? []);
  return volumes.map((volume) => {
    const edition = volume.edition_id
      ? getEditionMeta(volume.edition_id) ?? resolveEdition(volume.edition_id)
      : resolveEdition(volume.edition);
    const revision = parseRevision(volume.edition);
    const grade = Number(volume.grade);
    const stage = volume.stage ?? stageOfGrade(grade);
    const order = volume.order ?? grade * 2 + termOrder(volume.term);
    const editionSlug = edition?.slug ?? '';
    const editionId = edition?.id ?? baseEditionLabel(volume.edition);
    const editionLabel = edition?.label ?? baseEditionLabel(volume.edition);
    const editionOrder = edition?.sortOrder ?? 1e9;
    const key = `${editionSlug || 'unknown'}-${volume.volume}`;

    const chapters = (volume.chapters ?? []).map((chapter, index) => {
      const chapterOrder = chapter.order ?? parseChapterOrder(chapter.no);
      const kind = chapter.kind ?? (grade <= 6 ? 'unit' : 'chapter');
      const counterparts = (chapter.counterparts ?? [])
        .map((item) => (typeof item === 'string' ? item : item?.slug))
        .filter(Boolean);
      return {
        key: `${key}:${chapter.slug ?? `${chapterOrder}-${index + 1}`}`,
        editionId,
        editionSlug,
        editionLabel,
        editionOrder,
        editionDisplay: volume.edition,
        revision: revision.revision,
        revisionType: revision.revisionType,
        stage,
        grade,
        term: volume.term,
        volume: volume.volume,
        volumeKey: key,
        volumeTitle: '',
        volumeOrder: order,
        order: chapterOrder,
        index,
        no: chapter.no ?? null,
        title: chapter.title,
        kind,
        slug: chapter.slug ?? null,
        href: chapter.slug ? `/textbook/${chapter.slug}` : null,
        concepts: chapter.concepts ?? [],
        curriculum: chapter.curriculum ?? [],
        counterparts,
        source: chapter.source ?? null,
        verifiedAt: normalizeDate(chapter.verified_at),
        note: chapter.note ?? null,
      };
    });

    const normalized = {
      key,
      volume: volume.volume,
      title: volume.title ?? '',
      editionId,
      editionSlug,
      editionDisplay: volume.edition,
      editionLabel,
      editionOrder,
      revision: revision.revision,
      revisionType: revision.revisionType,
      revisionLabel: revision.revisionLabel,
      stage,
      grade,
      term: volume.term,
      inUse: volume.in_use ?? null,
      source: volume.source ?? null,
      verifiedAt: normalizeDate(volume.verified_at),
      order,
      chapters,
      totalChapters: chapters.length,
    };
    for (const chapter of chapters) chapter.volumeTitle = volumeTitle(normalized);
    return normalized;
  });
}

function loadMap() {
  if (mapCache) return mapCache;

  const raw = yaml.load(fs.readFileSync(path.join(DATA_DIR, 'textbook-map.yaml'), 'utf8'));
  const volumes = normalizeVolumes(raw).sort(
    (a, b) => a.editionOrder - b.editionOrder || a.order - b.order,
  );

  const volumeByKey = new Map();
  const volumesByEdition = new Map();
  const chapterBySlug = new Map();
  const chaptersByEdition = new Map();
  const chaptersByConcept = new Map();

  for (const volume of volumes) {
    volumeByKey.set(volume.key, volume);
    const editionVolumes = volumesByEdition.get(volume.editionSlug) ?? [];
    editionVolumes.push(volume);
    volumesByEdition.set(volume.editionSlug, editionVolumes);

    const editionChapters = chaptersByEdition.get(volume.editionSlug) ?? [];
    editionChapters.push(...volume.chapters);
    chaptersByEdition.set(volume.editionSlug, editionChapters);

    for (const chapter of volume.chapters) {
      if (chapter.slug) chapterBySlug.set(chapter.slug, chapter);
      for (const concept of chapter.concepts) {
        const refs = chaptersByConcept.get(concept) ?? [];
        refs.push(chapter);
        chaptersByConcept.set(concept, refs);
      }
    }
  }

  for (const chapters of chaptersByEdition.values()) {
    chapters.sort(
      (a, b) =>
        a.volumeOrder - b.volumeOrder || a.order - b.order || a.index - b.index,
    );
  }

  mapCache = {
    volumes,
    volumeByKey,
    volumesByEdition,
    chapterBySlug,
    chaptersByEdition,
    chaptersByConcept,
  };
  return mapCache;
}

/** 全部册次，按版本优先级 → 年级学期排序 */
export function getVolumes() {
  return loadMap().volumes.slice();
}

/** 某版本的册次（不含无 slug 的版本） */
export function getEditionVolumes(editionSlug) {
  return (loadMap().volumesByEdition.get(editionSlug) ?? []).slice();
}

/** 某版本全部章（跨册按册序 → 章序） */
export function getEditionChapters(editionSlug) {
  return (loadMap().chaptersByEdition.get(editionSlug) ?? []).slice();
}

export function getVolumeByKey(volumeKey) {
  return loadMap().volumeByKey.get(volumeKey) ?? null;
}

export function getChapterBySlug(slug) {
  return loadMap().chapterBySlug.get(slug) ?? null;
}

export function getChaptersByConcept(concept) {
  return (loadMap().chaptersByConcept.get(concept) ?? []).slice();
}

/** 版本内相邻的已建章节（默认跳过未建章，可传 include 过滤未上线页，避免生产构建死链） */
export function getChapterNeighbors(slug, include) {
  const chapter = getChapterBySlug(slug);
  if (!chapter) return { prev: null, next: null };
  const sequence = getEditionChapters(chapter.editionSlug).filter(
    (item) => item.slug && (!include || include(item)),
  );
  const index = sequence.findIndex((item) => item.slug === slug);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? sequence[index - 1] : null,
    next: index < sequence.length - 1 ? sequence[index + 1] : null,
  };
}

export function getCounterparts(chapter) {
  return (chapter?.counterparts ?? [])
    .map((slug) => getChapterBySlug(slug))
    .filter(Boolean);
}

/**
 * 版本按「学段 + 修订」分组：北师大版会得到义务教育 2024 / 高中 2019 两组。
 */
export function getEditionRevisions(editionSlug) {
  const groups = new Map();
  for (const volume of getEditionVolumes(editionSlug)) {
    const key = `${volume.stage}|${volume.revision ?? ''}|${volume.revisionType ?? ''}`;
    const group = groups.get(key) ?? {
      stage: volume.stage,
      revision: volume.revision,
      revisionType: volume.revisionType,
      revisionLabel: volume.revisionLabel,
      label: volume.revisionLabel || volume.stage,
      volumes: [],
    };
    group.volumes.push(volume);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/* ---------- 覆盖度 ---------- */

export function coverageOf(chapter, statusBySlug) {
  if (!chapter?.slug) return COVERAGE.unbuilt;
  const status =
    statusBySlug instanceof Map
      ? statusBySlug.get(chapter.slug)
      : statusBySlug?.[chapter.slug];
  if (status === 'published') return COVERAGE.published;
  if (status === 'review') return COVERAGE.review;
  if (status === 'draft') return COVERAGE.draft;
  // slug 已分配但页面尚未落盘：对外仍算整理中
  return COVERAGE.draft;
}

export function summarizeCoverage(chapters, statusBySlug) {
  const summary = {
    total: chapters.length,
    published: 0,
    review: 0,
    draft: 0,
    unbuilt: 0,
    launchedPercent: 0,
  };
  for (const chapter of chapters) {
    summary[coverageOf(chapter, statusBySlug).key] += 1;
  }
  summary.launchedPercent = summary.total
    ? Math.round((summary.published / summary.total) * 100)
    : 0;
  return summary;
}

/** 版本统计：册数、章数与各状态计数 */
export function editionStats(editionSlug, statusBySlug) {
  const volumes = getEditionVolumes(editionSlug);
  return {
    volumes: volumes.length,
    ...summarizeCoverage(
      volumes.flatMap((volume) => volume.chapters),
      statusBySlug,
    ),
  };
}

export function volumeStats(volume, statusBySlug) {
  return summarizeCoverage(volume?.chapters ?? [], statusBySlug);
}

/** 版本内相邻册次（用于册目录底部翻页） */
export function getAdjacentVolumes(volume) {
  const volumes = getEditionVolumes(volume?.editionSlug);
  const index = volumes.findIndex((item) => item.key === volume?.key);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? volumes[index - 1] : null,
    next: index < volumes.length - 1 ? volumes[index + 1] : null,
  };
}

/** 章节页眉/面包屑/跨版本对应章所需的展示数据 */
export function chapterContext(chapter) {
  if (!chapter) return null;
  return {
    editionId: chapter.editionId,
    editionLabel: chapter.editionLabel,
    editionDisplay: chapter.editionDisplay,
    editionSlug: chapter.editionSlug,
    editionHref: editionHref(chapter.editionSlug),
    revisionLabel: chapter.revisionLabel ?? '',
    volume: chapter.volume,
    volumeTitle: chapter.volumeTitle,
    volumeHref: volumeHref(chapter),
    chapterLabel: formatChapterLabel(chapter),
    grade: chapter.grade,
    term: chapter.term,
    counterparts: getCounterparts(chapter).map((counterpart) => ({
      slug: counterpart.slug,
      href: counterpart.href,
      label: formatChapterLabel(counterpart),
      editionLabel: counterpart.editionLabel,
      editionHref: editionHref(counterpart.editionSlug),
      volumeTitle: counterpart.volumeTitle,
    })),
  };
}

/** 总账中登记过的全部版本（含未开始，按字典优先级） */
export function getEditionSummaries(statusBySlug) {
  return getEditions()
    .filter((edition) => edition.slug)
    .map((edition) => ({
      ...edition,
      revisions: getEditionRevisions(edition.slug),
      stats: editionStats(edition.slug, statusBySlug),
    }))
    .filter((edition) => edition.stats.volumes > 0 || edition.status !== '未开始');
}

/** 路由 */
export function editionHref(editionSlug) {
  return `/textbook/edition/${editionSlug}/`;
}

export function volumeHref(volume) {
  return `/textbook/edition/${volume.editionSlug}/${volume.volume}/`;
}

export function chapterHref(chapter) {
  return chapter?.href ?? '';
}

/** 测试/脚本用：丢弃模块缓存后重新读盘 */
export function resetTextbookMapCache() {
  editionsCache = null;
  mapCache = null;
}
