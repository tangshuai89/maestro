#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// AETHER — 布局棘轮（固定画布 + 绝对定位的使用量）
//
// 干什么：数清「还在用固定 1440×900 画布 + 绝对定位」的地方有多少，
//        并把这三个数字钉成**只许降不许升**的预算。
//
// 为什么要有这个门禁（决策记录《渲染层从固定画布迁移到流式布局》第 2.5 节的要求）：
//   渲染层要从「固定画布 + scale()」迁到流式布局（flex/grid + container query）。
//   这个迁移是**逐个视图**做的，很容易出现「迁完一个、顺手在别处又加了一处绝对定位」
//   —— 而**没有任何门禁**能发现这件事（现有门禁全都在管 token / 契约 / 视觉基线）。
//   ⇒ 迁移**开始前**先把今天的数字钉住，之后每个迁移 PR 只能降不能升。
//
//   ⚠️ **必须在迁移之前钉基线**：等第 3 步才补，基线就变成"迁移后的数字"，
//      棘轮失去意义（谁在迁移期间加的绝对定位，基线里已经算进去了）。
//
// 三个指标（口径见下方「指标口径」）：
//   ① canvasScaleFiles —— 命中 `--canvas-scale` 的文件数（决策记录的原文口径）
//   ② canvasScaleViews —— **写入** `--canvas-scale` 的文件数（= 还在用固定画布的视图数）
//   ③ absoluteByFile   —— 每个文件的 `position: absolute` 处数
//
// 用法：
//   node scripts/layout-ratchet.mjs                     # 人可读清单
//   node scripts/layout-ratchet.mjs --gate              # 门禁：超预算 ⇒ 非零退出
//   node scripts/layout-ratchet.mjs --json              # 机器可读
//   node scripts/layout-ratchet.mjs --write-budget      # 重新生成预算文件
//   node scripts/layout-ratchet.mjs --src <dir> --budget <path>   # 测试用（自定义输入）
//
// 退出码：0 = 未超预算；1 = 超预算 / 出现未登记的新文件（--gate）；2 = 用法/文件错误
//
// 关联：决策记录《渲染层从固定画布迁移到流式布局》（知识库 `decisions/` 目录）
//       · scripts/lib/scss-scan.mjs（共享扫描实现 —— 剥注释口径只有一个来源）
//       · scripts/scan-hardcoded-colors.mjs（同一个范式的另一个棘轮：硬编码颜色）
// ─────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { walkFiles, stripComments, TEST_FILE } from './lib/scss-scan.mjs';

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

const SRC = resolve(REPO, argAt('--src') ?? 'packages/renderer/src');
const BUDGET_PATH = resolve(REPO, argAt('--budget') ?? 'scripts/layout-ratchet-budget.json');

// ── 指标口径 ──────────────────────────────────────────────────
//
// ⚠️ **注释不计数**（与硬编码颜色门禁同一口径，共享 stripComments）：
//    代码注释里写 `position: absolute` 是文档，不是实现。
//    两个门禁共用同一份剥注释实现（scripts/lib/scss-scan.mjs）——
//    否则「颜色门禁剥、布局门禁不剥」会让两个数字不可比。
//
// ⚠️ **测试文件不计数**（TEST_FILE）：测试必须断言字面量，
//    否则每加一个带 absolute 的测试文件就要改预算 ⇒ 大家会去调预算而不是改代码。

/** `position: absolute`（容忍 `position:absolute` 无空格写法）。 */
const ABSOLUTE_RE = /position:\s*absolute/g;

/**
 * 「写入 `--canvas-scale`」的判定。
 *
 * 为什么要有这个：**命中 `--canvas-scale` 的文件有 14 个，但画布视图只有 7 个** ——
 * 7 个 tsx 是**写入**（`style={{ ['--canvas-scale' as string]: … }}`），
 * 7 个 scss 是**读取**（`transform: … scale(var(--canvas-scale, 1))`），
 * 一对文件 = 一个视图。⇒ 迁移掉一个视图，两个文件一起消失。
 * 只看「文件数」的话，14 → 8 这种中间态说不清是"迁了一个"还是"迁了一半"。
 */
