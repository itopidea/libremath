#!/usr/bin/env node
/**
 * 单页 HTML 体积报告（Dev Spec v3 §8.3）。
 * 阈值 80KB（KaTeX 渲染 HTML 计入，pagefind 索引不计）；超阈值仅警告，不阻断。
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import fg from 'fast-glob';

const DIST = path.join(process.cwd(), 'dist');
const LIMIT_KB = 80;

if (!fs.existsSync(DIST)) {
  console.error('dist/ 不存在，请先运行 pnpm build');
  process.exit(1);
}

const rows = fg
  .sync('**/*.html', { cwd: DIST, absolute: true })
  .map((file) => ({
    file: path.relative(DIST, file),
    kb: fs.statSync(file).size / 1024,
  }))
  .sort((a, b) => b.kb - a.kb);

console.log('\n单页 HTML 体积（降序）');
console.log('─'.repeat(60));
let warned = 0;
for (const r of rows) {
  const over = r.kb > LIMIT_KB;
  if (over) warned++;
  console.log(
    `${over ? '△' : ' '} ${String(r.kb.toFixed(1)).padStart(7)} KB  ${r.file}`,
  );
}
console.log('─'.repeat(60));
if (warned > 0) {
  console.log(`△ ${warned} 个页面超过 ${LIMIT_KB}KB（警告，不阻断构建）\n`);
} else {
  console.log(`✓ 全部页面低于 ${LIMIT_KB}KB\n`);
}
