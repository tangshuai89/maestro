#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// AETHER — 设计稿质量指标门禁（CLI）
//
// 干什么：读快照的 quality 段 → 算比率 → 和棘轮预算比 → 退化就红。
//
// 用法：
//   node scripts/figma-quality-check.mjs                    # 人可读报告
//   node scripts/figma-quality-check.mjs --gate             # 门禁：退化 ⇒ 非零退出
//   node scripts/figma-quality-check.mjs --json             # 机器可读
//   node scripts/figma-quality-check.mjs --write-budget     # 由当前快照生成预算
//   node scripts/figma-quality-check.mjs --snapshot <p> --budget <p>   # 测试用
//
// 退出码：
//   0 = 未退化
//   1 = 有指标退化（--gate）
//   2 = **需要重新采集** / 缺预算 / 快照结构不对
//
// ⚠️ **exit 2 与 exit 1 必须分开**：
//    exit 1 = "设计稿退化了"（真问题）；exit 2 = "这份快照根本没法用"（更早的问题）。
//    混在一起 ⇒ 「没采到」会被当成「退化」⇒ 或者更糟：门禁把没采到当成通过。
//
// 关联：specs/figma-quality-metrics/spec.md
//       · scripts/lib/figma-quality-metrics.mjs（纯函数核心）
// ─────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  readQuality,
  computeMetrics,
  compareToBudget,
  buildBudget,
  renderReport,
} from './lib/figma-quality-metrics.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, '..');

const argv = process.argv.slice(2);
const GATE = argv.includes('--gate');
const AS_JSON = argv.includes('--json');
const WRITE_BUDGET = argv.includes('--write-budget');

const argAt = (flag) => {
  const i = argv.indexOf(flag);
  return i !== -1 ? argv[i + 1] : null;
};

const SNAPSHOT_PATH = resolve(REPO, argAt('--snapshot') ?? 'scripts/figma-snapshot.json');
const BUDGET_PATH = resolve(REPO, argAt('--budget') ?? 'scripts/figma-quality-budget.json');

function fail(msg, code = 2) {
  console.error(`❌ ${msg}`);
  process.exit(code);
}

// ── 1. 读快照 ─────────────────────────────────────────────────

if (!existsSync(SNAPSHOT_PATH)) {
  fail(
    `找不到快照：${SNAPSHOT_PATH}\n` +
      `   快照是门禁的基线。跑一次本机采集插件（Figma 桌面 → Development → AETHER Snapshot Collector）即可。`,
  );
}
let snapshot;
try {
  snapshot = JSON.parse(readFileSync(SNAPSHOT_PATH, 'utf8'));
} catch (e) {
  fail(`快照不是合法 JSON：${SNAPSHOT_PATH}\n   ${e.message}`);
}

// ── 2. quality 段（缺 ⇒ 需要重新采集，**不是 0**）────────────

const q = readQuality(snapshot);
if (!q.ok) {
  fail(q.error);
}
const metrics = computeMetrics(q.quality);

// ── 3. 预算 ──────────────────────────────────────────────────

if (WRITE_BUDGET) {
  const budget = buildBudget(metrics);
  writeFileSync(BUDGET_PATH, JSON.stringify(budget, null, 2) + '\n');
  console.log(`已写入预算：${BUDGET_PATH}`);
  console.log(
    `   higherIsBetter ${Object.keys(budget.higherIsBetter).length} 项 · ` +
      `lowerIsBetter ${Object.keys(budget.lowerIsBetter).length} 项`,
  );
  process.exit(0);
}

if (!existsSync(BUDGET_PATH)) {
  fail(
    `找不到预算文件：${BUDGET_PATH}\n` +
      `   首次建立基线：node scripts/figma-quality-check.mjs --write-budget`,
  );
}
let budget;
try {
  budget = JSON.parse(readFileSync(BUDGET_PATH, 'utf8'));
} catch (e) {
  fail(`预算文件不是合法 JSON：${BUDGET_PATH}\n   ${e.message}`);
}

// ── 4. 判定 ──────────────────────────────────────────────────

const { over, slack, missing } = compareToBudget(metrics, budget);

if (AS_JSON) {
  console.log(
    JSON.stringify(
      {
        ok: over.length === 0,
        snapshot: SNAPSHOT_PATH,
        budget: BUDGET_PATH,
        capturedAt: snapshot.capturedAt ?? '(未记录)',
        metrics,
        over,
        slack,
        missing,
      },
      null,
      2,
    ),
  );
  process.exit(GATE && over.length ? 1 : 0);
}

console.log(renderReport(metrics));
console.log('');

if (missing.length) {
  console.log(`ℹ️  预算里有 ${missing.length} 项在当前快照里**不适用**（分母为 0）—— 不参与判定：`);
  for (const m of missing) console.log(`   · ${m}`);
  console.log('');
}

if (over.length) {
  console.log('❌ 质量指标退化：');
  for (const o of over) {
    const dir = o.kind === 'higherIsBetter' ? '只许升' : '只许降';
    console.log(
      `   ${o.key}: ${o.actual} ${dir === '只许升' ? '<' : '>'} 预算 ${o.allowed}` +
        `（${o.kind}）`,
    );
  }
  console.log('');
  console.log('   改法二选一：把设计稿改回去（补绑定 / 补实例 / 补 auto-layout）；');
  console.log('   或（确实需要下调）更新预算并在 reason 里写清楚为什么。');
  if (GATE) process.exit(1);
} else {
  console.log('✅ 没有指标退化');
}

if (slack.length) {
  console.log('');
  console.log(`   可以收紧预算的项 ${slack.length} 个（改完就降，防回退）：`);
  for (const s of slack) console.log(`     ${s.key}: ${s.allowed} → ${s.actual}`);
}

if (!GATE) {
  console.log('');
  console.log('（未开 --gate；加 --gate 会在有指标退化时非零退出）');
}
