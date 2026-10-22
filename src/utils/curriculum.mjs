/**
 * 课标字典工具（页面与校验脚本共用）。
 * 数据源：src/data/taxonomy.yaml
 *   义务教育 s1-s4（1-9 年级）依据《义务教育数学课程标准（2022年版）》
 *   高中 s5（10-12 年级）依据《普通高中数学课程标准（2017年版2020年修订）》
 * Dev Spec v3 §14.2 / §8.1 规则 14。
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

// dev / build / 校验脚本均从项目根启动，用 cwd 定位可避免 SSR 产物中 import.meta.url 漂移
const dataPath = path.join(process.cwd(), 'src/data/taxonomy.yaml');

/** @typedef {{ id: string, name: string, themes: Record<string, string[]> }} Domain */

/** 载入并缓存 taxonomy.yaml */
let cache = null;
export function loadTaxonomy() {
  if (cache) return cache;
  const raw = fs.readFileSync(dataPath, 'utf8');
  cache = /** @type {any} */ (yaml.load(raw));
  return cache;
}

/**
 * 合法 curriculum 值 → 所属学段集合。
 * - 有主题：值形如「数与代数·数与式」，值 → Set<stageId>
 * - 综合与实践（无主题）：值为领域名，学段为 null（跨学段，不做一致性检查）
 * @returns {Map<string, Set<string> | null>}
 */
export function valueStageMap(taxonomy = loadTaxonomy()) {
  const map = new Map();
  for (const domain of taxonomy.domains) {
    const stageKeys = Object.keys(domain.themes ?? {});
    if (stageKeys.length === 0) {
      map.set(domain.name, null);
      continue;
    }
    for (const [stage, themes] of Object.entries(domain.themes)) {
      for (const theme of themes) {
        const value = `${domain.name}·${theme}`;
        if (!map.has(value)) map.set(value, new Set());
        map.get(value).add(stage);
      }
    }
  }
  return map;
}

/** 全部合法值（含「综合与实践」领域名） */
export function validValues(taxonomy = loadTaxonomy()) {
  return new Set(valueStageMap(taxonomy).keys());
}

/** 2011 版等禁用主题名 */
export function forbiddenValues(taxonomy = loadTaxonomy()) {
  return /** @type {string[]} */ (taxonomy.curriculum_values?.forbid ?? []);
}

/**
 * @param {number} grade 1-12（六三制；10-12 为高中）
 * @returns {string} s1-s5
 */
export function gradeToStage(grade, taxonomy = loadTaxonomy()) {
  const map = taxonomy.curriculum_values.grade_stage_map;
  const stage = map[String(grade)];
  if (!stage) throw new Error(`非法年级：${grade}`);
  return stage;
}

/**
 * 校验一个内容页的 curriculum 字段。
 * @param {{ grade?: number, curriculum?: string[] }} entry
 * @returns {{ errors: string[], warnings: string[] }}
 */
export function validateCurriculum(entry, taxonomy = loadTaxonomy()) {
  const errors = [];
  const warnings = [];
  const values = entry.curriculum ?? [];
  const stageMap = valueStageMap(taxonomy);
  const forbidden = forbiddenValues(taxonomy);
  const pageStage = entry.grade ? gradeToStage(entry.grade, taxonomy) : null;

  for (const value of values) {
    // forbid 表登记的是主题名，内容页写的是「领域·主题」，两段都要试
    const themePart = value.includes('·') ? value.split('·').slice(1).join('·') : value;
    if (forbidden.includes(value) || forbidden.includes(themePart)) {
      errors.push(`curriculum「${value}」使用了 2011 版旧名「${themePart}」，2022 版已改名（见 forbid 表）`);
      continue;
    }
    if (!stageMap.has(value)) {
      errors.push(`curriculum「${value}」不在课标字典合法值全集内（只能是「领域·主题」两级）`);
      continue;
    }
    const stages = stageMap.get(value);
    if (pageStage && stages && !stages.has(pageStage)) {
      errors.push(
        `curriculum「${value}」属于学段 ${[...stages].join('/')}，与页面 grade=${entry.grade}（${pageStage}）不一致`,
      );
    }
  }
  return { errors, warnings };
}
