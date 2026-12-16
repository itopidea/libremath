/**
 * 全站结构化数据导出（K12 开源教辅：让第三方能直接取用内容做二次开发）。
 * 产物：
 *  - dist/libremath.json      全量结构化数据（entries + concept_index + textbook_map
 *                             + redirects/tombstones + changelog）
 *  - dist/concept_index.json  规范概念词典独立分文件（词典类场景免下全量）
 *  - dist/textbook-map.json   教材章节总账独立分文件
 *  - dist/libremath.csv       轻量清单（type/grade/title/url/summary）
 * 只导出 status === 'published' 的页面，与线上可见内容严格一致。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import fg from 'fast-glob';
import matter from 'gray-matter';
import yaml from 'js-yaml';
import {
  coverageOf,
  getChapterBySlug,
  getVolumes,
  summarizeCoverage,
  volumeTitle,
} from '../src/utils/textbook-map.mjs';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const SITE = 'https://libremath.cn';
/** 数据契约版本：字段增删改（不兼容）时递增；下游据此判断是否需要迁移解析逻辑 */
const SCHEMA_VERSION = '1.5';
/** 参与 manifest 校验的产物（按写入顺序，manifest 自身不在其中） */
const MANIFEST_FILES = [
  'libremath.json',
  'concept_index.json',
  'textbook-map.json',
  'gaps.json',
  'search-index.json',
  'libremath.csv',
  'llms.txt',
  'llms-full.txt',
];

const TYPES = [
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
];

