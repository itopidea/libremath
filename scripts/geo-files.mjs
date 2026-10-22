/**
 * 构建后 GEO 文件生成（Dev Spec v3 §5.7）。必须在 astro build 之后运行：
 *  - dist/llms.txt       只含 published 的页面索引，按 6 分类分节
 *  - dist/llms-full.txt  从【MDX 源文件】生成全文：保留 $...$ 公式源码，剥离 JSX 标签，
 *                        再把 frontmatter 结构化区块（前提/正反例/易错/FAQ）追加到文末；
 *                        每篇开头带 `<!-- SLUG: xxx -->` 分块标记，便于按 slug 精准切片
 *  - dist/_redirects     从 src/data/redirects.json 生成
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import fg from 'fast-glob';
import matter from 'gray-matter';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';
import remarkMath from 'remark-math';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const SITE = 'https://libremath.cn';

const TYPES = [
  ['problem', '一题多解'],
  ['idea', '思想方法'],
  ['model', '数学模型'],
  ['application', '生活应用'],
  ['def', '概念辨析'],
  ['theorem', '定理推导'],
  ['formula', '公式速查'],
  ['textbook', '教材同步'],
  ['story', '数学故事'],
  ['guide', '使用指南'],
];

const LICENSE_LINE =
  '本站内容采用 CC BY 4.0 许可，转载或用于 AI 训练语料须注明出处并链接回原页面。';

// remark-math 必须先于 mdx 解析，避免 $...$ 中的 LaTeX 花括号被当成 JSX 表达式
const processor = unified().use(remarkParse).use(remarkMath).use(remarkMdx);

/* ---------------- MDX AST → 纯文本（保留 LaTeX 源码） ---------------- */

function attrValue(node, name) {
  const attr = (node.attributes ?? []).find((a) => a.name === name);
  if (!attr) return '';
  if (typeof attr.value === 'string') return attr.value;
  return attr.value?.value ?? ''; // mdxJsxAttributeValueExpression
}

