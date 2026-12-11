import katex from 'katex';

/** HTML 转义（非数学文本部分） */
function escapeHtml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * 渲染含 $...$ 的文本：行内数学用 KaTeX，其余 HTML 转义。
 * 用于 frontmatter 结构化字段（prerequisites/pitfalls/examples/faq），
 * 这些值不经过 rehype-katex，需在组件中手动渲染。
 */
export function renderMath(text) {
  if (!text) return '';
  if (!text.includes('$')) return escapeHtml(text);
  let result = '';
  let lastIndex = 0;
  const regex = /\$([^$]+)\$/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    result += escapeHtml(text.slice(lastIndex, match.index));
    try {
      result += katex.renderToString(match[1], {
        throwOnError: false,
        displayMode: false,
        strict: false,
      });
    } catch {
      result += escapeHtml(match[0]);
    }
    lastIndex = regex.lastIndex;
  }
  result += escapeHtml(text.slice(lastIndex));
  return result;
}

/** HLS 题干中的填空命令可能位于 $...$ 外，先补定界符再交给 KaTeX。 */
export function renderMathWithBlanks(text) {
  if (!text) return '';
  const normalized = text
    .split(/(\$[^$]+\$)/g)
    .map((part, index) => {
      if (index % 2 === 1) return part;
      return part
        .replace(/\\underline\{\\hspace\{[^{}]+\}\}/g, (match) => `$${match}$`)
        .replace(/\\blank\b/g, () => String.raw`$\underline{\hspace{2.5em}}$`);
    })
    .join('');
  return renderMath(normalized);
}

/** 渲染含 $$...$$ 的文本：块级公式 displayMode，其余走行内 renderMath */
function renderDisplayMath(s) {
  let result = '';
  let last = 0;
  const re = /\$\$([\s\S]+?)\$\$/g;
  let m;
  while ((m = re.exec(s)) !== null) {
    result += renderMath(s.slice(last, m.index));
    try {
      result += katex.renderToString(m[1].trim(), {
        throwOnError: false,
        displayMode: true,
        strict: false,
      });
    } catch {
      result += escapeHtml(m[0]);
    }
    last = re.lastIndex;
  }
  result += renderMath(s.slice(last));
  return result;
}

/**
 * 富文本渲染（frontmatter 中的解法推导等长文本）：
 * 空行分段；整段为 $$...$$ 时输出裸块级公式，否则包 <p> 并渲染行内/块级公式。
 */
export function renderMathRich(text) {
  if (!text) return '';
  const paras = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return paras
    .map((p) =>
      /^\$\$[\s\S]+\$\$$/.test(p)
        ? renderDisplayMath(p)
        : `<p>${renderDisplayMath(p)}</p>`,
    )
    .join('\n');
}
