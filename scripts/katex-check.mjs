/**
 * scripts/katex-check.mjs —— 全站公式真实渲染检查（常驻门禁）
 *
 * 为什么需要它：KatexMath.astro 用 throwOnError: false 渲染，目的是防止单条坏公式
 * 把整个构建打挂，代价是**构建永远绿，错误全留给学生在页面上看到**（红字或裸源码）。
 * 2026-10-24 内容审查就是靠这个检查发现 2 处页面可见错误（\text{ 里套 $、未定义的 \Arg）
 * 与 2 处表格单元里 \| 被渲染成平行符 ‖ 的问题。
 *
 * 覆盖范围：src/content 各集合的 .mdx 正文 + frontmatter 全部字符串字段
 * （frontmatter 必须先 YAML 解析再取字符串，否则会把 "\\circ" 当字面量误判）。
 *
 * 用法：pnpm check:katex         （约 20 秒）
 *      node scripts/katex-check.mjs --quiet
 * 退出码：0 = 无缺陷；1 = 发现缺陷（逐条打印 file:line 与公式原文）
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import katex from 'katex';
import yaml from 'js-yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = path.join(ROOT, 'src/content');
const QUIET = process.argv.includes('--quiet');

/** 与 src/components/KatexMath.astro 保持一致的渲染参数 */
const KATEX_OPTS = { output: 'html', throwOnError: false, strict: false };

const defects = [];
let formulaCount = 0;
let pageCount = 0;
let suppressedWarnings = 0;

/**
 * KaTeX 对 CJK、① 、℃ 等字符会打「No character metrics」告警（strict:false 下仍会输出），
 * 全站有上千条，会把 CI 日志刷爆。默认吞掉这些告警，只保留渲染结果判定；--verbose 可原样打印。
 */
const VERBOSE = process.argv.includes('--verbose');
const realWarn = console.warn;
const realError = console.error;
function withQuietRender(fn) {
  if (VERBOSE) return fn();
  console.warn = (...a) => { suppressedWarnings++; };
  console.error = (...a) => { suppressedWarnings++; };
  try {
    return fn();
  } finally {
    console.warn = realWarn;
    console.error = realError;
  }
}

function lineOf(text, index) {
  return text.slice(0, index).split('\n').length;
}

function check(str, where, offsetLines) {
  if (typeof str !== 'string') return;
  for (const m of str.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g)) {
    const tex = (m[1] || m[2] || '').trim();
    if (tex.length < 2) continue;
    formulaCount++;
    const at = `${where}:${lineOf(str, m.index) + offsetLines}`;

    if (/\$/.test(tex)) {
      defects.push(`${at} 公式内残留 $，整段会被拆坏并漏出裸源码 —— ${tex.slice(0, 70)}`);
      continue;
    }
    let html = '';
    try {
      html = withQuietRender(() =>
        katex.renderToString(tex, { ...KATEX_OPTS, displayMode: Boolean(m[1]) })
      );
    } catch (e) {
      defects.push(`${at} KaTeX 抛错 ${e.message.slice(0, 60)} —— ${tex.slice(0, 60)}`);
      continue;
    }
    if (/katex-error|color:#cc0000|mathcolor="#cc0000"/.test(html)) {
      const macros = [...new Set([...tex.matchAll(/\\[A-Za-z]+/g)].map((x) => x[0]))];
      const suspect = macros.filter((c) => !KaTeX_KNOWN.test(c));
      defects.push(
        `${at} 渲染成红色错误文本 —— ${tex.slice(0, 60)}${suspect.length ? `（可疑命令 ${suspect.join(', ')}）` : ''}`
      );
    }
  }
}

/**
 * KaTeX 内置命令很多，这里只用来在报错时提示「可能是拼错的自定义宏」，
 * 不作为判定依据（判定以渲染输出的 katex-error 标记为准）。
 */
const KaTeX_KNOWN = /^\\(left|right|frac|dfrac|text|mathrm|mathbb|vec|overrightarrow|cdot|times|div|pm|mp|le|ge|ne|neq|approx|equiv|sim|propto|in|notin|subset|subseteq|supset|od|mathrm|operatorname|sum|prod|int|lim|to|rightarrow|Rightarrow|leftrightarrow|iff|angle|perp|parallel|parallelp|degree|circ|infty|partial|nabla|forall|exists|alpha|beta|gamma|delta|epsilon|varepsilon|zeta|eta|theta|vartheta|iota|kappa|lambda|mu|nu|xi|pi|rho|sigma|tau|upsilon|phi|varphi|chi|psi|omega|Gamma|Delta|Theta|Lambda|Xi|Pi|Sigma|Upsilon|Phi|Psi|Omega|quad|qquad|,|;|!|colon|mid|langle|rangle|lvert|rvert|vert|Vert|backslash|setminus|cup|cap|emptyset|varnothing|star|circ|bullet|diamond|oplus|ominus|otimes|odot|wedge|vee|neg|lnot|models|vdash|therefore|because|hat|bar|tilde|widehat|overline|underline|overrightarrow|binom|dbinom|begin|end|substack|cases|matrix|pmatrix|bmatrix|array|shortmid|not|cong|doteq|pmod|pmb|phantom|hphantom|vphantom|mathstrut|smash|raisebox|genfrac|Class|Value)\b/;

/** 递归收集 frontmatter 里的全部字符串 */
function walkValue(v, where) {
  if (typeof v === 'string') return check(v, where, 0);
  if (Array.isArray(v)) return v.forEach((x) => walkValue(x, where));
  if (v && typeof v === 'object') return Object.values(v).forEach((x) => walkValue(x, where));
}

for (const collection of fs.readdirSync(CONTENT)) {
  const dir = path.join(CONTENT, collection);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.mdx'))) {
    const src = fs.readFileSync(path.join(dir, file), 'utf8');
    pageCount++;
    const fence = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    const fmLines = fence ? fence[1].split('\n').length + 2 : 0;
    let data = {};
    if (fence) {
      try {
        data = yaml.load(fence[1]) || {};
      } catch (e) {
        defects.push(`${collection}/${file}:1 YAML frontmatter 解析失败 ${e.message.slice(0, 60)}`);
      }
    }
    for (const [key, value] of Object.entries(data)) {
      walkValue(value, `${collection}/${file}  [frontmatter ${key}]`);
    }
    const body = src.slice(fence ? fence[0].length : 0);
    check(body, `${collection}/${file}`, fmLines);
  }
}

const unique = [...new Set(defects)];
if (QUIET) process.exit(unique.length ? 1 : 0);

console.log(`[katex] 扫描 ${pageCount} 页、${formulaCount} 条公式`);
if (suppressedWarnings > 0) {
  console.log(`[katex] （已抑制 ${suppressedWarnings} 条 KaTeX 字体度量告警，加 --verbose 可原样查看）`);
}
if (unique.length === 0) {
  console.log('[katex] ✓ 无渲染缺陷');
} else {
  console.log(`[katex] ✗ 发现 ${unique.length} 处渲染缺陷（学生在页面上可见）：`);
  unique.forEach((d) => console.log('  • ' + d));
}
process.exit(unique.length ? 1 : 0);
