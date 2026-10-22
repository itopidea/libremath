/**
 * rehype 插件：把正文「## 定义」标题段（该 h2 到下一个同级 h2 之间的全部节点）
 * 包进 <section class="kc-def-card">，定义卡片样式由 global.css 提供。
 * Dev Spec v3 §4.5：作者只写「## 定义」，不需要手写组件。
 *
 * 注意：必须在 rehype-slug 之后运行（标题 id 已生成），rehype-katex 之前/之后均可。
 */

/** @param {any} node */
function headingText(node) {
  return (node.children ?? [])
    .filter((c) => c.type === 'text')
    .map((c) => c.value)
    .join('')
    .trim();
}

/** @returns {(tree: any) => void} */
export function sectionCards() {
  return (tree) => {
    const children = tree.children ?? [];
    for (let i = 0; i < children.length; i++) {
      const node = children[i];
      if (node.type !== 'element' || node.tagName !== 'h2') continue;
      if (headingText(node) !== '定义') continue;

      let j = i + 1;
      while (
        j < children.length &&
        !(children[j].type === 'element' && children[j].tagName === 'h2')
      ) {
        j++;
      }

      const inner = children.splice(i, j - i);
      children.splice(i, 0, {
        type: 'element',
        tagName: 'section',
        properties: { className: ['kc-def-card'] },
        children: inner,
      });
      // splice 后该 section 占据位置 i，循环自增后从其后继续
    }
  };
}

export default sectionCards;
