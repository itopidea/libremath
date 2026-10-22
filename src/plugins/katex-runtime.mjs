/**
 * rehype 构建期插件：把数学节点替换为 <KatexMath> 组件调用，
 * 将 KaTeX 渲染从 MDX transform 期推迟到页面渲染期（详见 KatexMath.astro 说明）。
 *
 * remark-math 经 remark-rehype 后的 hast 形状（实测）：
 *  - 行内 $...$  → <code class="language-math math-inline">TeX 源码</code>
 *  - 块级 $$...$$ → <pre><code class="language-math math-display">TeX 源码</code></pre>（class 在内部 code 上）
 *  - 代码围栏的 <pre> 不带 math-* class，不会误伤
 *
 * 每个含公式的文件注入一次 KatexMath 默认导入。
 */

const COMPONENT = 'KatexMath';
const IMPORT_SOURCE = '~/components/KatexMath.astro';
const IMPORT_VALUE = `import ${COMPONENT} from '${IMPORT_SOURCE}';`;

// 手写单条 default import 的 estree（避免引入 acorn 依赖）。
// mdxjsEsm 节点的 data.estree 会在 recmaJsxRewrite 作用域分析前合入 Program，
// 因此 KatexMath 能被识别为真实组件绑定，而非 MDX components 映射。
const importEstree = {
  type: 'Program',
  body: [
    {
      type: 'ImportDeclaration',
      specifiers: [
        {
          type: 'ImportDefaultSpecifier',
          local: { type: 'Identifier', name: COMPONENT },
        },
      ],
      source: { type: 'Literal', value: IMPORT_SOURCE },
    },
  ],
  sourceType: 'module',
};

/** 取元素下所有 text 节点拼接（数学节点内部无其他标签） */
function textOf(node) {
  let out = '';
  const walk = (n) => {
    if (n.type === 'text') {
      out += n.value;
    } else if (Array.isArray(n.children)) {
      n.children.forEach(walk);
    }
  };
  walk(node);
  return out;
}

function toInlineComponent(node, tex) {
  node.type = 'mdxJsxTextElement';
  node.name = COMPONENT;
  node.attributes = [{ type: 'mdxJsxAttribute', name: 'tex', value: tex }];
  node.children = [];
  delete node.tagName;
  delete node.properties;
}

function toBlockComponent(node, tex) {
  node.type = 'mdxJsxFlowElement';
  node.name = COMPONENT;
  node.attributes = [
    { type: 'mdxJsxAttribute', name: 'tex', value: tex },
    { type: 'mdxJsxAttribute', name: 'display', value: 'true' },
  ];
  node.children = [];
  delete node.tagName;
  delete node.properties;
}

export function katexRuntime() {
  return (tree) => {
    let used = false;

    const visit = (node) => {
      if (node.type === 'element' && node.tagName) {
        const cls = node.properties?.className ?? [];

        // 块级 display math。remark-rehype 实际产出
        // <pre><code class="language-math math-display">TeX</code></pre>（class 在内部 code 上）；
        // 兼容 <pre class="math-display">TeX 直挂 pre 下的旧形状。
        if (node.tagName === 'pre') {
          const innerCode = Array.isArray(node.children)
            ? node.children.find((c) => c.type === 'element' && c.tagName === 'code')
            : null;
          const innerCls = innerCode?.properties?.className ?? [];
          if (cls.includes('math-display') || innerCls.includes('math-display')) {
            used = true;
            toBlockComponent(node, textOf(node));
            return;
          }
        }

        // 行内：code.math-inline
        if (node.tagName === 'code' && cls.includes('math-inline')) {
          used = true;
          toInlineComponent(node, textOf(node));
          return;
        }
      }

      if (Array.isArray(node.children)) node.children.forEach(visit);
    };
    visit(tree);

    if (!used) return;

    // 解包：$$...$$ 独占段落时 hast 外层是 <p><pre class="math-display"></p>，
    // 替换后会变成 <p><KatexMath display/></p>，块级元素套 <p> 是非法 HTML，
    // 浏览器会强制拆段导致布局错位；此类段落直接用块组件替换。
    const unwrap = (node) => {
      if (!Array.isArray(node.children)) return;
      for (let i = 0; i < node.children.length; i++) {
        const child = node.children[i];
        unwrap(child);
        const only = child.children?.length === 1 ? child.children[0] : null;
        if (
          child.type === 'element' &&
          child.tagName === 'p' &&
          only?.type === 'mdxJsxFlowElement' &&
          only.name === COMPONENT
        ) {
          node.children[i] = only;
        }
      }
    };
    unwrap(tree);

    tree.children.unshift({
      type: 'mdxjsEsm',
      value: IMPORT_VALUE,
      data: { estree: importEstree },
    });
  };
}

export default katexRuntime;