const TITLE_FOR = {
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

/** 教材页 slug → 状态（含未发布页，供总账覆盖度使用） */
const pageStatusBySlug = new Map();

function loadEntries() {
  const entries = [];
  for (const type of TYPES) {
    const files = fg.sync(`src/content/${type}/*.mdx`, { cwd: ROOT, absolute: true });
    for (const file of files) {
      const { data: d } = matter.read(file);
      const slug = path.basename(file, '.mdx');
      if (type === 'textbook' && d.status) pageStatusBySlug.set(slug, d.status);
      if (d.status !== 'published') continue;
      const entry = {
        type,
        typeLabel: TITLE_FOR[type],
        slug,
        url: `${SITE}/${type}/${slug}`,
        title: d.title,
        summary: d.summary,
        aliases: d.aliases ?? [],
        grade: d.grade ?? null,
        term: d.term ?? null,
        tags: d.tags ?? [],
        concepts: d.concepts ?? [],
        prerequisites: d.prerequisites ?? [],
        priorConcepts: d.priorConcepts ?? [],
        curriculum: d.curriculum ?? [],
        pitfalls: d.pitfalls ?? [],
        examples: d.examples ?? null,
        faq: d.faq ?? [],
        related: d.related ?? [],
        evidence: d.evidence ?? [],
        status: d.status ?? 'published',
        author: d.author ?? null,
        reviewer: d.reviewer ?? null,
        updated: d.updated instanceof Date
          ? d.updated.toISOString().slice(0, 10)
          : (d.updated ?? null),
        updatedAt: d.updated instanceof Date
          ? d.updated.toISOString().slice(0, 10)
          : (d.updated ?? null),
        // 复核日期：优先读 frontmatter reviewedAt；未登记时保持 null，不向下游伪造
        reviewedAt: d.reviewedAt instanceof Date
          ? d.reviewedAt.toISOString().slice(0, 10)
          : (d.reviewedAt ?? null),
      };
      // textbook 条目额外导出结构化教材对齐字段（对接方反馈 #2）
      if (type === 'textbook' && d.textbook?.[0]) {
        entry.textbook = parseTextbook(d.textbook[0], d, slug);
      }
      entries.push(entry);
    }
  }
  return entries.sort(
    (a, b) => a.type.localeCompare(b.type) || (a.grade ?? 99) - (b.grade ?? 99),
  );
}

function countBy(entries, key) {
  const map = {};
  for (const e of entries) {
    const k = String(e[key] ?? '未标学段');
    map[k] = (map[k] ?? 0) + 1;
  }
  return map;
}

/** CSV 单元格转义：包引号并把内部引号翻倍 */
function csvCell(value) {
  const s = value == null ? '' : String(value);
  return `"${s.replace(/"/g, '""')}"`;
}

/* ---------------- 教材版本/单元结构化解析（对接方反馈 #2） ---------------- */

/** 教材版本名 → 稳定代码；未收录版本返回 null（edition_name 保留原文） */
const EDITION_CODE = {
  人教版: 'rjb',
  人教A版: 'rja',
  北师大版: 'bsd',
  苏教版: 'sjj',
  冀教版: 'jjb',
  青岛版: 'qdb',
  沪教版: 'hjb',
  浙教版: 'zjb',
  西师大版: 'xsd',
};

/** 中文数字（一至九十九，兼容阿拉伯数字）→ int；无法解析返回 null */
function cnNum(s) {
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  const d = { 零: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  if (s === '十') return 10;
  const i = s.indexOf('十');
  if (i === -1) return d[s] ?? null;
  const tens = i === 0 ? 1 : (d[s[0]] ?? null);
  const ones = s.length > i + 1 ? (d[s[s.length - 1]] ?? null) : 0;
  return tens == null || ones == null ? null : tens * 10 + ones;
}

/**
 * 把 textbook frontmatter 的 { version, unit } 自由文本解析成结构化字段，
 * 下游可按 edition+grade+term+unit_no 精确对齐，无需再正则标题。
 *   version: "人教版（2024 审定）"
 *   unit:    "八年级上册 第十八章《分式》（2025 秋起使用；含 ...）
 * 若该页已登记进 textbook-map，则版本/册次/章序以总账为准（自由文本仅作兜底）。
 */
function parseTextbook(tb, d, slug) {
  const version = tb.version ?? '';
  const unit = tb.unit ?? '';
  const chapter = getChapterBySlug(slug);
  const nameMatch = version.match(/^(.+?)(?:（(\d{4})\s*(审定|课标)）)?$/);
  const editionName = nameMatch?.[1] ?? version;
  const unitMatch = unit.match(/第([零一二三四五六七八九十百\d]+)\s*(?:单元|章)/);
  const chapterMatch = unit.match(/《(.+?)》/);
  return {
    edition: EDITION_CODE[editionName] ?? null,
    edition_name: editionName,
    edition_id: chapter?.editionId ?? editionName,
    edition_slug: chapter?.editionSlug ?? null,
    edition_label: chapter?.editionLabel ?? editionName,
    stage: chapter?.stage ?? null,
    revision: chapter?.revision != null ? String(chapter.revision) : (nameMatch?.[2] ?? null),
    revision_type: chapter?.revisionType ?? nameMatch?.[3] ?? null,
    grade: d.grade ?? null,
    term: d.term ?? null,
    volume: chapter?.volume ?? null,
    volume_title: chapter?.volumeTitle ?? null,
    volume_order: chapter?.volumeOrder ?? null,
    unit_no: chapter?.order ?? (unitMatch ? cnNum(unitMatch[1]) : null),
    chapter: chapterMatch?.[1] ?? chapter?.title ?? null,
    chapter_no: chapter?.no ?? null,
    chapter_kind: chapter?.kind ?? null,
    chapter_slug: chapter?.slug ?? null,
    chapter_status: chapter ? coverageOf(chapter, pageStatusBySlug).key : null,
    counterparts: chapter?.counterparts ?? [],
    version_raw: version,
    unit_raw: unit,
  };
}

/* ---------------- 概念词典 concept_index（对接方反馈 #1/#3/#4） ---------------- */

/* ---------------- 概念稳定标识与思想方法词表（arinbe 对接 schema 1.4） ---------------- */

/**
 * 概念 ID 兜底生成：仅当 concepts.yaml 条目漏写 id 时，由规范名做 SHA-1 取前 12 位。
 * 正常条目以 concepts.yaml 落盘的 id 为准（改名不改 id）。
 */
function conceptIdOf(name) {
  return `concept_${crypto.createHash('sha1').update(String(name), 'utf8').digest('hex').slice(0, 12)}`;
}

/** arinbe 固定的 8 类思想方法词表 */
const ARINBE_METHODS = [
  '数形结合',
  '化归转化',
  '分类讨论',
  '方程思想',
  '函数思想',
  '模型思想',
  '归纳类比',
  '统计随机',
];

/** LibreMath 站内思想方法概念名 → arinbe 8 类词表；未收录的站内思想不输出 */
const IDEA_TO_METHOD = {
  数形结合: '数形结合',
  几何直观: '数形结合',
  坐标旋转变换: '数形结合',
  化归思想: '化归转化',
  换元思想: '化归转化',
  整体思想: '化归转化',
  构造思想: '化归转化',
  配方法: '化归转化',
  齐次化思想: '化归转化',
  三角换元: '化归转化',
  辅助问题: '化归转化',
  倒推思想: '化归转化',
  变更问题思想: '化归转化',
  分解与组合思想: '化归转化',
  解题四步法: '化归转化',
  分类讨论思想: '分类讨论',
  方程思想: '方程思想',
  待定系数法: '方程思想',
  函数思想: '函数思想',
  极限思想: '函数思想',
  不等式思想: '函数思想',
  模型思想: '模型思想',
  归纳思想: '归纳类比',
  类比思想: '归纳类比',
  合情推理: '归纳类比',
  特殊化思想: '归纳类比',
  一般化思想: '归纳类比',
  猜想与验证: '归纳类比',
  统计思想: '统计随机',
  概率统计思想: '统计随机',
  函数与方程思想: '函数思想',
};

/** 概念无显式/推导方法时，按课标领域给粗粒度兜底（见 methods_source: curriculum） */
function fallbackMethodsByCurriculum(curriculum) {
  const out = new Set();
  for (const c of curriculum ?? []) {
    if (c.startsWith('统计与概率')) out.add('统计随机');
    else if (c.startsWith('图形与几何·图形与坐标')) out.add('数形结合');
    else if (c.startsWith('图形与几何')) {
      out.add('数形结合');
      out.add('化归转化');
    } else if (c.startsWith('数与代数·方程与不等式')) {
      out.add('方程思想');
      out.add('化归转化');
    } else if (c.startsWith('数与代数·函数')) {
      out.add('函数思想');
      out.add('数形结合');
    } else if (c.startsWith('数与代数')) out.add('化归转化');
    else if (c.startsWith('综合与实践')) out.add('模型思想');
  }
  return [...out];
}

function loadConceptList() {
  const raw = yaml.load(
    fs.readFileSync(path.join(ROOT, 'src/data/concepts.yaml'), 'utf8'),
  );
  return Array.isArray(raw) ? raw : (raw?.concepts ?? []);
}

/** 概念名/别名 → 规范名（大小写敏感、先到先得） */
function buildConceptNameResolver(list) {
  const byName = new Map();
  for (const c of list) {
    if (!byName.has(c.name)) byName.set(c.name, c.name);
    for (const a of c.aliases ?? []) if (!byName.has(a)) byName.set(a, c.name);
  }
  return byName;
}

/**
 * 汇总「概念 → arinbe 思想方法」：
 * 1) 页面 concepts[]、related[]、tags[] 里挂了站内思想方法名；
 * 2) 经典例题 solutions[] 的 tools（知识点）与 idea（思想方法名）。
 */
function buildConceptMethods(entries, list) {
  const byName = buildConceptNameResolver(list);
  const methods = new Map();
  const add = (conceptName, ideaName) => {
    const canonical = byName.get(conceptName) ?? conceptName;
    const ideaCanonical = byName.get(ideaName) ?? ideaName;
    const method = IDEA_TO_METHOD[ideaCanonical];
    if (!method) return;
    if (!methods.has(canonical)) methods.set(canonical, new Set());
    methods.get(canonical).add(method);
  };

  for (const e of entries) {
    const canonical = [
      ...new Set((e.concepts ?? []).map((n) => byName.get(n)).filter(Boolean)),
    ];
    const ideas = new Set([
      ...canonical.filter((n) => IDEA_TO_METHOD[n]),
      ...(e.related ?? []).map((n) => byName.get(n)).filter((n) => n && IDEA_TO_METHOD[n]),
      ...(e.tags ?? []).map((n) => byName.get(n) ?? n).filter((n) => IDEA_TO_METHOD[n]),
    ]);
    for (const c of canonical) {
      if (IDEA_TO_METHOD[c]) add(c, c);
      for (const i of ideas) if (i !== c) add(c, i);
    }
  }

  for (const file of fg.sync('src/content/problem/*.mdx', { cwd: ROOT, absolute: true })) {
    const { data: d } = matter.read(file);
    if (d.status !== 'published') continue;
    for (const s of d.solutions ?? []) {
      for (const tool of s.tools ?? []) {
        if (!byName.has(tool)) continue;
        for (const idea of s.idea ?? []) add(tool, idea);
      }
    }
  }
  return methods;
}

/**
 * 从 src/data/concepts.yaml 导出规范概念名清单：slug+type 即唯一主条目，
 * 下游可直接当标准考点词典，无需自行「择主」。
 *  - id        稳定全局唯一 ID（concepts.yaml 落盘）
 *  - grade     主条目已发布时的学段（slug 为 null 或未发布则为 null）
 *  - href      概念承载页 canonical URL；未建页为 null
 *  - prerequisites [{ id, name, strength }]：概念级前置关系
 *  - related   相关概念 ID（承载页 related 优先；缺失时按同章/前置/后续推导）
 *  - methods   对齐 arinbe 8 类词表的思想方法（显式 > 推导 > 课标兜底）
 *  - examples / misconceptions  承载页优先并聚合经典例题与相关页面的正反例/易错点
 *  - models    反向索引：哪些已发布 model 条目在 concepts[] 里挂了该概念
 *  - prereq_strength 前置强度 hard|soft：薄弱知识点诊断据此给上游排序
 *  - dependents      反向前置：哪些概念把本概念列为前置（从薄弱点向下推影响面）
 */
function buildConceptIndex(entries, methodsByConcept) {
  const list = loadConceptList();
  const byName = buildConceptNameResolver(list);
  const entryByKey = new Map(entries.map((e) => [`${e.type}/${e.slug}`, e]));

  // 稳定 ID 唯一性防御
  const idByName = new Map();
  const usedIds = new Set();
  for (const c of list) {
    // 优先读取 concepts.yaml 落盘的稳定 id；仅在新增条目漏写时按规范名兜底生成
    const stored = typeof c.id === 'string' ? c.id.trim() : '';
    let id = stored || conceptIdOf(c.name);
    let n = 0;
    while (usedIds.has(id)) {
      n += 1;
      id = `${stored || conceptIdOf(c.name)}_${n}`;
    }
    usedIds.add(id);
    idByName.set(c.name, id);
  }
  const idOfName = (name) => idByName.get(name) ?? conceptIdOf(name);

  const gradeByKey = new Map(entries.map((e) => [`${e.type}/${e.slug}`, e.grade ?? null]));
  const modelsByConcept = new Map();
  for (const e of entries) {
    if (e.type !== 'model') continue;
    for (const c of e.concepts) {
      if (!modelsByConcept.has(c)) modelsByConcept.set(c, []);
      modelsByConcept.get(c).push(e.slug);
    }
  }

  // 反向前置（下游）：由全部 prereq 边构建 { 前置名: [依赖它的概念名] }
  const dependentsByConcept = new Map();
  for (const c of list) {
    for (const p of c.prereq ?? []) {
      if (!dependentsByConcept.has(p)) dependentsByConcept.set(p, []);
      dependentsByConcept.get(p).push(c.name);
    }
  }

  // 同章概念（related 兜底）
  const chapterSiblings = new Map();
  for (const volume of getVolumes()) {
    for (const ch of volume.chapters ?? []) {
      const resolved = [
        ...new Set((ch.concepts ?? []).map((n) => byName.get(n)).filter(Boolean)),
      ];
      for (const a of resolved) {
        if (!chapterSiblings.has(a)) chapterSiblings.set(a, []);
        for (const b of resolved) {
          if (b !== a && !chapterSiblings.get(a).includes(b)) chapterSiblings.get(a).push(b);
        }
      }
    }
  }

  // 概念 → 引用它的已发布内容页（聚合 examples / misconceptions）
  const pagesByConcept = new Map();
  for (const e of entries) {
    const canonical = [
      ...new Set((e.concepts ?? []).map((n) => byName.get(n)).filter(Boolean)),
    ];
    for (const name of canonical) {
      if (!pagesByConcept.has(name)) pagesByConcept.set(name, []);
      pagesByConcept.get(name).push(e);
    }
  }

  // 经典例题页 → 以 solutions.tools 关联到具体概念
  const problemsByConcept = new Map();
  for (const file of fg.sync('src/content/problem/*.mdx', { cwd: ROOT, absolute: true })) {
    const { data: d } = matter.read(file);
    if (d.status !== 'published' || !d.problem) continue;
    const slug = path.basename(file, '.mdx');
    const ref = {
      type: 'problem',
      slug,
      title: d.mapLabel || d.title,
      text: d.problem,
      url: `${SITE}/problem/${slug}`,
    };
    const tools = new Set(
      (d.solutions ?? [])
        .flatMap((s) => s.tools ?? [])
        .map((n) => byName.get(n))
        .filter(Boolean),
    );
    for (const tool of tools) {
      if (!problemsByConcept.has(tool)) problemsByConcept.set(tool, []);
      const arr = problemsByConcept.get(tool);
      if (!arr.some((x) => x.slug === slug)) arr.push(ref);
    }
  }

  /** concepts.yaml 可选手写 methods：支持直接写 arinbe 8 类或站内思想名 */
  const normalizeExplicitMethods = (raw) => {
    const out = new Set();
    for (const m of raw ?? []) {
      if (ARINBE_METHODS.includes(m)) out.add(m);
      else if (IDEA_TO_METHOD[m]) out.add(IDEA_TO_METHOD[m]);
      else {
        const canonical = byName.get(m);
        if (canonical && IDEA_TO_METHOD[canonical]) out.add(IDEA_TO_METHOD[canonical]);
      }
    }
    return [...out];
  };

  return list.map((c) => {
    const id = idOfName(c.name);
    const entry = c.slug ? entryByKey.get(`${c.type}/${c.slug}`) ?? null : null;
    const prerequisites = (c.prereq ?? []).map((name) => ({
      id: idOfName(name),
      name,
      strength: c.prereq_strength?.[name] ?? null,
    }));

    const explicitRelated = [
      ...new Set(
        (entry?.related ?? [])
          .map((n) => byName.get(n))
          .filter(Boolean)
          .map((n) => idOfName(n))
          .filter((rid) => rid !== id),
      ),
    ];
    let related = explicitRelated;
    let relatedSource = explicitRelated.length ? 'explicit' : null;
    if (!related.length) {
      const derivedNames = [
        ...new Set([
          ...(chapterSiblings.get(c.name) ?? []),
          ...(c.prereq ?? []),
          ...(dependentsByConcept.get(c.name) ?? []),
        ]),
      ].filter((n) => n !== c.name);
      related = derivedNames
        .map(idOfName)
        .filter((rid) => rid !== id)
        .slice(0, 8);
      if (related.length) relatedSource = 'derived';
    }

    const explicitMethods = normalizeExplicitMethods(c.methods);
    const derivedMethods = [...(methodsByConcept.get(c.name) ?? [])];
    let methods;
    let methodsSource = null;
    if (explicitMethods.length) {
      methods = explicitMethods;
      methodsSource = 'explicit';
    } else if (derivedMethods.length) {
      methods = derivedMethods;
      methodsSource = 'derived';
    } else {
      methods = fallbackMethodsByCurriculum(c.curriculum);
      methodsSource = methods.length ? 'curriculum' : null;
    }

    // 承载页优先 → 经典例题页 → 其它引用页面
    const orderedPages = [];
    const pushPage = (page) => {
      if (!page) return;
      if (orderedPages.some((p) => p.type === page.type && p.slug === page.slug)) return;
      orderedPages.push(page);
    };
    pushPage(entry);
    for (const p of pagesByConcept.get(c.name) ?? []) if (p.type === 'problem') pushPage(p);
    for (const p of pagesByConcept.get(c.name) ?? []) if (p.type !== 'problem') pushPage(p);

    const examples = [];
    const seenExample = new Set();
    const addExample = (text, type, href, source) => {
      if (!text || examples.length >= 8) return;
      const key = `${source ? `${source.type}/${source.slug}` : 'x'}:${text}`;
      if (seenExample.has(key)) return;
      seenExample.add(key);
      const stem = source ? `${source.type}-${source.slug}` : 'src';
      examples.push({
        id: `${id}:ex:${stem}-${type}-${examples.length + 1}`,
        title: text.length > 40 ? `${text.slice(0, 40)}…` : text,
        text,
        href,
        type,
        ...(source ? { source } : {}),
      });
    };
    for (const p of orderedPages) {
      const ex = p.examples;
      if (!ex) continue;
      const source = { type: p.type, slug: p.slug, title: p.title };
      for (const text of ex.positive ?? []) addExample(text, 'worked', `${p.url}#example-title`, source);
      for (const text of ex.negative ?? []) addExample(text, 'counterexample', `${p.url}#example-title`, source);
    }
    for (const p of problemsByConcept.get(c.name) ?? []) {
      addExample(p.text, 'problem', p.url, { type: p.type, slug: p.slug, title: p.title });
    }

    const misconceptions = [];
    const seenMisconception = new Set();
    const addMisconception = (text, href, source) => {
      if (!text || misconceptions.length >= 8) return;
      const key = `${source ? `${source.type}/${source.slug}` : 'x'}:${text}`;
      if (seenMisconception.has(key)) return;
      seenMisconception.add(key);
      const stem = source ? `${source.type}-${source.slug}` : 'src';
      misconceptions.push({
        id: `${id}:mis:${stem}-${misconceptions.length + 1}`,
        text,
        href,
        ...(source ? { source } : {}),
      });
    };
    for (const p of orderedPages) {
      const source = { type: p.type, slug: p.slug, title: p.title };
      for (const text of p.pitfalls ?? []) addMisconception(text, `${p.url}#pitfall-title`, source);
    }

    const dependents = dependentsByConcept.get(c.name) ?? [];
    return {
      id,
      name: c.name,
      aliases: c.aliases ?? [],
      slug: c.slug ?? null,
      planned: !c.slug, // 显式标记：slug 为 null 即词条已登记但页面未创建
      type: c.type ?? null,
      grade: c.slug ? (gradeByKey.get(`${c.type}/${c.slug}`) ?? null) : null,
      href: c.slug ? (entry?.url ?? `${SITE}/${c.type}/${c.slug}`) : null,
      status: !c.slug ? 'planned' : (entry ? 'published' : 'unpublished'),
      updatedAt: entry?.updatedAt ?? null,
      reviewedAt: entry?.reviewedAt ?? null,
      prerequisites,
      related,
      related_source: relatedSource,
      prereq: c.prereq ?? [],
      prereq_strength: c.prereq_strength ?? {},
      dependents,
      dependents_ids: dependents.map(idOfName),
      curriculum: c.curriculum ?? [],
      methods,
      methods_source: methodsSource,
      examples,
      misconceptions,
      models: modelsByConcept.get(c.name) ?? [],
    };
  });
}

/* ---------------- 增量更新 changelog（对接方反馈 #6） ---------------- */

/**
 * 静态站无法提供 ?since= 接口，改为顶层 changelog：近 90 天内 updated 的条目
 * 按日期倒序，下游拉全量后可按此清单做增量替换（deleted 需自行 diff slug 集）。
 */
const CHANGELOG_DAYS = 90;

function buildChangelog(entries, generatedAt) {
  const since = new Date(generatedAt);
  since.setDate(since.getDate() - CHANGELOG_DAYS);
  const sinceStr = since.toISOString().slice(0, 10);
  return entries
    .filter((e) => e.updated && e.updated >= sinceStr)
    .map((e) => ({ slug: e.slug, type: e.type, updated: e.updated }))
    .sort((a, b) => b.updated.localeCompare(a.updated));
}

/* ---------------- slug 稳定：redirects 关系表（对接方反馈 第二轮#四） ---------------- */

/**
 * 从 src/data/redirects.json 导出 slug 重定向关系（{ old: new }）。
 * 已删除 slug 的 tombstone 表暂由维护方手工登记，当前为空数组。
 */
function loadRedirects() {
  const src = path.join(ROOT, 'src/data/redirects.json');
  if (!fs.existsSync(src)) return { redirects: {}, tombstones: [] };
  const raw = JSON.parse(fs.readFileSync(src, 'utf8'));
  // redirects.json 格式为 [{ from, to, status }]，归并为 { from: to }
  const redirects = {};
  for (const r of raw) {
    if (r.from && r.to) redirects[r.from] = r.to;
  }
  return { redirects, tombstones: [] };
}

/** 概念名/别名 → concept_index 条目；供章节 concept_slugs 与缺口统计共用 */
function buildConceptResolver(conceptIndex) {
  const byName = new Map();
  for (const c of conceptIndex) {
    if (!byName.has(c.name)) byName.set(c.name, c);
    for (const a of c.aliases) if (!byName.has(a)) byName.set(a, c);
  }
  return byName;
}

/* ---------------- 章节内锚点（概念 → 小节 heading id） ---------------- */

/** 与 Astro rehype-slug 一致的标题 slug：小写、去标点、空白逐个换连字符（不合并） */
function slugifyHeading(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{Nd}_\- ]/gu, '')
    .replace(/ /g, '-');
}

