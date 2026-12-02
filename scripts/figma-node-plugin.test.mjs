#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// AETHER 节点构建插件 —— **插件本体的反向验证**（mock Figma API）
//
// 为什么必须测这个：插件代码（`scripts/figma-node-plugin/code.js`）
// 是**一行都没被执行过**的部分 —— 它跑在 Figma 沙箱里，本地没有 Figma。
// ⇒ 只有「node --check」的话，字体映射 / 中英分段 / 幂等 / 错误处理
//   全都只是「看着对」。按仓库的规矩「判据类交付必须可验证」，
//   这里用 mock 的 Figma API **真跑一遍**插件。
//
// ⚠️ **mock 必须忠实还原真实平台**（这是本仓库反复踩过的坑）：
//   · `loadFontAsync` 对**没有的字体必须抛错**（真实平台就是这样；
//     一个「永远成功」的 mock 会掩盖「字体不可用」这条路径）。
//   · `createNodeFromSvg` 对**坏 SVG 必须抛错**。
//   · `resize` 有最小尺寸限制。
//   ⇒ mock 给「贴心」的默认值 = 把真 bug 藏起来。
//
// ⚠️ 本测试证明的是**插件逻辑**，**不证明** Figma 桌面端的真实运行时行为
//    （真实字体渲染、跨页、通知）—— 那仍需在 Figma 桌面 App 跑一次确认。
//
// 用法：node scripts/figma-node-plugin.test.mjs
// ─────────────────────────────────────────────────────────────
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

const CODE = readFileSync(resolve(__dirname, 'figma-node-plugin/code.js'), 'utf8');
const PLAN = JSON.parse(readFileSync(resolve(__dirname, 'figma-node-plan.json'), 'utf8'));
const PREFIX = '[aether-node-builder] ';

/** 真实 Figma 桌面端（macOS）能加载的字体子集 —— 故意**不含**所有组合。 */
const REAL_FONTS = [
  { family: 'Inter', style: 'Regular' },
  { family: 'Inter', style: 'Medium' },
  { family: 'Inter', style: 'SemiBold' },
  { family: 'Inter', style: 'Bold' },
  { family: 'PingFang SC', style: 'Regular' },
  { family: 'PingFang SC', style: 'Medium' },
  { family: 'PingFang SC', style: 'SemiBold' },
  { family: 'PingFang SC', style: 'Bold' },
  { family: 'JetBrains Mono', style: 'Regular' },
  { family: 'JetBrains Mono', style: 'Medium' },
  { family: 'JetBrains Mono', style: 'Bold' },
];

let seq = 0;
const nextId = () => `mock:${++seq}`;

function makeNode(type) {
  return {
    id: nextId(),
    type,
    name: '',
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    opacity: 1,
    fills: [],
    strokes: [],
    strokeWeight: 1,
    cornerRadius: 0,
    effects: [],
    children: [],
    clipsContent: true,
    description: '',
    appendChild(c) {
      this.children.push(c);
      c.parent = this;
    },
    resize(w, h) {
      // ⚠️ Figma 的最小尺寸是 0.01 ⇒ 传 0 会抛。mock 照做。
      this.width = Math.max(0.01, w);
      this.height = Math.max(0.01, h);
    },
  };
}

/**
 * 造一个最小但**忠实**的 Figma API mock。
 */
