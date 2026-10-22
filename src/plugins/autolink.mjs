/**
 * rehype 构建期概念内链（Dev Spec v3 §5.5）：
 * 读取 src/data/concepts.yaml 的 name/aliases（仅 slug 非空的已建页面），
 * 把正文中未链接的术语文本替换为 <a class="kc-autolink">。
 *
 * 规则：
 *  - 每页 ≤ 8 条；长词优先匹配（「算术平方根」先于「平方根」）
 *  - 跳过标题、code/pre、已有 a、KaTeX 输出（.katex / annotation）
 *  - 跳过指向当前页自身的术语
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const LIMIT = 8;
const SKIP_TAGS = new Set(['a', 'code', 'pre', 'annotation']);
const HEADING_RE = /^h[1-6]$/;

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

let cache = null;
function loadTerms() {
  if (cache) return cache;
  const raw = fs.readFileSync(
    path.join(process.cwd(), 'src/data/concepts.yaml'),
    'utf8',
  );
  const list = yaml.load(raw);
  const byName = new Map();
  for (const c of list) {
    if (!c.slug || !c.type) continue; // 页面未创建：不加链，避免死链
    const term = { name: c.name, href: `/${c.type}/${c.slug}` };
    byName.set(c.name, term);
    for (const alias of c.aliases ?? []) byName.set(alias, term);
  }
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  cache = {
    byName,
    pattern: new RegExp(names.map(escapeRegExp).join('|'), 'g'),
  };
  return cache;
}

function isProtected(node) {
  if (node.type !== 'element') return false;
  if (SKIP_TAGS.has(node.tagName) || HEADING_RE.test(node.tagName ?? '')) {
    return true;
  }
  const cls = node.properties?.className;
  return (
    Array.isArray(cls) &&
    cls.some((c) => typeof c === 'string' && c.includes('katex'))
  );
}

/** 从源文件路径推当前页 href，用于排除自链 */
function selfHrefFromFile(filePath) {
  if (!filePath) return '';
  const m = filePath.match(/src[\\/]content[\\/]([a-z]+)[\\/](.+?)\.mdx$/);
  return m ? `/${m[1]}/${m[2]}` : '';
}

/**
 * 递归遍历（手动维护祖先链）。
 * visitor 返回 true 表示跳过其子树。
 */
function walk(node, ancestors, visitor) {
  const skipChildren = visitor(node, ancestors);
  if (skipChildren || !Array.isArray(node.children)) return;
  const parent = node;
  for (let i = 0; i < parent.children.length; i++) {
    walk(parent.children[i], [...ancestors, node], visitor);
  }
}

export function autolink() {
  const { byName, pattern } = loadTerms();

  return (tree, file) => {
    const selfHref = selfHrefFromFile(file?.path);
    let count = 0;

    walk(tree, [], (node, ancestors) => {
      if (node.type === 'element' && isProtected(node)) return true; // 整棵子树跳过
      if (node.type !== 'text') return false;
      const parent = ancestors.at(-1);
      if (!parent || parent.type !== 'element') return false;
      if (count >= LIMIT || ancestors.some(isProtected)) return true;

      pattern.lastIndex = 0;
      if (!pattern.test(node.value)) return false;
      pattern.lastIndex = 0;

      const pieces = [];
      let last = 0;
      let added = 0;
      let match;
      while ((match = pattern.exec(node.value)) !== null) {
        if (count + added >= LIMIT) break;
        const term = byName.get(match[0]);
        if (!term || term.href === selfHref) continue;
        if (match.index > last) {
          pieces.push({ type: 'text', value: node.value.slice(last, match.index) });
        }
        pieces.push({
          type: 'element',
          tagName: 'a',
          properties: { href: term.href, className: ['kc-autolink'] },
          children: [{ type: 'text', value: match[0] }],
        });
        added++;
        last = match.index + match[0].length;
      }
      if (pieces.length === 0) return true;
      if (last < node.value.length) {
        pieces.push({ type: 'text', value: node.value.slice(last) });
      }
      const index = parent.children.indexOf(node);
      if (index === -1) return true;
      parent.children.splice(index, 1, ...pieces);
      count += added;
      return true; // 原 text 节点已被替换，不再进入其子树
    });

    if (count > 0 && process.env.LIBREMATH_DEBUG) {
      console.log(`[autolink] ${selfHref || file?.path || '?'}：${count} 条内链`);
    }
  };
}

export default autolink;
