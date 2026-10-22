#!/usr/bin/env node
/**
 * 死链检查（Dev Spec v3 §8.2）：扫描 dist/ 内全部内部链接与同页锚点。
 * 不请求外网，保证 CI 稳定；外部 http(s) 链接只统计不校验。
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import fg from 'fast-glob';

const DIST = path.join(process.cwd(), 'dist');

if (!fs.existsSync(DIST)) {
  console.error('dist/ 不存在，请先运行 pnpm build');
  process.exit(1);
}

/** href → 应存在的磁盘文件（Astro 生成 directory/index.html） */
function resolveInternal(href) {
  const clean = href.split(/[?#]/)[0];
  if (clean === '') return null; // 纯锚点
  const rel = clean.replace(/^\/+/, '');
  const direct = path.join(DIST, rel);
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return direct;
  return path.join(DIST, rel, 'index.html');
}

const htmlFiles = fg.sync('**/*.html', { cwd: DIST, absolute: true });
const errors = [];
let checked = 0;
let external = 0;

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const pageIds = new Set(
    [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]),
  );

  for (const m of html.matchAll(/<a\b[^>]*\bhref="([^"]*)"/g)) {
    const href = m[1];
    if (!href || href.startsWith('mailto:') || href.startsWith('tel:')) continue;
    if (/^https?:\/\//.test(href)) {
      external++;
      continue;
    }
    checked++;

    const [pathPart, hash] = href.split('#');
    if (pathPart && !pathPart.endsWith('.xml')) {
      const target = resolveInternal(pathPart);
      if (!target || !fs.existsSync(target)) {
        errors.push(`${path.relative(DIST, file)} → ${href}（目标不存在）`);
        continue;
      }
      // 跨页锚点：目标页内 id 必须存在
      if (hash) {
        const targetHtml = fs.readFileSync(target, 'utf8');
        const ids = new Set(
          [...targetHtml.matchAll(/\sid="([^"]+)"/g)].map((x) => x[1]),
        );
        if (!ids.has(decodeURIComponent(hash))) {
          errors.push(`${path.relative(DIST, file)} → ${href}（锚点不存在）`);
        }
      }
    } else if (hash) {
      // 同页锚点
      if (!pageIds.has(decodeURIComponent(hash))) {
        errors.push(`${path.relative(DIST, file)} → #${hash}（同页锚点不存在）`);
      }
    }
  }
}

console.log(`检查 ${htmlFiles.length} 个 HTML：${checked} 条内链，${external} 条外链（未校验）`);
if (errors.length > 0) {
  for (const e of errors) console.log(`✗ ${e}`);
  console.log(`\n${errors.length} 条死链`);
  process.exit(1);
}
console.log('✓ 无死链');