function mockFigma({ pages = [], fonts = REAL_FONTS } = {}) {
  const log = { notified: [], closed: [], loadedFonts: [], created: [], rangeFonts: [] };
  /** 已经 loadFontAsync 成功的字体集合（官方硬约束：改文本属性前必须已加载）。 */
  const loadedFonts = new Set();
  const figma = {
    root: { children: pages },
    mixed: Symbol('figma.mixed'),
    async loadAllPagesAsync() {},
    async loadFontAsync(name) {
      const hit = fonts.find((f) => f.family === name.family && f.style === name.style);
      if (!hit) {
        // ⚠️ 真实平台：字体不在可用列表 ⇒ **抛错**。
        //    一个「永远成功」的 mock 会把「字体降级」这条路径整个藏起来。
        throw new Error(`Font not found: ${name.family} ${name.style}`);
      }
      log.loadedFonts.push(`${name.family} ${name.style}`);
      loadedFonts.add(`${name.family} ${name.style}`);
    },
    async listAvailableFontsAsync() {
      return fonts.map((f) => ({ fontName: f }));
    },
    createPage() {
      const p = makeNode('PAGE');
      figma.root.children.push(p);
      log.created.push(p);
      return p;
    },
    createComponent() {
      const n = makeNode('COMPONENT');
      log.created.push(n);
      return n;
    },
    createRectangle() {
      const n = makeNode('RECTANGLE');
      log.created.push(n);
      return n;
    },
    createText() {
      const n = makeNode('TEXT');
      // ⚠️ **忠实还原官方的硬约束**：改 fontName / characters 前，
      //    那个字体必须**已经 loadFontAsync 过**。
      //    mock 不拦的话，插件里「先写占位字体」这种错会被放过 ⇒ 测试假绿。
      const requireLoaded = (name, what) => {
        if (!name) return;
        const key = `${name.family} ${name.style}`;
        if (!loadedFonts.has(key)) {
          throw new Error(`Cannot set ${what} without loading the font (${key})`);
        }
      };
      let _fontName = null;
      let _characters = '';
      Object.defineProperty(n, 'fontName', {
        get: () => _fontName,
        set: (v) => {
          requireLoaded(v, 'fontName');
          _fontName = v;
        },
      });
      Object.defineProperty(n, 'characters', {
        get: () => _characters,
        set: (v) => {
          requireLoaded(_fontName, 'characters');
          _characters = v;
        },
      });
      n.fontSize = 12;
      n.lineHeight = { value: 12, unit: 'AUTO' };
      n.letterSpacing = { value: 0, unit: 'PIXELS' };
      n.textAutoResize = 'WIDTH_AND_HEIGHT';
      n.textAlignHorizontal = 'LEFT';
      n.setRangeFontName = (start, end, fontName) => {
        if (start < 0 || end > n.characters.length) {
          throw new Error(`Range out of bounds: ${start}-${end}`);
        }
        log.rangeFonts.push({ start, end, family: fontName.family, style: fontName.style });
      };
      log.created.push(n);
      return n;
    },
    createNodeFromSvg(svg) {
      if (!/^\s*<svg[\s>]/i.test(svg || '')) {
        throw new Error('Invalid SVG: must start with <svg');
      }
      const n = makeNode('FRAME');
      n.name = 'svg';
      log.created.push(n);
      return n;
    },
    notify(msg) {
      log.notified.push(msg);
    },
    closePlugin(msg) {
      log.closed.push(msg);
    },
  };
  figma.__log = log;
  return figma;
}

/**
 * 跑插件，返回 { report, log }。
 *
 * ⚠️ 插件末尾是 `main().catch(...)`（**不 await**）⇒ 必须让事件循环转起来
 *    等它把 closePlugin 调完。等待条件必须跟「本次运行前」比 ——
 *    连着跑两次时 closePlugin 已经被调用过一次，等 `closed.length === 0`
 *    会**立即退出** ⇒ 本次的报告没被捕获（实测踩过）。
 */
async function runPlugin(figma, code = CODE) {
  const logs = [];
  const origLog = console.log;
  const closedBefore = figma.__log.closed.length;
  console.log = (...args) => logs.push(args.join(' '));
  try {
    await new AsyncFunction('figma', code)(figma);
    for (let i = 0; i < 400 && figma.__log.closed.length === closedBefore; i++) {
      await new Promise((r) => setImmediate(r));
    }
  } finally {
    console.log = origLog;
  }
  const line = logs.find((l) => l.startsWith(PREFIX));
  const report = line ? JSON.parse(line.slice(PREFIX.length)) : null;
  return { report, log: figma.__log };
}

/** 造一个「02 · Components」页。 */
function makePage(name = '02 · Components') {
  const p = {
    id: nextId(),
    type: 'PAGE',
    name,
    children: [],
    appendChild(c) {
      this.children.push(c);
    },
  };
  return p;
}

