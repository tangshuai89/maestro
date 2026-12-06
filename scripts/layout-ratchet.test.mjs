#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// AETHER 布局棘轮 —— **反向验证**（证明门禁真的会红）
//
// 为什么必须有这个测试：这个门禁管的是「数字不许变大」。
//   一个**永远绿**的门禁等于没有门禁 —— 最常见的失败模式是
//   「判据写错了 / 扫错目录 / 预算读错」而**没有测试会失败**，
//   于是数字悄悄涨上去，没人发现。
//   ⇒ 本文件逐条制造回退，断言门禁**必须红**。
//
// 测的是**门禁本身**（起不来证明）：spawn 真脚本、读真退出码，
// 而不是直接调内部函数 —— 内部函数绿了不代表退出码对。
//
// 用法：node --test scripts/layout-ratchet.test.mjs
// ─────────────────────────────────────────────────────────────
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(__dirname, '..');
const SCRIPT = resolve(__dirname, 'layout-ratchet.mjs');
const REAL_BUDGET = resolve(__dirname, 'layout-ratchet-budget.json');
const REAL_SRC = resolve(REPO, 'packages/renderer/src');

/**
 * 跑脚本，返回 { code, out }。
 *
 * ⚠️ **必须看退出码**，不能只看 stdout：
 *    脚本里「用法/文件错误」是 exit 2，「超预算」是 exit 1。
 *    把 2 当成 1 接受 ⇒ 测试会在「脚本崩了」时假装通过。
 */
