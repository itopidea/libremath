/**
 * 学段×年级核心节点白名单加载（GradeNetwork 数据源）。
 * 数据文件见 src/data/stage-core.yaml；单独成模块以便复用 resolve-links.mjs 同款的
 * js-yaml 无类型加载方式（.mjs 不参与 astro check 类型检查）。
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

/** @returns {Record<string, Record<string, Array<{name: string, label: string}>>>} */
export function loadStageCore() {
  return yaml.load(
    fs.readFileSync(path.join(process.cwd(), 'src/data/stage-core.yaml'), 'utf8'),
  );
}