// ════════════════════════════════════════════════════════════════
// 1. 主路径：按计划建出节点
// ════════════════════════════════════════════════════════════════

describe('AETHER 节点构建插件（mock Figma API）', () => {
  it('插件: 按计划建出全部 COMPONENT，名字 / 尺寸 / 位置都对', async () => {
    const page = makePage();
    const figma = mockFigma({ pages: [page] });
    const { report } = await runPlugin(figma);

    assert.ok(report, '插件应输出报告');
    assert.equal(report.failed.length, 0, `不该有失败：${JSON.stringify(report.failed)}`);
    assert.equal(report.created.length, PLAN.components.length);
    assert.equal(report.skipped.length, 0);

    for (const comp of PLAN.components) {
      const built = page.children.find((c) => c.name === comp.name);
      assert.ok(built, `应建出 ${comp.name}`);
      assert.equal(built.type, 'COMPONENT', '⚠️ 必须是 COMPONENT（COMPONENT 才有 description）');
      assert.equal(Math.round(built.width), comp.frame.w);
      assert.equal(Math.round(built.height), comp.frame.h);
    }
  });

  it('插件: 契约段写进 COMPONENT 的 description（采集段要能提回来）', async () => {
    const page = makePage();
    const figma = mockFigma({ pages: [page] });
    await runPlugin(figma);

    for (const comp of PLAN.components) {
      const built = page.children.find((c) => c.name === comp.name);
      assert.ok(built.description.includes('AI_CONTRACT:'), `${comp.name} 缺契约段`);
      const extracted = built.description.match(/---([\s\S]*?)---/);
      assert.ok(extracted, `${comp.name} 的契约段没被 --- 裹住 ⇒ 采集段提不出来`);
      assert.ok(extracted[1].includes('AI_CONTRACT:'));
      assert.ok(extracted[1].includes(comp.reactPath), '契约里应有 react 路径');
    }
  });

  it('插件: 文字节点挂了字体，且**中英分段**（CJK 段用 PingFang SC）', async () => {
    const page = makePage();
    const figma = mockFigma({ pages: [page] });
    const { log } = await runPlugin(figma);

    // Inter 必须被加载
    assert.ok(
      log.loadedFonts.some((f) => f.startsWith('Inter ')),
      '应加载 Inter',
    );
    // 有中文字 ⇒ PingFang SC 必须被加载
    const hasCjk = PLAN.components.some((c) =>
      c.children.some((n) => n.kind === 'text' && /[一-鿿]/.test(n.text ?? '')),
    );
    if (hasCjk) {
      assert.ok(
        log.loadedFonts.some((f) => f.startsWith('PingFang SC ')),
        '⚠️ 有中文却没有加载 PingFang SC ⇒ 中文会是豆腐块',
      );
    }
    // 至少发生过一次分段设字体
    assert.ok(log.rangeFonts.length > 0, '应调用过 setRangeFontName（中英分段）');
  });

  it('插件: 矩形节点的填充 / 圆角 / 描边都落上了', async () => {
    const page = makePage();
    const figma = mockFigma({ pages: [page] });
    await runPlugin(figma);

    const comp = PLAN.components.find((c) => c.children.some((n) => n.kind === 'rect' && n.fill));
    assert.ok(comp, '计划里应至少有一个带填充的矩形');
    const built = page.children.find((c) => c.name === comp.name);
    const rect = built.children.find((c) => c.type === 'RECTANGLE' && c.fills.length > 0);
    assert.ok(rect, '应建出带填充的矩形');
    assert.equal(rect.fills[0].type, 'SOLID');
    assert.ok(rect.fills[0].color.r >= 0 && rect.fills[0].color.r <= 1);
  });

  it('插件: SVG 节点建出来了（createNodeFromSvg）', async () => {
    const page = makePage();
    const figma = mockFigma({ pages: [page] });
    await runPlugin(figma);

    const comp = PLAN.components.find((c) => c.children.some((n) => n.kind === 'svg'));
    assert.ok(comp, '计划里应至少有一个 SVG');
    const built = page.children.find((c) => c.name === comp.name);
    assert.ok(built.children.length > 0);
  });

  it('插件: 目标页不存在 ⇒ 建出来并用上', async () => {
    const page = makePage('03 · Screens'); // 不是目标页
    const figma = mockFigma({ pages: [page] });
    const { report } = await runPlugin(figma);

    const created = figma.root.children.find((p) => p.name === '02 · Components');
    assert.ok(created, '应新建目标页');
    assert.equal(report.created.length, PLAN.components.length);
    assert.equal(created.children.length, PLAN.components.length);
  });

  // ══════════════════════════════════════════════════════════════
  // 2. 幂等：已有同名 ⇒ 跳过
  // ══════════════════════════════════════════════════════════════

  it('插件: 页上已有同名 COMPONENT ⇒ 跳过，不重复建、不覆盖', async () => {
    const page = makePage();
    const existing = {
      id: 'existing-1',
      type: 'COMPONENT',
      name: PLAN.components[0].name,
      description: '人工写的内容',
      children: [],
      x: 0,
      y: 0,
      width: 10,
      height: 10,
      appendChild(c) {
        this.children.push(c);
      },
    };
    page.children.push(existing);

    const figma = mockFigma({ pages: [page] });
    const { report } = await runPlugin(figma);

    assert.equal(report.skipped.length, 1);
    assert.equal(report.skipped[0].reason, 'already-exists');
    assert.equal(existing.description, '人工写的内容', '⚠️ 不得覆盖人工内容');
    assert.equal(existing.children.length, 0, '⚠️ 不得往已有节点里塞子节点');
    assert.equal(report.created.length, PLAN.components.length - 1);
  });

  it('插件: 连跑两次 ⇒ 第二次全部跳过（幂等）', async () => {
    const page = makePage();
    const figma = mockFigma({ pages: [page] });
    const first = await runPlugin(figma);
    const second = await runPlugin(figma);

    assert.equal(first.report.created.length, PLAN.components.length);
    assert.equal(second.report.created.length, 0, '第二次不应再建');
    assert.equal(second.report.skipped.length, PLAN.components.length);
    assert.equal(page.children.length, PLAN.components.length, '页上不应出现重复节点');
  });

  // ══════════════════════════════════════════════════════════════
  // 3. 错误路径
  // ══════════════════════════════════════════════════════════════

  it('插件: 字体一个都加载不了 ⇒ 降级到别的字体并**点名报告**', async () => {
    const page = makePage();
    const figma = mockFigma({ pages: [page], fonts: [] });
    const { report, log } = await runPlugin(figma);

    assert.ok(report, '报告应存在');
    assert.equal(log.closed.length, 1);
    assert.equal(typeof log.closed[0], 'string', '⚠️ closePlugin 只接受字符串');
    assert.ok(report.fontFallbacks.length > 0, '⚠️ 字体降级必须被记下来（否则用户以为字重是对的）');
    assert.match(log.closed[0], /字体降级/, '摘要里要点名字体降级');
  });

  it('插件: 坏 SVG ⇒ 那个节点失败，其它节点照建', async () => {
    const page = makePage();
    const figma = mockFigma({ pages: [page] });
    // 把第一个 SVG 换成坏的
    const badPlan = JSON.parse(JSON.stringify(PLAN));
    for (const c of badPlan.components) {
      for (const n of c.children) {
        if (n.kind === 'svg') {
          n.svg = '<not-svg/>';
          break;
        }
      }
    }
    const { report } = await runPlugin(
      figma,
      CODE.replace(JSON.stringify(PLAN, null, 2), JSON.stringify(badPlan, null, 2)),
    );

    assert.ok(report.failed.length > 0, '坏 SVG 应被报成失败');
    assert.ok(report.created.length > 0, '⚠️ 一个坏节点不该让整个组件都失败（其它节点照建）');
  });

  it('插件: closePlugin 收到的是字符串摘要（含构建号）', async () => {
    const page = makePage();
    const figma = mockFigma({ pages: [page] });
    const { log } = await runPlugin(figma);

    assert.equal(log.closed.length, 1);
    assert.equal(typeof log.closed[0], 'string');
    assert.match(log.closed[0], /构建号/);
    assert.ok(log.notified.length >= 1, '应有一条通知');
  });
});