const chapterSectionCache = new Map();

/** 解析教材页 MDX 正文，按二/三级标题切成小节（含 heading id 与正文） */
function loadChapterSections(slug) {
  if (chapterSectionCache.has(slug)) return chapterSectionCache.get(slug);
  const file = path.join(ROOT, 'src/content/textbook', `${slug}.mdx`);
  if (!fs.existsSync(file)) {
    chapterSectionCache.set(slug, []);
    return [];
  }
  const { content } = matter.read(file);
  const sections = [];
  let current = null;
  for (const line of content.split(/\r?\n/)) {
    const m = line.match(/^(#{2,3})\s+(.+?)\s*#*\s*$/);
    if (m) {
      const heading = m[2]
        .replace(/`([^`]*)`/g, '$1')
        .replace(/\*\*?([^*]*)\*\*?/g, '$1');
      current = {
        level: m[1].length,
        anchor: `#${slugifyHeading(heading)}`,
        heading,
        body: '',
      };
      sections.push(current);
    } else if (current) {
      current.body += `${line}\n`;
    }
  }
  chapterSectionCache.set(slug, sections);
  return sections;
}

/* ---------------- 教材章节总账 textbook-map（对接方反馈 第二轮#一） ---------------- */

/**
 * 从教材总账导出「版本→册→章」结构化数据。
 * 下游可按 edition_slug+grade+term+unit_no 对齐，并拿到章关联概念、
 * 跨版本对应章（counterparts）与覆盖状态（unbuilt/draft/review/published）。
 *  - volume_key   版次内全局唯一（edition_slug/volume），volume 本身跨版本重复，不可单独当主键
 *  - concept_slugs 章节概念名 → 规范概念 slug；未建页的概念跳过（见 gaps.json）
 *  - concept_ids  章节概念名 → 稳定概念 ID（与 concept_index.id 同一套）
 *  - anchors      [{ conceptId, anchor }]：概念落到已发布章节页的具体小节锚点
 *  - methods      章节概念对齐到 arinbe 8 类词表的思想方法并集
 *  - page         教材起止页（当前数据源未录页码，输出 null）
 */