function run(args) {
  try {
    const out = execFileSync('node', [SCRIPT, ...args], {
      cwd: REPO,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, out: `${out}` };
  } catch (e) {
    if (e.status === undefined) throw new Error(`脚本没跑起来：${e.message}`);
    return { code: e.status, out: `${e.stdout ?? ''}${e.stderr ?? ''}` };
  }
}

/** 造一个 fixture 扫描目录。 */
function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), 'maestro-layout-ratchet-'));
  const src = join(dir, 'src');
  mkdirSync(src, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const p = join(src, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, content, 'utf8');
  }
  return {
    src,
    dir,
    writeBudget: (budget) => {
      const p = join(dir, 'budget.json');
      writeFileSync(p, JSON.stringify(budget, null, 2), 'utf8');
      return p;
    },
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

// ════════════════════════════════════════════════════════════════
// 1. 判据本身：注释 / 测试文件不计数
// ════════════════════════════════════════════════════════════════

describe('布局棘轮 · 计数口径', () => {
  it('注释里的 position: absolute **不计数**（否则文档会被当成实现）', () => {
    const f = fixture({
      'a.scss': [
        '// position: absolute;  ← 注释里提到',
        '/* position: absolute; */',
        '.x { color: red; }',
        '.y { position: absolute; }',
      ].join('\n'),
    });
    try {
      const budgetPath = f.writeBudget({
        canvasScaleFiles: 0,
        canvasScaleViews: 0,
        absoluteByFile: { 'a.scss': 1 },
      });
      const r = run(['--gate', '--src', f.src, '--budget', budgetPath]);
      assert.equal(r.code, 0, `注释里的不该计数，门禁却红了：\n${r.out}`);
    } finally {
      f.cleanup();
    }
  });

  it('测试文件里的 position: absolute **不计数**（测试必须断言字面量）', () => {
    const f = fixture({
      'a.test.ts': '.x { position: absolute; }',
      'b.scss': '.y { color: red; }',
    });
    try {
      const budgetPath = f.writeBudget({
        canvasScaleFiles: 0,
        canvasScaleViews: 0,
        absoluteByFile: {},
      });
      const r = run(['--gate', '--src', f.src, '--budget', budgetPath]);
      assert.equal(r.code, 0, `测试文件不该计入，却把门禁打红了：\n${r.out}`);
    } finally {
      f.cleanup();
    }
  });

  it('position:absolute（无空格）与 position: absolute 同样计数', () => {
    const f = fixture({
      'a.scss': '.x { position:absolute; }\n.y { position: absolute; }',
    });
    try {
      const budgetPath = f.writeBudget({
        canvasScaleFiles: 0,
        canvasScaleViews: 0,
        absoluteByFile: { 'a.scss': 1 },
      });
      const r = run(['--gate', '--src', f.src, '--budget', budgetPath]);
      assert.equal(r.code, 1, `无空格写法没被计数（预算 1、实际 2）却没红：\n${r.out}`);
      assert.match(r.out, /超出 1/);
    } finally {
      f.cleanup();
    }
  });
});

// ════════════════════════════════════════════════════════════════
// 2. 反向验证：**制造回退，门禁必须红**
//    （这一节是本文件的核心 —— 绿的门禁等于没有门禁）
// ════════════════════════════════════════════════════════════════

describe('布局棘轮 · 反向验证（回退必须被抓住）', () => {
  it('反向验证①：绝对定位比预算多 ⇒ 必须红', () => {
    const f = fixture({ 'a.scss': '.x { position: absolute; }\n.y { position: absolute; }' });
    try {
      const budgetPath = f.writeBudget({
        canvasScaleFiles: 0,
        canvasScaleViews: 0,
        absoluteByFile: { 'a.scss': 1 },
      });
      const r = run(['--gate', '--src', f.src, '--budget', budgetPath]);
      assert.equal(r.code, 1, `超预算却放过了：\n${r.out}`);
      assert.match(r.out, /a\.scss/);
      assert.match(r.out, /超出/);
    } finally {
      f.cleanup();
    }
  });

  it('反向验证②：新出现的带绝对定位文件（预算里没有）⇒ 必须红', () => {
    const f = fixture({
      'a.scss': '.x { position: absolute; }',
      'b.scss': '.y { position: absolute; }',
    });
    try {
      const budgetPath = f.writeBudget({
        canvasScaleFiles: 0,
        canvasScaleViews: 0,
        absoluteByFile: { 'a.scss': 1 },
      });
      const r = run(['--gate', '--src', f.src, '--budget', budgetPath]);
      assert.equal(r.code, 1, `未登记的新文件却放过了：\n${r.out}`);
      assert.match(r.out, /b\.scss/);
    } finally {
      f.cleanup();
    }
  });

  it('反向验证③：多一个用固定画布的文件 ⇒ 必须红（文件数与视图数都算）', () => {
    const f = fixture({
      'a.tsx': "const s = { ['--canvas-scale' as string]: '1' };",
      'b.scss': '.x { transform: scale(var(--canvas-scale, 1)); }',
    });
    try {
      const budgetPath = f.writeBudget({
        canvasScaleFiles: 1,
        canvasScaleViews: 0,
        absoluteByFile: {},
      });
      const r = run(['--gate', '--src', f.src, '--budget', budgetPath]);
      assert.equal(r.code, 1, `画布文件数超预算却放过了：\n${r.out}`);
      assert.match(r.out, /canvasScaleFiles/);

      const r2 = run(['--gate', '--src', f.src, '--budget', budgetPath]);
      assert.equal(r2.code, 1);
    } finally {
      f.cleanup();
    }
  });

  it('反向验证④：写入侧（tsx 赋值）算一个视图，读取侧（scss var()）不算', () => {
    const f = fixture({
      'a.tsx': "const s = { ['--canvas-scale' as string]: '1' };",
      'b.scss': '.x { transform: scale(var(--canvas-scale, 1)); }',
    });
    try {
      // 文件数 2 / 视图数 1 ⇒ 绿
      const ok = f.writeBudget({
        canvasScaleFiles: 2,
        canvasScaleViews: 1,
        absoluteByFile: {},
      });
      assert.equal(run(['--gate', '--src', f.src, '--budget', ok]).code, 0);

      // 视图数预算写 0（把读取侧也当视图）⇒ 红
      const bad = f.writeBudget({
        canvasScaleFiles: 2,
        canvasScaleViews: 0,
        absoluteByFile: {},
      });
      const r = run(['--gate', '--src', f.src, '--budget', bad]);
      assert.equal(r.code, 1, `视图数超预算却放过了：\n${r.out}`);
      assert.match(r.out, /canvasScaleViews/);
    } finally {
      f.cleanup();
    }
  });

  it('反向验证⑤：把真实预算的某个数字改小 ⇒ 真实仓库必须红（证明门禁抓得住回退）', () => {
    const dir = mkdtempSync(join(tmpdir(), 'maestro-layout-budget-'));
    try {
      const tampered = join(dir, 'budget.json');
      const budget = JSON.parse(readFileSync(REAL_BUDGET, 'utf8'));
      // 砍掉一个文件的额度（模拟"有人把绝对定位加回来了，但预算被调小"）
      const [firstFile] = Object.keys(budget.absoluteByFile);
      budget.absoluteByFile[firstFile] = 0;
      writeFileSync(tampered, JSON.stringify(budget, null, 2), 'utf8');

      const r = run(['--gate', '--src', REAL_SRC, '--budget', tampered]);
      assert.equal(r.code, 1, `预算被调小却放过了（门禁抓不住回退）：\n${r.out}`);
      assert.match(r.out, /超出/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('反向验证⑥：缺预算文件 ⇒ 必须报错（不能当成"没有超预算"）', () => {
    const dir = mkdtempSync(join(tmpdir(), 'maestro-layout-nobudget-'));
    try {
      const r = run(['--gate', '--src', REAL_SRC, '--budget', join(dir, 'missing.json')]);
      assert.equal(r.code, 2, `缺预算文件应报用法/文件错误（exit 2），实际 ${r.code}：\n${r.out}`);
      assert.match(r.out, /找不到预算文件/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// ════════════════════════════════════════════════════════════════
// 3. 真实仓库：预算必须与现状一致（防止预算过期 / 被手改）
// ════════════════════════════════════════════════════════════════

describe('布局棘轮 · 真实仓库', () => {
  it('提交的预算文件与仓库现状一致（门禁绿）', () => {
    const r = run(['--gate']);
    assert.equal(r.code, 0, `真实仓库的布局棘轮红了：\n${r.out}`);
  });

  it('--write-budget 幂等：重新生成的内容与仓库里已提交的一致', () => {
    const dir = mkdtempSync(join(tmpdir(), 'maestro-layout-idem-'));
    try {
      const copy = join(dir, 'budget.json');
      copyFileSync(REAL_BUDGET, copy);
      const before = readFileSync(copy, 'utf8');
      // 写到副本，再和仓库里的比
      const r = run(['--write-budget', '--src', REAL_SRC, '--budget', copy]);
      assert.equal(r.code, 0, `--write-budget 失败：\n${r.out}`);
      const after = readFileSync(copy, 'utf8');
      // 仓库里的 budget 带 _comment / reason，副本没有 —— 只比数字部分
      const pick = (s) => {
        const o = JSON.parse(s);
        return JSON.stringify({
          canvasScaleFiles: o.canvasScaleFiles,
          canvasScaleViews: o.canvasScaleViews,
          absoluteByFile: o.absoluteByFile,
        });
      };
      assert.equal(pick(after), pick(before), '预算数字与仓库现状不一致（基线过期了）');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('画布视图数 = ADR-132 的迁移对象数（7 个视图）', () => {
    const r = run(['--json']);
    assert.equal(r.code, 0);
    const data = JSON.parse(r.out);
    assert.equal(data.actual.canvasScaleViews, 7, '画布视图数变了（迁完一个就下调预算）');
    assert.equal(data.actual.canvasScaleFiles, 14, '画布相关文件数变了（迁完一个就下调预算）');
  });
});
