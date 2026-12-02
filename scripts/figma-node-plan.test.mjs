#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────
// AETHER 节点计划 —— **纯函数**单测
//
// 为什么必须测这个：`scripts/figma-node-plan.mjs` 把计划**内联**进插件 code.js，
//   插件跑在 Figma 沙箱里，**没法在 Figma 里跑单测**。
//   ⇒ 这段逻辑（字体映射 / 中英分段 / 带框文字垫矩形）算错了，
//     只能等真机跑一次才暴露 —— 那时已经往设计稿里写进错东西了。
//
// 用法：node scripts/figma-node-plan.test.mjs
// ─────────────────────────────────────────────────────────────
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  weightToStyle,
  resolveFigmaFont,
  splitRuns,
  planNodesFor,
  buildContract,
  buildNodePlan,
  PROPS_BY_COMPONENT,
  CJK_FAMILY,
} from './lib/figma-node-plan.mjs';

describe('AETHER 节点计划（纯函数）', () => {
  // ══════════════════════════════════════════════════════════════
  // 1. 字重 → Figma style
  // ══════════════════════════════════════════════════════════════

  it('字重映射：400→Regular / 500→Medium / 600→SemiBold / 700→Bold', () => {
    assert.equal(weightToStyle('400'), 'Regular');
    assert.equal(weightToStyle('500'), 'Medium');
    assert.equal(weightToStyle('600'), 'SemiBold');
    assert.equal(weightToStyle('700'), 'Bold');
  });

  it('字重映射：未知字重退到 Regular（不抛）', () => {
    assert.equal(weightToStyle('999'), 'Regular');
    assert.equal(weightToStyle(undefined), 'Regular');
  });

  // ══════════════════════════════════════════════════════════════
  // 2. CSS 字体栈 → Figma 字体名
  // ══════════════════════════════════════════════════════════════

  it('字体栈：Inter 栈 ⇒ Inter（不是整串栈）', () => {
    const f = resolveFigmaFont('Inter, "PingFang SC", system-ui, sans-serif', '600');
    assert.equal(f.family, 'Inter');
    assert.equal(f.style, 'SemiBold');
  });

  it('字体栈：`ui-monospace` 是 CSS 泛型名 ⇒ 必须映射到 JetBrains Mono', () => {
    // ⚠️ Figma 里**没有** ui-monospace 这个字体 ⇒ 直接用会 load 失败。
    const f = resolveFigmaFont(
      'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
      '400',
    );
    assert.equal(f.family, 'JetBrains Mono');
    assert.equal(f.style, 'Regular');
  });

  it('字体栈：栈里没有 Inter 也没有 mono ⇒ 取第一项并去引号', () => {
    const f = resolveFigmaFont('"Helvetica Neue", Arial, sans-serif', '400');
    assert.equal(f.family, 'Helvetica Neue');
  });

  // ══════════════════════════════════════════════════════════════
  // 3. 中英分段（Inter 没有中文字形 ⇒ 必须分段）
  // ══════════════════════════════════════════════════════════════

  it('中英分段：中文段换 PingFang SC，拉丁段留 Inter', () => {
    const runs = splitRuns('DeepSeek 解析', 'Inter');
    assert.equal(runs.length, 2);
    // ⚠️ 空格归**前一段**（拉丁段）：切分点是第一个 CJK 字符，
    //    空格在两种字体里长得一样，归哪边都不影响渲染。
    assert.deepEqual(runs[0], { start: 0, end: 9, family: 'Inter' });
    assert.deepEqual(runs[1], { start: 9, end: 11, family: CJK_FAMILY });
  });

  it('中英分段：纯拉丁 ⇒ 只有一段', () => {
    const runs = splitRuns('Space', 'Inter');
    assert.equal(runs.length, 1);
    assert.equal(runs[0].family, 'Inter');
  });

  it('中英分段：纯中文 ⇒ 只有一段（全是 CJK 字体）', () => {
    const runs = splitRuns('快捷键', 'Inter');
    assert.equal(runs.length, 1);
    assert.equal(runs[0].family, CJK_FAMILY);
  });

  it('中英分段：⚠️ 空的 runs 不该让插件崩（空文本）', () => {
    assert.deepEqual(splitRuns('', 'Inter'), []);
  });

  // ══════════════════════════════════════════════════════════════
  // 4. 带框/底色的文字 ⇒ 先垫矩形
  // ══════════════════════════════════════════════════════════════

  it('带边框的文字（<kbd>）⇒ 垫一个矩形 + 一个文字节点', () => {
    const out = planNodesFor({
      kind: 'text',
      tag: 'kbd',
      cls: 'rounded border px-1.5',
      rect: { x: 30, y: 109, w: 36, h: 16 },
      boxRect: { x: 24, y: 104, w: 48, h: 26 },
      text: 'Space',
      color: { r: 255, g: 255, b: 255, a: 1 },
      font: {
        stack: 'Inter',
        weight: '400',
        size: 12,
        lineHeight: 16,
        lineHeightUnit: 'px',
        letterSpacing: 0,
      },
      fill: null,
      stroke: { r: 255, g: 255, b: 255, a: 0.1, width: 1 },
      radius: 6,
    });
    assert.equal(out.length, 2, '应产出 2 个节点');
    assert.equal(out[0].kind, 'rect', '第一个应是垫底矩形');
    assert.equal(out[1].kind, 'text');
  });

  it('垫底矩形用**完整外框** boxRect（不是内容盒）', () => {
    const out = planNodesFor({
      kind: 'text',
      tag: 'kbd',
      cls: 'x',
      rect: { x: 30, y: 109, w: 36, h: 16 },
      boxRect: { x: 24, y: 104, w: 48, h: 26 },
      text: 'Space',
      color: null,
      font: {
        stack: 'Inter',
        weight: '400',
        size: 12,
        lineHeight: null,
        lineHeightUnit: 'normal',
        letterSpacing: 0,
      },
      fill: null,
      stroke: { r: 0, g: 0, b: 0, a: 1, width: 1 },
      radius: 6,
    });
    assert.equal(out[0].x, 24);
    assert.equal(out[0].y, 104);
    assert.equal(out[0].w, 48);
    assert.equal(out[0].h, 26);
  });

  it('没有框也没有底色的文字 ⇒ 只产出一个文字节点', () => {
    const out = planNodesFor({
      kind: 'text',
      tag: 'p',
      cls: 'text-sm',
      rect: { x: 24, y: 48, w: 528, h: 20 },
      text: '说明',
      color: { r: 1, g: 2, b: 3, a: 1 },
      font: {
        stack: 'Inter',
        weight: '400',
        size: 14,
        lineHeight: 20,
        lineHeightUnit: 'px',
        letterSpacing: 0,
      },
      fill: null,
      stroke: null,
      radius: 0,
    });
    assert.equal(out.length, 1);
    assert.equal(out[0].kind, 'text');
    assert.equal(out[0].text, '说明');
  });

  it('SVG 节点原样带过 svg 串', () => {
    const out = planNodesFor({
      kind: 'svg',
      tag: 'svg',
      cls: 'x',
      rect: { x: 1, y: 2, w: 16, h: 16 },
      svg: '<svg viewBox="0 0 24 24"></svg>',
    });
    assert.equal(out.length, 1);
    assert.equal(out[0].kind, 'svg');
    assert.ok(out[0].svg.includes('viewBox'));
  });

  // ══════════════════════════════════════════════════════════════
  // 5. 契约
  // ══════════════════════════════════════════════════════════════

  it('契约段用 `---` 裹住（采集段靠 /---([\\s\\S]*?)---/ 提取）', () => {
    const recipe = { figmaName: 'Modal/Shortcut', reactPath: 'packages/x/ShortcutModal.tsx' };
    const c = buildContract(recipe);
    assert.ok(c.startsWith('---\n'), '契约段应放最前面');
    assert.ok(c.includes('AI_CONTRACT:'));
    assert.ok(c.includes('packages/x/ShortcutModal.tsx'));
    assert.ok(c.includes('draft: true'), '机器起草的契约必须标 draft');
  });

  it('契约里的 props 来自手抄的 Props interface（不是编的）', () => {
    const c = buildContract({ figmaName: 'Modal/Shortcut', reactPath: 'x.tsx' });
    assert.ok(c.includes('open: boolean'));
    assert.ok(c.includes('onClose: function'));
  });

  it('⚠️ 未知组件的 props 落成 {}（不编造字段）', () => {
    const c = buildContract({ figmaName: 'Modal/Nope', reactPath: 'x.tsx' });
    assert.ok(c.includes('props: {}'));
  });

  it('7 个组件的 props 都有登记', () => {
    for (const name of Object.keys(PROPS_BY_COMPONENT)) {
      assert.ok(PROPS_BY_COMPONENT[name].length > 2, `${name} 的 props 不该是空`);
    }
  });

  // ══════════════════════════════════════════════════════════════
  // 6. 整份计划
  // ══════════════════════════════════════════════════════════════

  it('buildNodePlan：采集失败的组件被跳过，不进计划', () => {
    const spec = {
      recipes: [
        {
          id: 'a',
          ok: true,
          dialog: { w: 10, h: 20 },
          dialogRoot: { fill: null, radius: 0 },
          nodes: [],
        },
        { id: 'b', ok: false, error: 'boom' },
      ],
    };
    const plan = buildNodePlan(spec, [
      { id: 'a', figmaName: 'X/A', reactPath: 'a.tsx' },
      { id: 'b', figmaName: 'X/B', reactPath: 'b.tsx' },
    ]);
    assert.equal(plan.components.length, 1);
    assert.equal(plan.components[0].name, 'X/A');
    assert.equal(plan.skipped.length, 1);
    assert.equal(plan.skipped[0].reason, 'capture-failed');
  });

  it('buildNodePlan：没采到的组件也跳过（reason=not-captured）', () => {
    const plan = buildNodePlan({ recipes: [] }, [
      { id: 'z', figmaName: 'X/Z', reactPath: 'z.tsx' },
    ]);
    assert.equal(plan.components.length, 0);
    assert.equal(plan.skipped[0].reason, 'not-captured');
  });
});
