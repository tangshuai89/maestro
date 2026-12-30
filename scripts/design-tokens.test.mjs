import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  lengthCss,
  parseTokenId,
  cssVarsOf,
  figmaVariableName,
  figmaTextStyleName,
  renderTokensCss,
  renderTailwind,
  renderComponentProps,
  renderPaletteParams,
} from './lib/design-tokens.mjs';

const fixture = {
  tokens: {
    'color.page': { type: 'color', value: { light: '#ece2cd', dark: '#1b1815' } },
    'color.ink2': { type: 'color', value: { light: '#5a5448', dark: '#b3a996' } },
    'font.serif': { type: 'fontFamily', value: "'Songti SC', serif" },
    'font.serif-ja': { type: 'fontFamily', value: "'Yu Mincho', serif" },
    'type.title': {
      type: 'textStyle',
      font: 'serif',
      weight: 900,
      size: { min: 27, max: 108, vw: 6.6, vh: 11.2 },
      lineHeight: 1.1,
    },
    'type.row': { type: 'textStyle', font: 'serif', weight: 600, size: 18, lineHeight: 1.35 },
    'space.1': { type: 'dimension', value: 4 },
    'space.pad': { type: 'dimension', value: { min: 24, max: 56, vw: 3.4 } },
    'radius.focus': { type: 'dimension', value: 2 },
  },
};

test('lengthCss：固定值写 px，随窗口变的写 clamp()', () => {
  assert.equal(lengthCss(14), '14px');
  assert.equal(lengthCss({ min: 24, max: 56, vw: 3.4 }), 'clamp(24px, 3.4vw, 56px)');
  assert.equal(
    lengthCss({ min: 27, max: 108, vw: 6.6, vh: 11.2 }),
    'clamp(27px, min(6.6vw, 11.2vh), 108px)',
  );
});

test('parseTokenId 拆分 id 并拒绝未知类别', () => {
  assert.deepEqual(parseTokenId('color.page'), { category: 'color', name: 'page' });
  assert.deepEqual(parseTokenId('font.serif-ja'), { category: 'font', name: 'serif-ja' });
  assert.throws(() => parseTokenId('motion.fast'), /未知 token 类别/);
  assert.throws(() => parseTokenId('page'), /非法 token id/);
});

test('cssVarsOf 按 spec §2.1 映射', () => {
  assert.deepEqual(cssVarsOf('color.page'), ['--page']);
  assert.deepEqual(cssVarsOf('color.accent-text'), ['--accent-text']);
  assert.deepEqual(cssVarsOf('font.serif'), ['--serif']);
  assert.deepEqual(cssVarsOf('type.page'), ['--fs-page', '--lh-page']);
  assert.deepEqual(cssVarsOf('space.gap-left'), ['--space-gap-left']);
  assert.deepEqual(cssVarsOf('radius.focus'), ['--radius-focus']);
});

test('figmaVariableName / figmaTextStyleName', () => {
  assert.equal(figmaVariableName('color.page'), 'Maestro/color/page');
  assert.equal(figmaVariableName('space.pad'), 'Maestro/space/pad');
  assert.equal(figmaVariableName('font.serif'), null);
  assert.equal(figmaTextStyleName('type.title'), 'Maestro/Type/title');
  assert.equal(figmaTextStyleName('color.page'), null);
});

test('renderTokensCss 产出 :root 和暗色两块，字号间距连续变化', () => {
  const css = renderTokensCss(fixture);
  assert.match(css, /:root \{\n  --page: #ece2cd;\n  --ink2: #5a5448;/);
  assert.match(css, /  --serif: 'Songti SC', serif;/);
  assert.match(
    css,
    /  --fs-title: clamp\(27px, min\(6\.6vw, 11\.2vh\), 108px\);\n  --lh-title: 1\.1;/,
  );
  assert.match(css, /  --space-1: 4px;\n  --space-pad: clamp\(24px, 3\.4vw, 56px\);/);
  assert.match(css, /\[data-theme="dark"\] \{\n  --page: #1b1815;\n  --ink2: #b3a996;\n\}/);
  assert.doesNotMatch(css, /@media/); // 没有按窗口宽度一刀切的那一档
});

test('renderTokensCss 把颜色注册成 @property，换歌时才能渐变', () => {
  const css = renderTokensCss(fixture);
  assert.match(
    css,
    /@property --page \{\n  syntax: '<color>';\n  inherits: true;\n  initial-value: #ece2cd;\n\}/,
  );
  assert.equal(css.match(/@property /g).length, 2); // 只有颜色需要
});

test('renderTailwind 导出的文件能直接 require', () => {
  const module = { exports: {} };
  new Function('module', renderTailwind(fixture))(module);
  assert.deepEqual(module.exports, {
    colors: { page: 'var(--page)', ink2: 'var(--ink2)' },
    fontFamily: { serif: 'var(--serif)', 'serif-ja': 'var(--serif-ja)' },
    fontSize: {
      title: ['var(--fs-title)', { lineHeight: 'var(--lh-title)' }],
      row: ['var(--fs-row)', { lineHeight: 'var(--lh-row)' }],
    },
    spacing: { 1: 'var(--space-1)', pad: 'var(--space-pad)' },
    borderRadius: { focus: 'var(--radius-focus)' },
  });
});

test('renderPaletteParams 把取色参数原样交给运行时', () => {
  const palette = {
    contrast: { ink: { on: 'page', min: 7 } },
    page: { light: { L: [0.962, 0.962], C: 0.011 } },
  };
  const ts = renderPaletteParams(palette);
  const body = ts.match(/export const paletteParams = ([\s\S]*) as const;/)[1];
  assert.deepEqual(JSON.parse(body), palette);
});

test('renderComponentProps 生成组件 id 与变体联合类型', () => {
  const ts = renderComponentProps({
    masthead: {
      title: '报头',
      code: 'src/ds/layout/Masthead.tsx',
      figma: 'Masthead',
      variants: {},
    },
    'lyric-line': {
      title: '歌词行',
      code: 'src/ds/lyrics/LyricLine.tsx',
      figma: 'LyricLine',
      variants: { tone: ['normal', 'current'] },
    },
  });
  assert.match(
    ts,
    /export const designComponentIds = \[\n  'masthead',\n  'lyric-line',\n\] as const;/,
  );
  assert.match(ts, /'lyric-line': \{\n  tone: 'normal' \| 'current';\n  \};/);
  assert.doesNotMatch(ts, /'masthead': \{/); // 无变体的组件不进 DesignComponentVariants
});
