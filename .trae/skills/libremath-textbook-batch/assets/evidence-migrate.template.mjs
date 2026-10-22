/**
 * B 批次 evidence 章号批量迁移脚本模板（libremath-textbook-batch 技能资产）
 *
 * 用法：
 *   1. cp 本文件 /tmp/bN-evidence.mjs，按本批「旧章号→新章号/册」映射配置
 *   2. 章拆分时逐文件归属（见 CH29/CH30 模式）；同文件多条 evidence 用 pairs
 *   3. 每处替换断言【恰好命中 1 次】，命中 0/N 次都 throw，先修配置再跑
 *   4. 跑完务必执行文末「括号后缀去重」复检（原 evidence 带（定位）后缀时会重复）
 *   5. 迁移后 grep 旧章号残留 + 检查 term 字段 + 已发布页正文前瞻引用
 *
 * 注意：model 页 evidence 是单引号 YAML 字符串，替换串不含外层引号即可命中。
 */
import fs from 'node:fs';

const ROOT = '/home/itopidea/文档/libremath/src/content';
const FALL = '2026 秋起使用';   // 按本批启用学期改
const SPRING = '2027 春起使用';
const TODAY = '2026-10-06';     // 迁移执行日

const tasks = [];
/**
 * @param file 相对 content 根，如 'theorem/chui-jing-ding-li.mdx'
 * @param oldE 原 evidence 子串（不含外层引号）
 * @param newE 新 evidence 子串
 * @param pairs 额外精确替换对，如 concepts 挂靠、term、前瞻文字
 * @param touchDate 是否统一 updated（默认 true）
 */
const add = (file, oldE, newE, pairs = [], touchDate = true) =>
  tasks.push({ file, oldE, newE, pairs, touchDate });

// ============ 映射配置示例（按本批实际改） ============
// 整章平移（旧 22 → 新 26）
// const C26 = (dir, f) => add(`${dir}/${f}.mdx`,
//   '人教版（2024 审定）九年级上册 第二十二章《二次函数》',
//   `人教版（2024 审定）九年级上册 第二十六章《二次函数》（${FALL}）`);
// C26('def', 'er-ci-han-shu');

// 章拆分：同一旧章按内容归属到两个新章；extra 是定位后缀
// 原文已带（定位）后缀时，extra 传同名会重复——见下方去重步骤
// const C29 = (dir, f, extra) => add(`${dir}/${f}.mdx`,
//   '人教版（2024 审定）九年级上册 第二十四章《圆》',
//   `人教版（2024 审定）九年级上册 第二十九章《圆》（${FALL}${extra ? '；' + extra : ''}）`);
// C29('theorem', 'chui-jing-ding-li');
// C29('model', 'chui-jing-ding-li-moxing', '垂径定理');

// 跨章模型：一条默认映射 + pairs 追加第二处
// add('model/x.md', OLD26, NEW26, [
//   ['人教版（2024 审定）九年级下册 第二十七章《相似》',
//    `人教版（2024 审定）九年级下册 第三十一章《相似》（${SPRING}）`],
// ]);

// 挂靠补强 + term 随章移册（pairs 精确替换整行）
// add('def/gai-lv.mdx',
//   '人教版（2024 审定）九年级上册 第二十五章《概率初步》',
//   `人教版（2024 审定）九年级下册 第三十四章《随机事件的概率》（${SPRING}）`,
//   [
//     ['term: 上', 'term: 下'],
//     ['concepts: [概率]', 'concepts: [概率, 随机事件, 用列举法求概率]'],
//   ]);

// 相邻章旧错顺手修（如一元二次方程页误标 24 章 → 25 章）
// add('formula/qiu-gen-gong-shi.mdx',
//   '人教版（2024 审定）九年级上册 第二十四章《一元二次方程》',
//   `人教版（2024 审定）九年级上册 第二十五章《一元二次方程》（${FALL}）`);

// 已发布 textbook 页正文前瞻引用（不统一 updated）
// tasks.push({
//   file: 'textbook/renjiao-baxia-shu-ju-de-fen-xi.mdx', oldE: null, newE: null, touchDate: false,
//   pairs: [
//     ['a: 九年级《概率初步》；', 'a: 九下第三十四章《随机事件的概率》；'],
//     ['- **九年级《概率初步》**：', '- **九下第三十四章《随机事件的概率》**：'],
//   ],
// });
// ============ 配置区结束 ============

let touched = 0;
for (const t of tasks) {
  const fp = `${ROOT}/${t.file}`;
  let content = fs.readFileSync(fp, 'utf8');
  const subs = t.oldE ? [[t.oldE, t.newE]] : [];
  subs.push(...(t.pairs || []));
  for (const [oldStr, newStr] of subs) {
    const count = content.split(oldStr).length - 1;
    if (count !== 1) throw new Error(`${t.file}: 期望 1 处，实际 ${count} 处 → ${oldStr.slice(0, 50)}`);
    content = content.replace(oldStr, newStr);
  }
  // 括号后缀去重：（学期；定位）（定位） 或行尾 （学期；定位）定位
  const dedup = (c) =>
    c.replace(/（(2026 秋起使用|2027 春起使用)；([^）]+)）（\2）/g, '（$1；$2）')
     .replace(/（(2026 秋起使用|2027 春起使用)；([^）]+)）\2$/gm, '（$1；$2）');
  content = dedup(content);
  if (t.touchDate !== false) content = content.replace(/^updated: .*$/m, `updated: ${TODAY}`);
  fs.writeFileSync(fp, content);
  touched++;
}
console.log(`evidence 迁移完成：${touched} 个文件`);
console.log('迁移后手动复检：');
console.log('  1) grep 旧章号/旧章名残留（src 全目录，含正文前瞻引用）');
console.log('  2) grep "秋起使用；[^）]*）（|春起使用；[^）]*）（"（YAML 单引号结尾为误报）');
console.log('  3) 检查移册章相关页 term 字段');