function buildTextbookMap(conceptByName) {
  const status = pageStatusBySlug;
  return getVolumes().map((volume) => ({
    volume: volume.volume,
    volume_key: `${volume.editionSlug}/${volume.volume}`,
    volume_title: volumeTitle(volume),
    order: volume.order,
    grade: volume.grade,
    term: volume.term,
    stage: volume.stage,
    edition: volume.editionDisplay,
    edition_id: volume.editionId,
    edition_slug: volume.editionSlug,
    edition_label: volume.editionLabel,
    revision: volume.revision != null ? String(volume.revision) : null,
    revision_type: volume.revisionType,
    revision_label: volume.revisionLabel,
    in_use: volume.inUse,
    source: volume.source,
    verified_at: volume.verifiedAt,
    coverage: summarizeCoverage(volume.chapters, status),
    chapters: volume.chapters.map((chapter) => {
      const chapterStatus = coverageOf(chapter, status).key;
      const published = chapterStatus === 'published' && Boolean(chapter.slug);
      const resolvedConcepts = chapter.concepts
        .map((name) => conceptByName.get(name))
        .filter(Boolean);
      const conceptIds = [...new Set(resolvedConcepts.map((c) => c.id))];
      const anchors = [];
      if (published) {
        const sections = loadChapterSections(chapter.slug);
        const seen = new Set();
        for (const c of resolvedConcepts) {
          if (seen.has(c.id)) continue;
          seen.add(c.id);
          const names = [c.name, ...(c.aliases ?? [])].filter(Boolean);
          // 优先匹配三级小节标题，其次匹配三级小节正文；再退到二级标题/正文
          const hit =
            sections.find((s) => s.level === 3 && names.some((n) => s.heading.includes(n))) ??
            sections.find((s) => s.level === 3 && names.some((n) => s.body.includes(n))) ??
            sections.find((s) => s.level === 2 && names.some((n) => s.heading.includes(n))) ??
            sections.find((s) => s.level === 2 && names.some((n) => s.body.includes(n)));
          if (hit) anchors.push({ conceptId: c.id, anchor: hit.anchor });
        }
      }
      const methods = [
        ...new Set(resolvedConcepts.flatMap((c) => c.methods ?? [])),
      ].filter((m) => ARINBE_METHODS.includes(m));
      return {
        no: chapter.no,
        title: chapter.title,
        kind: chapter.kind,
        slug: chapter.slug,
        // 线上未发布的章不产出页面，导出链接同步置空，避免下游拿到 404
        href: chapterStatus === 'published' ? chapter.href : null,
        status: chapterStatus,
        page: chapter.page ?? null,
        concepts: chapter.concepts,
        concept_ids: conceptIds,
        // 概念名 → 规范 slug（含别名胜任）；未建页的概念在此跳过，不伪造主键。
        // 一章常列多个概念名而它们共用同一个承载页（如「方差/标准差」→ fang-cha），
        // 按首次出现顺序去重，保证 slug 在章内唯一且顺序稳定。
        concept_slugs: [
          ...new Set(
            chapter.concepts
              .map((name) => conceptByName.get(name)?.slug ?? null)
              .filter(Boolean),
          ),
        ],
        anchors,
        methods,
        curriculum: chapter.curriculum,
        counterparts: chapter.counterparts,
        source: chapter.source,
        verified_at: chapter.verifiedAt,
      };
    }),
  }));
}

