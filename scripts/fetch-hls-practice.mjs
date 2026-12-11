#!/usr/bin/env node
/**
 * 从 HLS（好老师工作台）拉取章节配套自测题，生成构建期快照。
 *
 * 用法：
 *   HLS_API_KEY=hlsk_xxx node scripts/fetch-hls-practice.mjs
 *   HLS_API_KEY=hlsk_xxx node scripts/fetch-hls-practice.mjs --editions=冀教版
 *   HLS_API_KEY=hlsk_xxx node scripts/fetch-hls-practice.mjs --force
 *
 * 说明：
 * - Key 只从环境变量读取，不落盘；不要把 Key 写进仓库或前端。
 * - 只抓 catalog 中 ready=true 的章节，每章 5 题；单章失败不影响其它章。
 * - 输出 src/data/hls-practice.json，供 ChapterPractice 组件在构建期读取。
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const BASE = 'https://hls.cc/api/v1';
const OUT = path.resolve(process.cwd(), 'src/data/hls-practice.json');
const KEY = process.env.HLS_API_KEY;
const args = process.argv.slice(2);
const force = args.includes('--force');
const editionsArg = args.find((a) => a.startsWith('--editions='))?.split('=')[1];
const editions = editionsArg ? editionsArg.split(',').map((s) => s.trim()).filter(Boolean) : null;

if (!KEY) {
  console.error('缺少 HLS_API_KEY 环境变量。示例：HLS_API_KEY=hlsk_xxx node scripts/fetch-hls-practice.mjs');
  process.exit(1);
}

const headers = { 'X-API-Key': KEY, 'Content-Type': 'application/json' };

async function api(pathname, init = {}) {
  const res = await fetch(`${BASE}${pathname}`, { ...init, headers });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`${pathname} HTTP ${res.status} ${body.slice(0, 200)}`);
  }
  return res.json();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log('拉取教材目录…');
  const catalog = await api('/catalog');
  let volumes = catalog.editions.flatMap((e) => e.volumes.map((v) => ({ ...v, edition_id: e.edition_id })));
  if (editions) volumes = volumes.filter((v) => editions.includes(v.edition_id));

  const chapters = volumes.flatMap((v) =>
    v.chapters.filter((c) => c.ready).map((c) => ({ ...c, edition_id: v.edition_id })),
  );
  console.log(`待抓取：${chapters.length} 章（${editions ? editions.join('、') : '全部版本'}）`);

  const prev = existsSync(OUT) ? JSON.parse(await readFile(OUT, 'utf8')) : { chapters: {} };
  const out = {
    fetched_at: new Date().toISOString(),
    license: 'CC BY 4.0',
    attribution: '题目来源：HLS（https://hls.cc），依据 CC BY 4.0 授权提供。',
    math_delimiters: '$...$',
    chapters: force ? {} : { ...prev.chapters },
  };

  // batch 单次最多 50 章、200 题；每章 5 题 → 一次 40 章
  const chunkSize = 40;
  let ok = 0;
  let fail = 0;
  for (let i = 0; i < chapters.length; i += chunkSize) {
    const chunk = chapters.slice(i, i + chunkSize);
    const payload = { items: chunk.map((c) => ({ chapter_id: c.id, count: 5 })) };
    try {
      const data = await api('/questions/batch', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const groups = data.batches ?? data.items ?? data.results ?? data.chapters ?? [];
      const list = Array.isArray(groups) ? groups : Object.values(groups);
      for (const group of list) {
        const cid = group.chapter_id ?? group.id;
        if (group.error || !cid) {
          fail += 1;
          console.warn(`  ✗ ${cid ?? '未知章节'}：${group.error ?? '无返回'}`);
          continue;
        }
        const items = group.items ?? group.questions ?? [];
        out.chapters[cid] = { items, fetched_at: out.fetched_at };
        ok += 1;
      }
      console.log(`  批次 ${i / chunkSize + 1}：${list.length} 章`);
    } catch (err) {
      fail += chunk.length;
      console.error(`  批次 ${i / chunkSize + 1} 失败：${err.message}`);
    }
    await sleep(600);
  }

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, `${JSON.stringify(out, null, 2)}\n`, 'utf8');
  console.log(`完成：成功 ${ok} 章，失败 ${fail} 章 → ${OUT}`);
  console.log('提示：Key 未写入文件；刷新需重新设置 HLS_API_KEY。');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
