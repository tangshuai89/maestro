#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// AETHER 设计稿质量指标 —— 单测 + **反向验证**
//
// 为什么必须有反向验证：这个专题的门禁管的是「数字不许退化」。
//   一个**永远绿**的门禁等于没有门禁 —— 最常见的失败模式是
//   「分子分母写反了 / null 当成 0 / 预算读错」而**没有测试会失败**。
//   ⇒ 本文件逐条制造退化，断言门禁**必须红**（spawn 真 CLI、读真退出码）。
//
// ⚠️ 测的是**门禁本身**：不直接调内部函数就完事 ——
//   内部函数绿了不代表退出码对（exit 1 = 退化 / exit 2 = 没法用，必须分开）。
//
// 用法：node --test scripts/figma-quality-metrics.test.mjs
// ─────────────────────────────────────────────────────────────
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import {
  QUALITY_SCHEMA,
  ratio,
  readQuality,
  metricsOf,
  propertyCounts,
  computeMetrics,
  compareToBudget,
  buildBudget,
} from './lib/figma-quality-metrics.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, '..');
const CLI = resolve(__dirname, 'figma-quality-check.mjs');

// ── 夹具 ──────────────────────────────────────────────────────

/** 一份「健康」的屏统计（各项都有分母）。 */
function screenStats(over = {}) {
  return {
    nodes: 100,
    byType: { FRAME: 20, TEXT: 70, INSTANCE: 10 },
    componentizableNodes: 100,
    containers: 20,
    autoLayoutContainers: 10,
    instances: 10,
    unresolvedMainComponents: 1,
    unresolvedLookupFailed: 0,
    fillEligible: 50,
    fillBound: 25,
    strokeEligible: 10,
    strokeBound: 2,
    spacingEligible: 10,
    spacingBound: 4,
    radiusEligible: 20,
    radiusBound: 6,
    ...over,
  };
}

/** 把若干屏/组件集的统计加总成 totals（与采集段的 mergeStats 同语义）。 */
function sumStats(list) {
  const out = {
    nodes: 0,
    byType: {},
    componentizableNodes: 0,
    containers: 0,
    autoLayoutContainers: 0,
    instances: 0,
    unresolvedMainComponents: 0,
    unresolvedLookupFailed: 0,
    fillEligible: 0,
    fillBound: 0,
    strokeEligible: 0,
    strokeBound: 0,
    spacingEligible: 0,
    spacingBound: 0,
    radiusEligible: 0,
    radiusBound: 0,
  };
  for (const s of list) {
    for (const k of Object.keys(s)) {
      if (k === 'byType') {
        for (const t of Object.keys(s.byType)) out.byType[t] = (out.byType[t] ?? 0) + s.byType[t];
      } else if (typeof s[k] === 'number') out[k] += s[k];
    }
  }
  return out;
}

/**
 * 造一份 quality 段。
 *
 * ⚠️ `totals` 由 screens/components **算出来**，不是手写 ——
 *    否则「改一个屏」不会影响 totals，反向验证就测不到真实路径。
 */
function makeQuality({
  screens = { 'Screen/A': screenStats() },
  components = {
    'Hologram/Cover': {
      ...screenStats({ nodes: 40, instances: 0, componentizableNodes: 40 }),
      variants: 3,
      axes: { tone: 2, state: 1 },
      properties: {
        Label: { type: 'TEXT', definedIn: ['Hologram/Cover'] },
        ShowIcon: { type: 'BOOLEAN', definedIn: ['Hologram/Cover'] },
      },
    },
  },
} = {}) {
  return {
    schema: QUALITY_SCHEMA,
    screens,
    components,
    totals: {
      screens: sumStats(Object.values(screens)),
      components: sumStats(
        Object.values(components).map((c) => {
          const { variants, axes, properties, ...stats } = c;
          return stats;
        }),
      ),
    },
  };
}