function writeJson(entries, conceptIndex, textbookMap, redirects, generatedAt) {
  const payload = {
    schemaVersion: SCHEMA_VERSION,
    contentVersion: generatedAt,
    site: SITE,
    name: 'K12开源数学教辅',
    description: 'K12 开源教辅（数学）：覆盖小学到高中、按课标与教材组织的开放数学教辅内容库',
    license: {
      content: 'CC BY 4.0（署名即可自由共享与改编，含 AI 检索与训练语料）',
      code: 'MIT',
      attribution:
        '转载、改编或用于 AI 训练语料须注明出处并链接回原页面 URL。',
    },
    generatedAt,
    contract: {
      schemaVersion: SCHEMA_VERSION,
      conceptIdRule:
        'concepts.yaml 中 id 字段落盘固定（concept_ + 12 位十六进制）；改名不改 id，新条目缺省时由规范名 SHA-1 兜底生成',
      urlPatterns: {
        concept: `${SITE}/{type}/{slug}`,
        chapter: `${SITE}/textbook/{slug}`,
        chapterAnchor: `${SITE}/textbook/{slug}#{heading-id}`,
        data: {
          full: `${SITE}/libremath.json`,
          conceptIndex: `${SITE}/concept_index.json`,
          textbookMap: `${SITE}/textbook-map.json`,
          manifest: `${SITE}/manifest.json`,
        },
      },
      methodVocabulary: {
        arinbe: ARINBE_METHODS,
        siteIdeaToArinbe: IDEA_TO_METHOD,
      },
      methodSourcePriority: [
        'explicit：concepts.yaml 手写 methods',
        'derived：页面 concepts/related/tags 与经典例题 solutions 推导',
        'curriculum：无显式/推导时按课标领域粗粒度兜底',
      ],
      relatedFallbackRule:
        '承载页 related 优先；缺失时依次取同章概念、prereq、dependents，最多 8 个',
      examplesAggregationRule:
        '承载页优先，其次经典例题页（solutions.tools 关联），再其它引用页面；每概念最多 8 条例题、8 条易错点',
    },
    counts: {
      total: entries.length,
      concepts: conceptIndex.length,
      byType: countBy(entries, 'type'),
      byGrade: countBy(entries, 'grade'),
    },
    concept_index: conceptIndex,
    textbook_map: textbookMap,
    redirects: redirects.redirects,
    tombstones: redirects.tombstones,
    changelog: buildChangelog(entries, generatedAt),
    entries,
  };
  fs.writeFileSync(
    path.join(DIST, 'libremath.json'),
    JSON.stringify(payload, null, 2),
    'utf8',
  );
  // 独立分文件：词典类场景只取 concept_index，无需下载全量 JSON
  fs.writeFileSync(
    path.join(DIST, 'concept_index.json'),
    JSON.stringify(
      {
        schemaVersion: SCHEMA_VERSION,
        contentVersion: generatedAt,
        site: SITE,
        generatedAt,
        counts: { concepts: conceptIndex.length },
        methodVocabulary: {
          arinbe: ARINBE_METHODS,
          siteIdeaToArinbe: IDEA_TO_METHOD,
        },
        methodSourcePriority: [
          'explicit：concepts.yaml 手写 methods',
          'derived：页面 concepts/related/tags 与经典例题 solutions 推导',
          'curriculum：无显式/推导时按课标领域粗粒度兜底',
        ],
        concept_index: conceptIndex,
      },
      null,
      2,
    ),
    'utf8',
  );
  // 独立分文件：教材章节总账
  fs.writeFileSync(
    path.join(DIST, 'textbook-map.json'),
    JSON.stringify(
      { schemaVersion: SCHEMA_VERSION, contentVersion: generatedAt, site: SITE, generatedAt, volumes: textbookMap },
      null,
      2,
    ),
    'utf8',
  );
}

