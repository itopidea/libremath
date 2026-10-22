// scripts/rename-vs-slugs.mjs
// 把 vs-XXX 编号 slug 重命名为拼音 slug，并同步重命名文件与 frontmatter slug 字段
// 用法：node scripts/rename-vs-slugs.mjs
import fs from 'node:fs';
import path from 'node:path';
import { slugFromTitle } from './vs-slug.mjs';

const dir = path.resolve(process.cwd(), 'src/content/def');
const files = fs.readdirSync(dir).filter((f) => /^vs-\d{3}\.mdx$/.test(f)).sort();

if (files.length === 0) {
  console.log('未找到 vs-*.mdx 文件（可能已全部重命名）');
  process.exit(0);
}

// 第一遍：算出所有新 slug，检测冲突
const plan = [];
const used = new Map(); // slug -> title
let collisions = 0;

for (const f of files) {
  const fp = path.join(dir, f);
  const text = fs.readFileSync(fp, 'utf8');
  const m = text.match(/^title: (.+)$/m);
  if (!m) {
    console.error(`跳过（无 title）：${f}`);
    continue;
  }
  const title = m[1].trim();
  let slug = slugFromTitle(title);
  if (!slug) {
    console.error(`跳过（slug 为空）：${f} title=${title}`);
    continue;
  }
  // 冲突处理：追加序号
  if (used.has(slug)) {
    collisions++;
    let n = 2;
    while (used.has(`${slug}-${n}`)) n++;
    slug = `${slug}-${n}`;
  }
  used.set(slug, title);
  plan.push({ file: fp, oldSlug: f.replace(/\.mdx$/, ''), slug, title });
}

// 第二遍：写 frontmatter + 改名
let ok = 0;
for (const p of plan) {
  const text = fs.readFileSync(p.file, 'utf8');
  const updated = text.replace(/^slug: .+$/m, `slug: ${p.slug}`);
  fs.writeFileSync(p.file, updated, 'utf8');
  const newPath = path.join(dir, `${p.slug}.mdx`);
  fs.renameSync(p.file, newPath);
  ok++;
  console.log(`${path.basename(p.file)} → ${p.slug}.mdx  （${p.title}）`);
}

console.log(`\n完成：${ok}/${files.length} 条重命名，冲突追加序号 ${collisions} 条`);
