#!/usr/bin/env node
/**
 * 从 fjq.org 同步动态演示目录到本地缓存（契约见 docs/fjq-data-requirements.md）。
 *
 * 用法：
 *   pnpm sync:fjq
 *   FJQ_DEMOS_URL=https://... pnpm sync:fjq
 *
 * 约定：
 * - 只抓取公开 JSON 目录，不抓整页 HTML/JS；
 * - 抓取后先按契约校验，硬错误或网络失败时保留旧缓存并退出 1；
 * - 成功才原子覆盖 src/data/fjq-demos.json；pnpm build 只读本地缓存，不调用本脚本。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { loadLocalIndexes, validateFjqData } from './fjq-contract-lib.mjs';

const ROOT = process.cwd();
const OUTPUT = path.join(ROOT, 'src/data/fjq-demos.json');
const SOURCE_URL = process.env.FJQ_DEMOS_URL || 'https://fjq.org/data/libremath-demos.json';

async function fetchCatalog() {
  let lastError;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const res = await fetch(SOURCE_URL, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      return res;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw lastError;
}

async function main() {
  console.log(`[sync-fjq] 拉取 ${SOURCE_URL}`);
  const res = await fetchCatalog();

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`JSON 解析失败：${error.message}`);
  }

  const indexes = loadLocalIndexes(ROOT);
  const { errors, warnings, stats } = validateFjqData(data, indexes);

  if (warnings.length > 0) {
    console.warn(`[sync-fjq] 告警 ${warnings.length} 条（不阻断写入）：`);
    for (const warning of warnings.slice(0, 20)) console.warn(`  ! ${warning}`);
    if (warnings.length > 20) console.warn(`  ! …其余 ${warnings.length - 20} 条省略`);
  }

  if (errors.length > 0) {
    console.error(`[sync-fjq] 校验失败（${errors.length} 条硬错误），保留旧缓存：`);
    for (const error of errors.slice(0, 30)) console.error(`  ✗ ${error}`);
    if (errors.length > 30) console.error(`  ✗ …其余 ${errors.length - 30} 条省略`);
    process.exitCode = 1;
    return;
  }

  const payload = JSON.stringify(data, null, 2) + '\n';
  const tmp = `${OUTPUT}.tmp`;
  await fs.writeFile(tmp, payload, 'utf8');
  await fs.rename(tmp, OUTPUT);

  console.log(
    `[sync-fjq] ${stats.published} 条演示（概念引用 ${stats.conceptRefs}，章节 ${stats.chapters}）` +
      ` → src/data/fjq-demos.json（${Buffer.byteLength(payload)} 字节）`,
  );
}

main().catch((error) => {
  const cause = error?.cause ? `（${error.cause.code || ''} ${error.cause.message || ''}）` : '';
  console.error(`[sync-fjq] 同步失败，保留旧缓存：${error.message}${cause}`);
  process.exitCode = 1;
});