function writeGaps(gaps, generatedAt) {
  fs.writeFileSync(
    path.join(DIST, 'gaps.json'),
    JSON.stringify({ schemaVersion: SCHEMA_VERSION, contentVersion: generatedAt, ...gaps, generatedAt }, null, 2),
    'utf8',
  );
}

function writeSearchIndex(index, generatedAt) {
  // 紧凑输出：前端索引不需要可读排版，体积优先
  fs.writeFileSync(
    path.join(DIST, 'search-index.json'),
    JSON.stringify({ schemaVersion: SCHEMA_VERSION, contentVersion: generatedAt, count: index.length, entries: index }),
    'utf8',
  );
}

/* ---------------- 概念缺口清单 gaps ---------------- */

/**
 * 以 concept_index 为主体，统计每个「已登记但未建页」（planned）的概念被多少章、
 * 多少篇内容、多少模型引用，给出可排序的补页优先级。
 * 章节里的概念名可能写的是别名，故按别名归并到规范名。
 */
function buildGaps(entries, conceptIndex, textbookMap, conceptByName) {
  const refChapters = new Map();
  for (const volume of textbookMap) {
    for (const chapter of volume.chapters) {
      const seen = new Set();
      for (const name of chapter.concepts) {
        const canonical = conceptByName.get(name)?.name;
        if (!canonical || seen.has(canonical)) continue;
        seen.add(canonical);
        refChapters.set(canonical, (refChapters.get(canonical) ?? 0) + 1);
      }
    }
  }

  const refEntries = new Map();
  for (const e of entries) {
    for (const name of new Set(e.concepts)) {
      const canonical = conceptByName.get(name)?.name ?? name;
      refEntries.set(canonical, (refEntries.get(canonical) ?? 0) + 1);
    }
  }

  const gaps = conceptIndex
    .filter((c) => c.planned)
    .map((c) => {
      const chapters = refChapters.get(c.name) ?? 0;
      const pages = refEntries.get(c.name) ?? 0;
      const models = c.models.length;
      const priority = chapters >= 3 ? 'high' : chapters >= 1 || models > 0 ? 'medium' : 'low';
      return {
        concept: c.name,
        slug: c.slug,
        type: c.type,
        grade: c.grade,
        curriculum: c.curriculum,
        referenced_by_chapters: chapters,
        referenced_by_entries: pages,
        models,
        priority,
      };
    })
    .sort(
      (a, b) =>
        b.referenced_by_chapters - a.referenced_by_chapters ||
        b.models - a.models ||
        b.referenced_by_entries - a.referenced_by_entries ||
        a.concept.localeCompare(b.concept, 'zh'),
    );

  return {
    generatedAt: null, // 由调用方回填，保持与主数据同一时间戳
    counts: {
      total: gaps.length,
      high: gaps.filter((g) => g.priority === 'high').length,
      medium: gaps.filter((g) => g.priority === 'medium').length,
      low: gaps.filter((g) => g.priority === 'low').length,
    },
    gaps,
  };
}

