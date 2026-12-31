#!/usr/bin/env node
/**
 * fjq.org 动态演示目录契约校验（契约见 docs/fjq-data-requirements.md）。
 *
 * 读取本地缓存 src/data/fjq-demos.json，对照 concepts.yaml 与 textbook-map.yaml
 * 校验结构、稳定 id、概念/章节引用、8 类方法词表、封面与地址格式。
 * 硬错误退出 1；告警只提示不阻断。构建不联网。
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { FJQ_SCHEMA, FJQ_METHODS, loadLocalIndexes, validateFjqData } from './fjq-contract-lib.mjs';

const ROOT = process.cwd();
const FILE = path.join(ROOT, 'src/data/fjq-demos.json');

if (!fs.existsSync(FILE)) {
  console.error('[fjq] 缺少 src/data/fjq-demos.json，请先运行 pnpm sync:fjq');
  process.exit(1);
}

let data;
try {
  data = JSON.parse(fs.readFileSync(FILE, 'utf8'));
} catch (error) {
  console.error(`[fjq] src/data/fjq-demos.json 解析失败：${error.message}`);
  process.exit(1);
}

const indexes = loadLocalIndexes(ROOT);
const { errors, warnings, stats } = validateFjqData(data, indexes);

const pct = (value) => `${(value * 100).toFixed(1)}%`;
const typeSummary = [...stats.types.entries()]
  .map(([type, count]) => `${type} ${count}`)
  .join(' / ');

console.log(
  `[fjq] ${stats.published} 条演示（来源 ${stats.total}，过滤非 published ${stats.filtered}）；` +
    `类型：${typeSummary || '无'}；年级 ${stats.grades.size} 个`,
);
console.log(
  `[fjq] 概念引用 ${stats.conceptMatched}/${stats.conceptRefs}（${pct(stats.conceptHitRate)}，` +
    `primary ${stats.primaryMatched}/${stats.primaryRefs}）；` +
    `章节 ${stats.chapterMatched}/${stats.chapters}（${pct(stats.chapterHitRate)}）`,
);
console.log(
  `[fjq] 方法覆盖 ${stats.methodsCovered.size}/${FJQ_METHODS.length}；封面 ${stats.posters}/${stats.published}`,
);

if (warnings.length > 0) {
  console.log(`[fjq] 告警 ${warnings.length} 条：`);
  for (const warning of warnings.slice(0, 30)) console.log(`  ! ${warning}`);
  if (warnings.length > 30) console.log(`  ! …其余 ${warnings.length - 30} 条省略`);
}

if (errors.length > 0) {
  console.error(`[fjq] 契约校验失败（${errors.length} 条硬错误）：`);
  for (const error of errors.slice(0, 50)) console.error(`  ✗ ${error}`);
  if (errors.length > 50) console.error(`  ✗ …其余 ${errors.length - 50} 条省略`);
  process.exit(1);
}

if (data.schema !== FJQ_SCHEMA) {
  console.warn(`[fjq] 注意：schema=${data.schema}，当前校验器基准为 ${FJQ_SCHEMA}`);
}

console.log(`✓ fjq 契约校验通过（${stats.published} 条演示，${stats.conceptRefs} 条概念引用）`);