function inline(nodes) {
  return (nodes ?? [])
    .map((n) => inlineNode(n))
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

function inlineNode(node) {
  switch (node.type) {
    case 'text':
      return node.value;
    case 'emphasis':
    case 'strong':
    case 'delete':
      return inline(node.children);
    case 'inlineCode':
      return node.value;
    case 'link':
      return `${inline(node.children)}（${node.url}）`;
    case 'image':
      return node.alt ? `[图片：${node.alt}]` : '';
    case 'break':
      return '\n';
    case 'inlineMath':
      return `$${node.value}$`; // 还原定界符，保留 LaTeX 源码
    case 'mdxJsxTextElement':
      // <ClaimTag type="史实">史实</ClaimTag> → 保留 children 文本
      if (node.name === 'FormulaBlock') {
        return `$${attrValue(node, 'latex')}$`;
      }
      return inline(node.children);
    case 'mdxTextExpression':
    case 'mdxFlowExpression':
      return '';
    default:
      return inline(node.children ?? []);
  }
}

function blockNode(node, depth = 0) {
  const pad = '  '.repeat(depth);
  switch (node.type) {
    case 'heading':
      return `${'#'.repeat(node.depth)} ${inline(node.children)}`;
    case 'paragraph':
      return inline(node.children);
    case 'code':
      return node.value;
    case 'math':
      return `$$${node.value}$$`; // 块级公式还原定界符
    case 'blockquote':
      return node.children
        .map((c) => blockNode(c))
        .filter(Boolean)
        .map((t) => `> ${t}`)
        .join('\n');
    case 'list': {
      return node.children
        .map((item) => {
          const text = item.children
            .map((c) => blockNode(c, depth + 1))
            .filter(Boolean)
            .join('\n');
          const marker = node.ordered ? '1. ' : '- ';
          return `${pad}${marker}${text.replace(/^\s+/, '')}`;
        })
        .join('\n');
    }
    case 'listItem':
      return node.children.map((c) => blockNode(c, depth)).filter(Boolean).join(' ');
    case 'table':
      return node.children
        .map((row) =>
          (row.children ?? [])
            .map((cell) => inline(cell.children).replace(/\|/g, '｜'))
            .join(' | '),
        )
        .join('\n');
    case 'thematicBreak':
      return '---';
    case 'mdxJsxFlowElement':
      // 自闭合 <FormulaBlock latex="..." /> → 保留 LaTeX 源码
      if (node.name === 'FormulaBlock') {
        return `$$${attrValue(node, 'latex')}$$`;
      }
      return node.children.map((c) => blockNode(c, depth)).filter(Boolean).join('\n\n');
    case 'mdxjsEsm': // import / export 语句
    case 'mdxFlowExpression':
    case 'definition':
    case 'footnoteReference':
      return '';
    case 'html':
      return ''; // MDX 中的 HTML 注释/裸标签不进全文
    default:
      if (Array.isArray(node.children)) {
        return node.children.map((c) => blockNode(c, depth)).filter(Boolean).join('\n\n');
      }
      return '';
  }
}

function mdxToPlainText(body) {
  const tree = processor.parse(body);
  return tree.children
    .map((n) => blockNode(n))
    .filter((t) => t && t.trim())
    .join('\n\n');
}

/* ---------------- frontmatter 区块追加 ---------------- */

function structureBlocks(d, type) {
  const parts = [];
  if (d.prerequisites?.length) {
    parts.push(
      '### 适用前提与边界条件\n' + d.prerequisites.map((x, i) => `${i + 1}. ${x}`).join('\n'),
    );
  }
  if (d.examples?.positive?.length) {
    parts.push('### 正例\n' + d.examples.positive.map((x) => `- ${x}`).join('\n'));
  }
  if (d.examples?.negative?.length) {
    parts.push('### 反例\n' + d.examples.negative.map((x) => `- ${x}`).join('\n'));
  }
  if (d.pitfalls?.length) {
    parts.push('### 高频误解与考试易错\n' + d.pitfalls.map((x) => `- ${x}`).join('\n'));
  }
  if (type === 'story' && d.timeline?.length) {
    parts.push(
      '### 时间线\n' +
        d.timeline
          .map((t) => `- ${t.year}：${t.event}${t.claim ? `【${t.claim}】` : ''}`)
          .join('\n'),
    );
  }
  if (d.faq?.length) {
    parts.push(
      '### 常见问题\n' + d.faq.map((f) => `问：${f.q}\n答：${f.a}`).join('\n\n'),
    );
  }
  return parts.join('\n\n');
}

/* ---------------- 主流程 ---------------- */

function loadEntries() {
  const entries = [];
  for (const [type, label] of TYPES) {
    const files = fg.sync(`src/content/${type}/*.mdx`, { cwd: ROOT, absolute: true });
    for (const file of files) {
      const { data: d, content: body } = matter.read(file);
      if (d.status !== 'published') continue;
      const slug = path.basename(file, '.mdx');
      entries.push({ type, label, slug, d, body, href: `/${type}/${slug}` });
    }
  }
  entries.sort((a, b) => a.type.localeCompare(b.type) || (a.d.grade ?? 99) - (b.d.grade ?? 99));
  return entries;
}

function writeLlmsTxt(entries) {
  const lines = ['# libremath.cn', '', `> ${LICENSE_LINE}`, ''];
  for (const [type, label] of TYPES) {
    const group = entries.filter((e) => e.type === type);
    if (group.length === 0) continue;
    lines.push(`## ${label}`, '');
    for (const e of group) {
      lines.push(`- [${e.d.title}](${SITE}${e.href})：${e.d.summary}`);
    }
    lines.push('');
  }
  fs.writeFileSync(path.join(DIST, 'llms.txt'), lines.join('\n'), 'utf8');
}

function writeLlmsFull(entries) {
  const sep = '\n\n---\n\n';
  const docs = entries.map((e) => {
    const head = [
      `<!-- SLUG: ${e.slug} -->`, // 分块标记：下游按 slug 精准切片做 RAG
      `# [${e.label}] ${e.d.title}`,
      `URL: ${SITE}${e.href}`,
      e.d.grade ? `学段：${e.d.grade} 年级` : '',
      '',
      `摘要：${e.d.summary}`,
      '',
      mdxToPlainText(e.body),
      '',
      structureBlocks(e.d, e.type),
      e.d.evidence?.length
        ? `### 依据与出处\n${e.d.evidence.map((x) => `- ${x}`).join('\n')}`
        : '',
      e.d.sources?.length
        ? `### 史料出处\n${e.d.sources.map((x) => `- ${x}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
    return head;
  });
  // 头部版本标记：与 libremath.json 的 generatedAt 对齐，下游可校验「语料与条目库同版」
  // FORMAT 版本号：2 = 含 <!-- SLUG --> 分块标记的格式
  const generatedAt = new Date().toISOString().slice(0, 10);
  const header =
    `<!-- GENERATED: ${generatedAt} FORMAT: 2 -->\n` +
    `# libremath.cn 全站内容（机器可读全文）\n\n` +
    `> ${LICENSE_LINE}\n` +
    `> 公式保留 LaTeX 源码（$...$ / $$...$$）。\n` +
    `> 每篇开头带 \`<!-- SLUG: xxx -->\` 分块标记。`;
  fs.writeFileSync(
    path.join(DIST, 'llms-full.txt'),
    header + sep + docs.join(sep) + '\n',
    'utf8',
  );
}

function writeRedirects() {
  const src = path.join(ROOT, 'src/data/redirects.json');
  const map = JSON.parse(fs.readFileSync(src, 'utf8'));
  const lines = [
    '# 由 scripts/geo-files.mjs 从 src/data/redirects.json 生成，请勿手改',
    ...map.map((r) => `${r.from} ${r.to} ${r.status ?? 301}`),
  ];
  fs.writeFileSync(path.join(DIST, '_redirects'), lines.join('\n') + '\n', 'utf8');
}

const entries = loadEntries();
if (!fs.existsSync(DIST)) {
  console.error('[geo] dist/ 不存在，请先运行 astro build');
  process.exit(1);
}
writeLlmsTxt(entries);
writeLlmsFull(entries);
writeRedirects();
console.log(
  `[geo] ${entries.length} 篇 published → llms.txt / llms-full.txt / _redirects`,
);