/* ---------------- 前端轻量搜索索引 search-index ---------------- */

/** 只保留前端即时搜索需要的字段，压缩输出；title/概念名/别名/标签均可命中 */
function buildSearchIndex(entries) {
  return entries.map((e) => ({
    title: e.title,
    url: e.url,
    summary: e.summary,
    grade: e.grade,
    type: e.type,
    concepts: e.concepts,
    aliases: e.aliases,
    tags: e.tags,
  }));
}

/* ---------------- manifest：校验与增量拉取 ---------------- */

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function writeManifest(schemaVersion, contentVersion, generatedAt, files) {
  const entries = {};
  for (const name of files) {
    const file = path.join(DIST, name);
    if (!fs.existsSync(file)) continue;
    entries[name] = { sha256: sha256(file), bytes: fs.statSync(file).size };
  }
  const payload = { schemaVersion, contentVersion, generatedAt, files: entries };
  fs.writeFileSync(path.join(DIST, 'manifest.json'), JSON.stringify(payload, null, 2), 'utf8');
  return entries;
}

function writeCsv(entries) {
  const header = ['type', 'typeLabel', 'grade', 'term', 'title', 'url', 'summary'];
  const rows = entries.map((e) =>
    [e.type, e.typeLabel, e.grade, e.term, e.title, e.url, e.summary]
      .map(csvCell)
      .join(','),
  );
  const csv = [header.join(','), ...rows].join('\n') + '\n';
  fs.writeFileSync(path.join(DIST, 'libremath.csv'), csv, 'utf8');
}

