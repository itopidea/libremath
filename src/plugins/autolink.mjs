/**
 * rehype 构建期概念内链（Dev Spec v3 §5.5）：
 * 读取 src/data/concepts.yaml 的 name/aliases（仅 slug 非空的已建页面），
 * 把正文中未链接的术语文本替换为 <a class="kc-autolink">。
 *
 * 规则：
 *  - 每页 ≤ 8 条；长词优先匹配（「算术平方根」先于「平方根」）
 *  - 跳过标题、code/pre、已有 a、KaTeX 输出（.katex / annotation）
 *  - 跳过指向当前页自身的术语
 *  - 单字汉字术语只在独立出现时加链，避免「对角线」「比较」被切开
 *  - 概念条目可写 autolinkName: false，保留词条但不对 name 自动加链
 *  - 一个术语被多条条目认领时：它是谁的 name 就链向谁，其余别名按 YAML 行序先到先得，
 *    并在构建时汇总告警（不再由行序静默决定 name 与别名的胜负）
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

const HAN_RE = /[\u4e00-\u9fff]/;

function isLoneHan(s) {
  return [...s].length === 1 && HAN_RE.test(s);
}

let cache = null;

/**
 * 术语 → 目标页面。装配分两遍：先登记各条目的 name，再用别名填空。
 * 这样同一术语的目标由「谁是这个词的主人」决定，而不是由 YAML 行序决定
 * （旧实现单遍 set()，后写覆盖前写，「正弦定理」被 /def/ping-mian-xiang-liang
 * 的别名抢走过，链到向量页而不是定理页）。
 * 仍存歧义的（多个别名认领同一无主词）保留先到先得，并汇总告警提示作者定性。
 */
function loadTerms() {
  if (cache) return cache;
  const raw = fs.readFileSync(
    path.join(process.cwd(), 'src/data/concepts.yaml'),
    'utf8',
  );
  const list = (yaml.load(raw) ?? []).filter(
    (c) => c.slug && c.type, // 页面未创建：不加链，避免死链
  );
  const byName = new Map();
  const claimants = new Map(); // term -> Set<href>
  const claim = (term, href) => {
    if (!claimants.has(term)) claimants.set(term, new Set());
    claimants.get(term).add(href);
    if (!byName.has(term)) byName.set(term, href); // 先到先得
  };
  for (const c of list) {
    const href = `/${c.type}/${c.slug}`;
    if (c.autolinkName !== false) claim(c.name, href);
  }
  for (const c of list) {
    const href = `/${c.type}/${c.slug}`;
    for (const alias of c.aliases ?? []) claim(alias, href);
  }
  const ambiguous = [...claimants].filter(([, set]) => set.size > 1);
  if (ambiguous.length) {
    console.warn(
      `[autolink] ${ambiguous.length} 个术语被多条概念条目认领，目标按「name 优先 → 别名先到先得」确定。` +
        `若判错，请把该词从多余的条目里摘掉别名，或给想让它让位的条目写 autolinkName: false：`,
    );
    for (const [term, set] of ambiguous.slice(0, 10)) {
      console.warn(`  · ${term} → ${[...set].join(' / ')}`);
    }
    if (ambiguous.length > 10) console.warn(`  · …其余 ${ambiguous.length - 10} 个`);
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
        const href = byName.get(match[0]);
        if (!href || href === selfHref) continue;
        if (isLoneHan(match[0])) {
          const prev = node.value[match.index - 1] ?? '';
          const next = node.value[match.index + match[0].length] ?? '';
          if (HAN_RE.test(prev) || HAN_RE.test(next)) continue;
        }
        if (match.index > last) {
          pieces.push({ type: 'text', value: node.value.slice(last, match.index) });
        }
        pieces.push({
          type: 'element',
          tagName: 'a',
          properties: { href, className: ['kc-autolink'] },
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