function snapshotOf(quality) {
  return {
    capturedAt: '2026-12-06T10:00:00+08:00',
    fileKey: 'FtbRZXvzlCp4Sq9e322cQQ',
    quality,
  };
}

// ── 跑 CLI ────────────────────────────────────────────────────

function runCli(args) {
  try {
    const out = execFileSync('node', [CLI, ...args], {
      cwd: REPO,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, out: `${out}` };
  } catch (e) {
    if (e.status === undefined) throw new Error(`CLI 没跑起来：${e.message}`);
    return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` };
  }
}

/** 造一个临时目录，把快照与预算写进去，返回路径。 */
function tempCase(snapshot, budget) {
  const dir = mkdtempSync(join(tmpdir(), 'maestro-quality-'));
  const snap = join(dir, 'snapshot.json');
  const bud = join(dir, 'budget.json');
  writeFileSync(snap, JSON.stringify(snapshot, null, 2), 'utf8');
  if (budget !== undefined) writeFileSync(bud, JSON.stringify(budget, null, 2), 'utf8');
  return {
    dir,
    snap,
    bud,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

/** 用给定快照生成一份预算（走 CLI 的 --write-budget，即真实路径）。 */
function budgetFrom(snapshot) {
  const c = tempCase(snapshot);
  try {
    const r = runCli(['--write-budget', '--snapshot', c.snap, '--budget', c.bud]);
    assert.equal(r.code, 0, `--write-budget 失败：\n${r.out}`);
    return JSON.parse(readFileSync(c.bud, 'utf8'));
  } finally {
    c.cleanup();
  }
}

// ════════════════════════════════════════════════════════════════
// 1. 口径（分母必须照抄 spec §3）
// ════════════════════════════════════════════════════════════════

describe('质量指标 · 口径', () => {
  it('分母为 0 ⇒ 比率是 null（**不是 0**）', () => {
    assert.equal(ratio(0, 0), null, '「不适用」被写成 0 会被棘轮误判成退化');
    assert.equal(ratio(3, 0), null);
    assert.equal(ratio(1, 2), 0.5);
    assert.equal(ratio(0, 10), 0);
  });

  it('每个比率的分子分母都取对字段', () => {
    const m = metricsOf(screenStats());
    assert.equal(m.instanceRatio, 10 / 100);
    assert.equal(m.autoLayoutRatio, 10 / 20);
    assert.equal(m.fillBindingRatio, 25 / 50);
    assert.equal(m.strokeBindingRatio, 2 / 10);
    assert.equal(m.spacingBindingRatio, 4 / 10);
    assert.equal(m.radiusBindingRatio, 6 / 20);
    assert.equal(m.unresolvedRatio, 1 / 10);
  });

  it('组件属性按类型计数（TEXT / BOOLEAN / INSTANCE_SWAP / VARIANT / SLOT）', () => {
    const q = makeQuality({
      components: {
        A: { ...screenStats(), properties: { P1: { type: 'TEXT' }, P2: { type: 'BOOLEAN' } } },
        B: {
          ...screenStats(),
          properties: {
            P3: { type: 'INSTANCE_SWAP' },
            P4: { type: 'VARIANT' },
            P5: { type: 'SLOT' },
          },
        },
      },
    });
    const counts = propertyCounts(q.components);
    assert.equal(counts.total, 5);
    assert.deepEqual(counts.byType, {
      TEXT: 1,
      BOOLEAN: 1,
      INSTANCE_SWAP: 1,
      VARIANT: 1,
      SLOT: 1,
    });
  });

  it('缺 quality 段 ⇒ 报「需要重新采集」（**不是 0**）', () => {
    const r = readQuality({ capturedAt: '2026-10-30T13:57:16+08:00', components: [] });
    assert.equal(r.ok, false);
    assert.equal(r.code, 'missing-quality');
    assert.match(r.error, /需要重新采集/);
  });

  it('quality.schema 不认识 ⇒ 报错（口径不同 ⇒ 数字不可比）', () => {
    const r = readQuality({ quality: { schema: 99 } });
    assert.equal(r.ok, false);
    assert.equal(r.code, 'schema-mismatch');
    assert.match(r.error, /不可比/);
  });

  it('totals 由屏/组件集算出来（改一个屏 ⇒ totals 跟着变）', () => {
    const q = makeQuality();
    assert.equal(q.totals.screens.instances, 10);
    const q2 = makeQuality({
      screens: { 'Screen/A': screenStats({ instances: 3 }) },
    });
    assert.equal(q2.totals.screens.instances, 3, 'totals 没跟着变 ⇒ 反向验证测不到真实路径');
  });
});

// ════════════════════════════════════════════════════════════════
// 2. 反向验证：**制造退化，门禁必须红**
// ════════════════════════════════════════════════════════════════

describe('质量指标 · 反向验证（退化必须被抓住）', () => {
  it('反向验证①：删掉一个变量绑定 ⇒ 绑定率下降 ⇒ 门禁必须红', () => {
    const base = makeQuality();
    const budget = budgetFrom(snapshotOf(base));
    const degraded = makeQuality({
      screens: { 'Screen/A': screenStats({ fillBound: 24 }) },
    });
    const c = tempCase(snapshotOf(degraded), budget);
    try {
      const r = runCli(['--gate', '--snapshot', c.snap, '--budget', c.bud]);
      assert.equal(r.code, 1, `绑定率下降却放过了：\n${r.out}`);
      assert.match(r.out, /fillBindingRatio/);
    } finally {
      c.cleanup();
    }
  });

  it('反向验证②：删掉一个 instance ⇒ 实例化覆盖率下降 ⇒ 门禁必须红', () => {
    const base = makeQuality();
    const budget = budgetFrom(snapshotOf(base));
    const degraded = makeQuality({
      screens: { 'Screen/A': screenStats({ instances: 9 }) },
    });
    const c = tempCase(snapshotOf(degraded), budget);
    try {
      const r = runCli(['--gate', '--snapshot', c.snap, '--budget', c.bud]);
      assert.equal(r.code, 1, `实例化覆盖率下降却放过了：\n${r.out}`);
      assert.match(r.out, /instanceRatio/);
    } finally {
      c.cleanup();
    }
  });

  it('反向验证③：auto-layout 改回 NONE ⇒ 比例下降 ⇒ 门禁必须红', () => {
    const base = makeQuality();
    const budget = budgetFrom(snapshotOf(base));
    const degraded = makeQuality({
      screens: { 'Screen/A': screenStats({ autoLayoutContainers: 9 }) },
    });
    const c = tempCase(snapshotOf(degraded), budget);
    try {
      const r = runCli(['--gate', '--snapshot', c.snap, '--budget', c.bud]);
      assert.equal(r.code, 1, `auto-layout 比例下降却放过了：\n${r.out}`);
      assert.match(r.out, /autoLayoutRatio/);
    } finally {
      c.cleanup();
    }
  });

  it('反向验证④：主组件不可解析变多（越低越好）⇒ 门禁必须红', () => {
    const base = makeQuality();
    const budget = budgetFrom(snapshotOf(base));
    const degraded = makeQuality({
      screens: { 'Screen/A': screenStats({ unresolvedMainComponents: 5 }) },
    });
    const c = tempCase(snapshotOf(degraded), budget);
    try {
      const r = runCli(['--gate', '--snapshot', c.snap, '--budget', c.bud]);
      assert.equal(r.code, 1, `不可解析变多却放过了：\n${r.out}`);
      assert.match(r.out, /unresolvedRatio/);
    } finally {
      c.cleanup();
    }
  });

  it('反向验证⑤：缺 quality 段 ⇒ 必须 exit 2（**不得当成 0 放行**）', () => {
    const c = tempCase({ capturedAt: '2026-10-30T13:57:16+08:00', components: [], screens: [] });
    try {
      // 预算先按"健康"快照生成 ⇒ 若质量段被当成 0，就会被判成"退化"（exit 1）；
      // 正确行为是"这份快照没法用"（exit 2）。
      const budget = budgetFrom(snapshotOf(makeQuality()));
      writeFileSync(c.bud, JSON.stringify(budget, null, 2), 'utf8');
      const r = runCli(['--gate', '--snapshot', c.snap, '--budget', c.bud]);
      assert.equal(r.code, 2, `期望 exit 2（需要重新采集），实际 ${r.code}：\n${r.out}`);
      assert.match(r.out, /需要重新采集/);
    } finally {
      c.cleanup();
    }
  });

  it('反向验证⑥：分母为 0 的指标 ⇒ 不参与判定（既不红也不 slack）', () => {
    const base = makeQuality();
    const budget = budgetFrom(snapshotOf(base));
    // 一个"没有任何容器"的快照：auto-layout 比例不可适用
    const empty = makeQuality({
      screens: {
        'Screen/Empty': screenStats({ containers: 0, autoLayoutContainers: 0, spacingEligible: 0 }),
      },
    });
    const c = tempCase(snapshotOf(empty), budget);
    try {
      const r = runCli(['--gate', '--snapshot', c.snap, '--budget', c.bud]);
      // 其它指标（实例/绑定）没变 ⇒ 不该红；而 autoLayoutRatio 是 null ⇒ 不参与
      assert.notEqual(r.code, 1, `不该因为"不适用"而红：\n${r.out}`);
      assert.match(r.out, /不适用/);
    } finally {
      c.cleanup();
    }
  });

  it('反向验证⑦：预算缺失 ⇒ exit 2（不能当成"没有超预算"）', () => {
    const c = tempCase(snapshotOf(makeQuality()));
    try {
      const r = runCli(['--gate', '--snapshot', c.snap, '--budget', join(c.dir, 'missing.json')]);
      assert.equal(r.code, 2, `期望 exit 2，实际 ${r.code}：\n${r.out}`);
      assert.match(r.out, /找不到预算文件/);
    } finally {
      c.cleanup();
    }
  });
});

// ════════════════════════════════════════════════════════════════
// 3. 棘轮方向
// ════════════════════════════════════════════════════════════════

describe('质量指标 · 棘轮方向', () => {
  it('指标变好 ⇒ slack（提示可以收紧预算），不是 over', () => {
    const base = makeQuality();
    const budget = budgetFrom(snapshotOf(base));
    const better = makeQuality({
      screens: { 'Screen/A': screenStats({ fillBound: 30, instances: 12 }) },
    });
    const m = computeMetrics(better);
    const { over, slack } = compareToBudget(m, budget);
    assert.equal(over.length, 0, `变好却报退化：${JSON.stringify(over)}`);
    assert.ok(slack.length > 0, '变好了应该提示可以收紧预算');
  });

  it('预算里没有的指标不参与判定', () => {
    const m = computeMetrics(makeQuality());
    const { over, slack, missing } = compareToBudget(m, { higherIsBetter: {}, lowerIsBetter: {} });
    assert.equal(over.length, 0);
    assert.equal(slack.length, 0);
    assert.equal(missing.length, 0);
  });

  it('buildBudget 不收 null 比率（分母为 0 ⇒ 不进预算）', () => {
    const q = makeQuality({
      screens: { 'Screen/Empty': screenStats({ containers: 0, autoLayoutContainers: 0 }) },
    });
    const budget = buildBudget(computeMetrics(q));
    assert.equal(
      budget.higherIsBetter['screens.autoLayoutRatio'],
      undefined,
      'null 被写进预算 ⇒ 将来分母一出现就被误判成退化',
    );
  });
});