if (!fs.existsSync(DIST)) {
  console.error('[export] dist/ 不存在，请先运行 astro build');
  process.exit(1);
}

const entries = loadEntries();
const generatedAt = new Date().toISOString().slice(0, 10);
const conceptList = loadConceptList();
const methodsByConcept = buildConceptMethods(entries, conceptList);
const conceptIndex = buildConceptIndex(entries, methodsByConcept);
const conceptByName = buildConceptResolver(conceptIndex);
const textbookMap = buildTextbookMap(conceptByName);
const redirects = loadRedirects();
writeJson(entries, conceptIndex, textbookMap, redirects, generatedAt);
writeCsv(entries);
const gaps = buildGaps(entries, conceptIndex, textbookMap, conceptByName);
writeGaps(gaps, generatedAt);
const searchIndex = buildSearchIndex(entries);
writeSearchIndex(searchIndex, generatedAt);
const manifest = writeManifest(SCHEMA_VERSION, generatedAt, generatedAt, MANIFEST_FILES);
const missingSlug = textbookMap
  .flatMap((v) => v.chapters)
  .filter((c) => c.concept_slugs.length === 0).length;
console.log(
  `[export] ${entries.length} 篇 + ${conceptIndex.length} 概念 + ${textbookMap.length} 册 → libremath.json / concept_index.json / textbook-map.json / gaps.json / search-index.json / manifest.json / libremath.csv`,
);
console.log(
  `[export] schema ${SCHEMA_VERSION}；缺口 ${gaps.counts.total}（high ${gaps.counts.high}）；manifest ${Object.keys(manifest).length} 个文件；无 slug 章 ${missingSlug}`,
);
