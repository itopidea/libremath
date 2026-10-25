#!/usr/bin/env node
/**
 * Entropy 跨页概念检查（K03 前置概念无页面、K09 别名歧义、K12 页面未挂概念）。
 * 全量审计后与 .entropy-baseline.json 比指纹，只阻断本次新增的 blocker/major。
 * 内容只在本地临时 SQLite 中处理，不上传、不写生产库。
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fg from 'fast-glob';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_FILE = path.join(ROOT, 'dist', 'libremath.json');
const SEVERITY_RANK = { blocker: 0, major: 1, minor: 2, info: 3 };
const BLOCKING = new Set(['blocker', 'major']);
const SOURCE_PATTERNS = [
  'src/content/**/*.mdx',
  'src/data/**/*.{yaml,yml,json}',
  'src/utils/textbook-map.mjs',
];

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  usage();
  process.exit(0);
}

try {
  process.exit(await main());
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`\n[entropy-ci] 失败：${message}`);
  process.exit(2);
}

async function main() {
  const jsonOutput = Boolean(args.json);
  const strict = Boolean(args.strict);
  const updateBaseline = Boolean(args['update-baseline']);
  const entropyRoot = path.resolve(
    ROOT,
    stringArg(args['entropy-root']) || process.env.ENTROPY_ROOT || '../entropy',
  );
  const php = stringArg(args.php) || process.env.ENTROPY_PHP || 'php';
  const baselinePath = path.resolve(ROOT, stringArg(args.baseline) || '.entropy-baseline.json');

  assertEntropy(entropyRoot, php, jsonOutput);
  ensureDist({ build: !args['no-build'], silent: jsonOutput });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'libremath-entropy-'));
  try {
    const env = {
      ...process.env,
      ENTROPY_DB: path.join(tmpDir, 'entropy.sqlite'),
      ENTROPY_REPORTS_DIR: path.join(tmpDir, 'reports'),
      LIBREMATH_ROOT: ROOT,
    };

    // 临时库每次都是全新文件，Entropy 要求显式迁移后才能导入。
    log(jsonOutput, '[entropy-ci] 迁移临时库');
    const migrateRun = spawnSync(php, ['bin/entropy', 'migrate'], {
      cwd: entropyRoot,
      env,
      encoding: 'utf8',
    });
    if (migrateRun.error) throw new Error(`无法运行 PHP：${migrateRun.error.message}`);
    if (migrateRun.status !== 0) {
      process.stderr.write(migrateRun.stdout || '');
      process.stderr.write(migrateRun.stderr || '');
      throw new Error(`Entropy 临时库迁移失败（退出码 ${migrateRun.status}）`);
    }
    if (!jsonOutput) process.stdout.write(migrateRun.stdout);

    log(jsonOutput, '[entropy-ci] 导入 libremath（临时库，内容不上传）');
    const importRun = spawnSync(php, ['bin/entropy', 'import', 'libremath'], {
      cwd: entropyRoot,
      env,
      encoding: 'utf8',
    });
    if (importRun.error) throw new Error(`无法运行 PHP：${importRun.error.message}`);
    if (importRun.status !== 0) {
      process.stderr.write(importRun.stdout || '');
      process.stderr.write(importRun.stderr || '');
      throw new Error(`Entropy 导入失败（退出码 ${importRun.status}）`);
    }
    if (!jsonOutput) process.stdout.write(importRun.stdout);

    log(jsonOutput, '[entropy-ci] 审计 libremath（K03/K09/K12）');
    const auditRun = spawnSync(php, ['bin/entropy', 'audit', 'libremath', '--json'], {
      cwd: entropyRoot,
      env,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    if (auditRun.error) throw new Error(`无法运行 PHP：${auditRun.error.message}`);
    if (auditRun.status !== 0) {
      process.stderr.write(auditRun.stdout || '');
      process.stderr.write(auditRun.stderr || '');
      throw new Error(`Entropy 审计失败（退出码 ${auditRun.status}）`);
    }

    let snapshot;
    try {
      snapshot = JSON.parse(auditRun.stdout);
    } catch {
      throw new Error('Entropy 审计输出不是合法 JSON');
    }
    if (!snapshot.run || !Array.isArray(snapshot.issues)) {
      throw new Error('Entropy 审计输出缺少 run/issues');
    }

    const current = snapshot.issues.map(normalizeIssue).sort(compareIssues);

    if (updateBaseline) {
      writeBaseline(baselinePath, snapshot, current);
      if (jsonOutput) {
        process.stdout.write(
          `${JSON.stringify(
            {
              ok: true,
              updated: true,
              baseline: path.relative(ROOT, baselinePath),
              total: current.length,
              run: {
                id: snapshot.run.id,
                rule_version: snapshot.run.rule_version,
                graph_version: snapshot.run.graph_version,
              },
            },
            null,
            2,
          )}\n`,
        );
      } else {
        console.log(`[entropy-ci] 基线已更新：${path.relative(ROOT, baselinePath)}（${current.length} 条）`);
        console.log('[entropy-ci] 请把基线文件与内容改动一起提交。');
      }
      return 0;
    }

    const baseline = loadBaseline(baselinePath);
    const previousByFingerprint = new Map(
      baseline.issues.map((issue) => [issue.fingerprint, issue]),
    );
    const newIssues = [];
    const worsened = [];
    for (const issue of current) {
      const previous = previousByFingerprint.get(issue.fingerprint);
      if (previous === undefined) {
        newIssues.push(issue);
      } else if ((SEVERITY_RANK[issue.severity] ?? 9) < (SEVERITY_RANK[previous.severity] ?? 9)) {
        worsened.push({ ...issue, previous_severity: previous.severity });
      }
    }
    const changed = [...newIssues, ...worsened];
    const blocking = changed.filter((issue) => BLOCKING.has(issue.severity));
    const failed = strict ? changed.length > 0 : blocking.length > 0;

    if (jsonOutput) {
      process.stdout.write(
        `${JSON.stringify(
          {
            ok: !failed,
            source: 'libremath',
            current_total: current.length,
            baseline_total: baseline.issues.length,
            new_total: newIssues.length,
            worsened_total: worsened.length,
            blocking_total: blocking.length,
            strict,
            baseline: path.relative(ROOT, baselinePath),
            run: {
              id: snapshot.run.id,
              rule_version: snapshot.run.rule_version,
              graph_version: snapshot.run.graph_version,
            },
            new_issues: newIssues,
            worsened_issues: worsened,
          },
          null,
          2,
        )}\n`,
      );
      return failed ? 1 : 0;
    }

    printSummary({ current, baseline, newIssues, worsened, blocking, failed, strict, baselinePath });
    return failed ? 1 : 0;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function assertEntropy(entropyRoot, php, silent) {
  const cli = path.join(entropyRoot, 'bin', 'entropy');
  if (!fs.existsSync(cli)) {
    throw new Error(
      `找不到 Entropy CLI：${cli}\n用 --entropy-root 指向 Entropy 仓库，或设置 ENTROPY_ROOT。`,
    );
  }
  const probe = spawnSync(php, ['-r', 'echo PHP_VERSION;'], { encoding: 'utf8' });
  if (probe.error || probe.status !== 0) {
    throw new Error(`找不到可用的 PHP：${php}（需要 PHP 8.4+）`);
  }
  log(silent, `[entropy-ci] PHP ${probe.stdout.trim()} · Entropy ${entropyRoot}`);
}

function ensureDist({ build, silent }) {
  if (!fs.existsSync(DIST_FILE)) {
    if (!build) {
      throw new Error('dist/libremath.json 不存在，先运行 pnpm build（或去掉 --no-build）');
    }
    buildDist(silent);
    return;
  }
  const stale = staleSource();
  if (stale !== null) {
    if (!build) {
      throw new Error(
        `dist/libremath.json 已过期（${stale} 更新更晚），先运行 pnpm build（或去掉 --no-build）`,
      );
    }
    log(silent, `[entropy-ci] dist 已过期（${stale}），先构建`);
    buildDist(silent);
  }
}

function staleSource() {
  const files = fg.sync(SOURCE_PATTERNS, {
    cwd: ROOT,
    absolute: true,
    objectMode: true,
    stats: true,
    onlyFiles: true,
  });
  const distTime = fs.statSync(DIST_FILE).mtimeMs;
  let newest = null;
  for (const file of files) {
    const mtime = file.stats?.mtimeMs ?? fs.statSync(file.path).mtimeMs;
    if (mtime > distTime && (newest === null || mtime > newest.mtime)) {
      newest = { path: path.relative(ROOT, file.path), mtime };
    }
  }
  return newest?.path ?? null;
}

function buildDist(silent) {
  log(silent, '[entropy-ci] 构建产物：pnpm build');
  const result = spawnSync('pnpm', ['build'], {
    cwd: ROOT,
    env: process.env,
    encoding: 'utf8',
    stdio: silent ? 'pipe' : 'inherit',
  });
  if (result.error) throw new Error(`无法运行 pnpm build：${result.error.message}`);
  if (result.status !== 0) {
    if (silent) {
      process.stderr.write(result.stdout || '');
      process.stderr.write(result.stderr || '');
    }
    throw new Error(`pnpm build 失败（退出码 ${result.status}）`);
  }
  if (!fs.existsSync(DIST_FILE)) {
    throw new Error('pnpm build 完成，但 dist/libremath.json 仍不存在');
  }
}

function loadBaseline(file) {
  if (!fs.existsSync(file)) {
    throw new Error(
      `基线不存在：${path.relative(ROOT, file)}\n先运行 pnpm content:ci --update-baseline 生成并提交。`,
    );
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    throw new Error(`基线不是合法 JSON：${path.relative(ROOT, file)}`);
  }
  if (
    !Array.isArray(data.issues) ||
    data.issues.some((issue) => typeof issue?.fingerprint !== 'string')
  ) {
    throw new Error(`基线结构不正确：${path.relative(ROOT, file)}`);
  }
  return data;
}

function writeBaseline(file, snapshot, issues) {
  const payload = {
    source: 'libremath',
    rule_version: snapshot.run.rule_version ?? null,
    graph_version: snapshot.run.graph_version ?? null,
    generated_at: new Date().toISOString(),
    counts: countSeverities(issues),
    issues: issues.map((issue) => ({
      fingerprint: issue.fingerprint,
      rule: issue.rule,
      severity: issue.severity,
      status: issue.status,
      title: issue.title,
      source_id: issue.source_id,
      kind: issue.kind,
    })),
  };
  fs.writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
}

function normalizeIssue(issue) {
  const fingerprint = String(issue.fingerprint ?? '');
  if (fingerprint === '') throw new Error('Entropy 输出包含空指纹');
  return {
    fingerprint,
    rule: String(issue.rule_key ?? ''),
    severity: String(issue.severity ?? 'info'),
    status: String(issue.status ?? 'open'),
    title: String(issue.title ?? ''),
    source_id: issue.content_source_id ?? '',
    kind: issue.content_kind ?? '',
    suggested_action: String(issue.suggested_action ?? ''),
    evidence: issue.evidence && typeof issue.evidence === 'object' ? issue.evidence : {},
  };
}

function compareIssues(a, b) {
  return (
    (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9) ||
    a.rule.localeCompare(b.rule) ||
    a.source_id.localeCompare(b.source_id) ||
    a.fingerprint.localeCompare(b.fingerprint)
  );
}

function printSummary({
  current,
  baseline,
  newIssues,
  worsened,
  blocking,
  failed,
  strict,
  baselinePath,
}) {
  const changed = [...newIssues, ...worsened];
  console.log('');
  console.log(
    `[entropy-ci] 当前 ${current.length} 条 · 基线 ${baseline.issues.length} 条 · 新增 ${newIssues.length} 条 · 升级 ${worsened.length} 条（${path.relative(ROOT, baselinePath)}）`,
  );
  console.log(`[entropy-ci] 当前分布：${formatCounts(countSeverities(current))}`);

  if (changed.length > 0) {
    console.log('\n新增/升级问题：');
    for (const issue of newIssues) {
      console.log(`  [新增] [${issue.severity}] ${issue.rule} ${issue.title}`);
      console.log(`    ${describeIssue(issue)}`);
      if (issue.suggested_action) console.log(`    → ${issue.suggested_action}`);
    }
    for (const issue of worsened) {
      console.log(
        `  [升级] [${issue.previous_severity}→${issue.severity}] ${issue.rule} ${issue.title}`,
      );
      console.log(`    ${describeIssue(issue)}`);
      if (issue.suggested_action) console.log(`    → ${issue.suggested_action}`);
    }
  }

  if (failed) {
    const reason = strict
      ? `新增/升级 ${changed.length} 条问题（--strict）`
      : `新增/升级 ${blocking.length} 条 blocker/major`;
    console.log(`\n[entropy-ci] 未通过：${reason}`);
    return;
  }
  if (changed.length > 0) {
    console.log(`\n[entropy-ci] 通过：新增/升级 ${changed.length} 条均为 minor/info，仅警告`);
  } else {
    console.log('\n[entropy-ci] 通过：没有新增或升级问题');
  }
}

function describeIssue(issue) {
  const evidence = issue.evidence;
  if (issue.rule === 'K03') {
    const pages = Array.isArray(evidence.referencing_pages)
      ? evidence.referencing_pages.map((page) => page?.slug ?? page).filter(Boolean)
      : [];
    const exposure = Array.isArray(evidence.exposure_pages)
      ? evidence.exposure_pages.map((page) => page?.slug).filter(Boolean)
      : [];
    const refs = [...new Set([...pages, ...exposure])];
    const suffix =
      refs.length === 0
        ? ''
        : ` · 影响页 ${refs.slice(0, 6).join('、')}${refs.length > 6 ? ` 等 ${refs.length} 页` : ''}`;
    return `概念 ${evidence.concept ?? issue.source_id}${suffix}`;
  }
  if (issue.rule === 'K09') {
    const terms = Array.isArray(evidence.terms)
      ? evidence.terms.map((term) => term?.term).filter(Boolean)
      : [];
    return `页面 ${evidence.page ?? issue.source_id}${terms.length > 0 ? ` · 歧义词 ${terms.join('、')}` : ''}`;
  }
  if (issue.rule === 'K12') {
    return `页面 ${evidence.page ?? issue.source_id}`;
  }
  return `${issue.kind || '条目'} ${issue.source_id}`;
}

function countSeverities(issues) {
  const counts = { blocker: 0, major: 0, minor: 0, info: 0 };
  for (const issue of issues) {
    counts[issue.severity] = (counts[issue.severity] ?? 0) + 1;
  }
  return counts;
}

function formatCounts(counts) {
  const order = ['blocker', 'major', 'minor', 'info'];
  const parts = order.filter((key) => counts[key] > 0).map((key) => `${key} ${counts[key]}`);
  return parts.length > 0 ? parts.join(' · ') : '无';
}

function log(silent, message) {
  if (!silent) console.log(message);
}

function stringArg(value) {
  return typeof value === 'string' ? value : '';
}

function parseArgs(tokens) {
  const parsed = {};
  for (const token of tokens) {
    if (token === '--help' || token === '-h') {
      parsed.help = true;
      continue;
    }
    if (!token.startsWith('--')) continue;
    const body = token.slice(2);
    const equals = body.indexOf('=');
    if (equals === -1) {
      parsed[body] = true;
    } else {
      parsed[body.slice(0, equals)] = body.slice(equals + 1);
    }
  }
  return parsed;
}

function usage() {
  console.log(`用法：pnpm content:ci [选项]

对 libremath 做一次本地 Entropy 全量概念审计，并与基线比较：
只有基线中不存在的新问题才算本次引入；新增 blocker/major 退出 1，
新增 minor/info 仅警告。内容只在本地临时库中处理，不上传。

选项：
  --update-baseline     用当前审计结果重写基线（修复或接受问题后运行）
  --baseline=<path>     指定基线文件（默认 .entropy-baseline.json）
  --entropy-root=<path> Entropy 仓库路径（默认 $ENTROPY_ROOT 或 ../entropy）
  --php=<path>          PHP 可执行文件（默认 php）
  --no-build            dist/libremath.json 过期时不自动构建
  --strict              任何新增/升级问题（含 minor/info）都失败
  --json                输出机器可读结果（纯 JSON 用 node scripts/entropy-ci.mjs --json）
  -h, --help            显示本帮助`);
}