const CANVAS_SCALE_WRITE_RE = /--canvas-scale['"]?\s*(?:as\s+\w+\s*)?\]?\s*:/;

/** 「提到 `--canvas-scale`」的判定（读 + 写都算）。 */
const CANVAS_SCALE_RE = /--canvas-scale/;

function fail(msg) {
  console.error(`❌ ${msg}`);
  process.exit(2);
}

if (!existsSync(SRC)) fail(`找不到源目录：${SRC}`);

// ── 采集 ──────────────────────────────────────────────────────

const files = walkFiles(SRC).sort();

const absoluteByFile = {};
const canvasScaleFiles = [];
const canvasScaleViews = [];

for (const abs of files) {
  // 相对路径：真实仓库用「相对仓库根」（预算文件里就是这个形态）。
  // 扫描目录不在仓库内时（测试用 fixture）退回「相对扫描根」，
  // 否则会切出 `../../..` 这种路径，预算 key 就没法看了。
  let rel = relative(REPO, abs);
  if (rel.startsWith('..')) rel = relative(SRC, abs);
  if (TEST_FILE.test(rel)) continue;

  const raw = readFileSync(abs, 'utf8').split('\n');
  const stripped = stripComments(raw);

  let count = 0;
  let mentions = false;
  let writes = false;
  for (const line of stripped) {
    count += (line.match(ABSOLUTE_RE) ?? []).length;
    if (!mentions && CANVAS_SCALE_RE.test(line)) mentions = true;
    if (!writes && CANVAS_SCALE_WRITE_RE.test(line)) writes = true;
  }

  if (count > 0) absoluteByFile[rel] = count;
  if (mentions) canvasScaleFiles.push(rel);
  if (writes) canvasScaleViews.push(rel);
}

const actual = {
  canvasScaleFiles: canvasScaleFiles.length,
  canvasScaleViews: canvasScaleViews.length,
  absoluteByFile: Object.fromEntries(Object.entries(absoluteByFile).sort((a, b) => b[1] - a[1])),
  absoluteTotal: Object.values(absoluteByFile).reduce((a, b) => a + b, 0),
};

// ── 预算 ──────────────────────────────────────────────────────

let budget = { canvasScaleFiles: 0, canvasScaleViews: 0, absoluteByFile: {} };
if (existsSync(BUDGET_PATH)) {
  try {
    const raw = JSON.parse(readFileSync(BUDGET_PATH, 'utf8'));
    budget = {
      canvasScaleFiles: Number(raw.canvasScaleFiles ?? 0),
      canvasScaleViews: Number(raw.canvasScaleViews ?? 0),
      absoluteByFile: raw.absoluteByFile ?? {},
    };
  } catch (e) {
    fail(`预算文件不是合法 JSON：${BUDGET_PATH}\n   ${e.message}`);
  }
} else if (!WRITE_BUDGET) {
  fail(
    `找不到预算文件：${BUDGET_PATH}\n` +
      `   首次建立基线：node scripts/layout-ratchet.mjs --write-budget`,
  );
}

if (WRITE_BUDGET) {
  const next = {
    _comment:
      '布局棘轮（决策记录《渲染层从固定画布迁移到流式布局》第 2.5 节）：固定画布 + 绝对定位的使用量，**只许降不许升**。\n' +
      '数字由 `node scripts/layout-ratchet.mjs --write-budget` 生成（可复现，不要手改）。\n' +
      '迁移一个视图 = 少 1 个 canvasScaleViews + 对应 scss/tsx 的 absolute 减少。\n' +
      '确实需要上调时，必须在 reason 里写清楚为什么（不许为了过门禁随手调）。',
    reason: budget.reason ?? '',
    canvasScaleFiles: actual.canvasScaleFiles,
    canvasScaleViews: actual.canvasScaleViews,
    absoluteByFile: actual.absoluteByFile,
  };
  writeFileSync(BUDGET_PATH, JSON.stringify(next, null, 2) + '\n');
  console.log(
    `已写入预算：${BUDGET_PATH}\n` +
      `   canvasScaleFiles ${actual.canvasScaleFiles} · canvasScaleViews ${actual.canvasScaleViews} · ` +
      `absolute ${actual.absoluteTotal} 处 / ${Object.keys(actual.absoluteByFile).length} 个文件`,
  );
  process.exit(0);
}

// ── 判定（只许降不许升）────────────────────────────────────────

/** 超预算：实际 > 预算（数字变大 = 回退）。 */
const over = [];
/** 有余量：实际 < 预算（数字变小 = 可以把预算调下来，防回退）。 */
const slack = [];
/** 未登记的新文件：新增了带 absolute 的文件，但预算里没有它 ⇒ 门禁红。 */
const unbudgeted = [];

for (const [file, allowed] of Object.entries(budget.absoluteByFile)) {
  const cur = actual.absoluteByFile[file] ?? 0;
  if (cur > allowed) over.push({ file, allowed, actual: cur });
  else if (cur < allowed) slack.push({ file, allowed, actual: cur });
}
for (const file of Object.keys(actual.absoluteByFile)) {
  if (!(file in budget.absoluteByFile)) {
    unbudgeted.push({ file, actual: actual.absoluteByFile[file] });
  }
}

const scalarOver = [];
const scalarSlack = [];
if (actual.canvasScaleFiles > budget.canvasScaleFiles) {
  scalarOver.push({
    key: 'canvasScaleFiles',
    allowed: budget.canvasScaleFiles,
    actual: actual.canvasScaleFiles,
  });
} else if (actual.canvasScaleFiles < budget.canvasScaleFiles) {
  scalarSlack.push({
    key: 'canvasScaleFiles',
    allowed: budget.canvasScaleFiles,
    actual: actual.canvasScaleFiles,
  });
}
if (actual.canvasScaleViews > budget.canvasScaleViews) {
  scalarOver.push({
    key: 'canvasScaleViews',
    allowed: budget.canvasScaleViews,
    actual: actual.canvasScaleViews,
  });
} else if (actual.canvasScaleViews < budget.canvasScaleViews) {
  scalarSlack.push({
    key: 'canvasScaleViews',
    allowed: budget.canvasScaleViews,
    actual: actual.canvasScaleViews,
  });
}

if (AS_JSON) {
  console.log(
    JSON.stringify(
      {
        src: SRC,
        budget: BUDGET_PATH,
        actual,
        budgetActual: budget,
        over,
        scalarOver,
        unbudgeted,
        slack,
        scalarSlack,
        canvasScaleFileList: canvasScaleFiles,
        canvasScaleViewList: canvasScaleViews,
      },
      null,
      2,
    ),
  );
  process.exit(GATE && (over.length || scalarOver.length || unbudgeted.length) ? 1 : 0);
}

// ── 人可读输出 ────────────────────────────────────────────────

console.log('布局棘轮（决策记录《渲染层从固定画布迁移到流式布局》）— 固定画布 + 绝对定位');
console.log(`  扫描：${SRC.replace(REPO + '/', '')}（${files.length} 个文件，已排除测试文件）`);
console.log('');
console.log(
  `  canvasScaleFiles  ${actual.canvasScaleFiles} / 预算 ${budget.canvasScaleFiles}` +
    (actual.canvasScaleFiles > budget.canvasScaleFiles
      ? `  **超出 ${actual.canvasScaleFiles - budget.canvasScaleFiles}**`
      : actual.canvasScaleFiles < budget.canvasScaleFiles
        ? `  （可下调到 ${actual.canvasScaleFiles}）`
        : ''),
);
console.log(
  `  canvasScaleViews  ${actual.canvasScaleViews} / 预算 ${budget.canvasScaleViews}` +
    (actual.canvasScaleViews > budget.canvasScaleViews
      ? `  **超出 ${actual.canvasScaleViews - budget.canvasScaleViews}**`
      : actual.canvasScaleViews < budget.canvasScaleViews
        ? `  （可下调到 ${actual.canvasScaleViews}）`
        : ''),
);
console.log(
  `  position:absolute ${actual.absoluteTotal} 处 / ${Object.keys(actual.absoluteByFile).length} 个文件` +
    `（预算 ${Object.values(budget.absoluteByFile).reduce((a, b) => a + b, 0)} 处 / ${Object.keys(budget.absoluteByFile).length} 个文件）`,
);
console.log('');

console.log('  逐文件（绝对定位）：');
for (const [file, n] of Object.entries(actual.absoluteByFile)) {
  const b = budget.absoluteByFile[file];
  const tag =
    b === undefined
      ? '（无预算）'
      : b === n
        ? ''
        : b > n
          ? `（预算 ${b}，可下调到 ${n}）`
          : `（预算 ${b}，**超出 ${n - b}**）`;
  console.log(`    ${String(n).padStart(3)}  ${file}${tag}`);
}

console.log('');
console.log('  还在用固定画布的视图（写入 --canvas-scale）：');
for (const f of canvasScaleViews) console.log(`    · ${f}`);

if (!GATE) {
  console.log('');
  console.log('（未开 --gate；加 --gate 会在超预算/出现未登记文件时非零退出）');
  process.exit(0);
}

const bad = over.length + scalarOver.length + unbudgeted.length;
if (bad) {
  console.log('');
  console.log('❌ 门禁失败：');
  for (const o of scalarOver) {
    console.log(`   ${o.key}: ${o.actual} > 预算 ${o.allowed}（超出 ${o.actual - o.allowed}）`);
  }
  for (const o of over) {
    console.log(`   ${o.file}: ${o.actual} > 预算 ${o.allowed}（超出 ${o.actual - o.allowed}）`);
  }
  for (const f of unbudgeted) {
    console.log(`   ${f.file}: ${f.actual} 处绝对定位，但预算里没有这个文件`);
  }
  console.log('');
  console.log('   改法二选一：把绝对定位改成流式布局（迁移方向）；');
  console.log('   或（确实需要新增）先跑 --write-budget 并在 reason 里写清楚为什么。');
  process.exit(1);
}

console.log('');
console.log('✅ 门禁通过：没有超出布局棘轮预算');
if (scalarSlack.length || slack.length) {
  console.log(`   可以下调预算的项 ${scalarSlack.length + slack.length} 个（改完就减，防回退）：`);
  for (const s of scalarSlack) console.log(`     ${s.key}: ${s.allowed} → ${s.actual}`);
  for (const s of slack) console.log(`     ${s.file}: ${s.allowed} → ${s.actual}`);
}
