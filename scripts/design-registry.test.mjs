import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import {
  readDesign,
  codePathOf,
  figmaFrameName,
  mockUrlOf,
  validateDesign,
  buildTrace,
  generateAll,
} from './lib/design-registry.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const screen = {
  id: 'library-night',
  group: '红心库',
  title: '系统是深色时',
  theme: 'dark',
  size: [1440, 900],
  page: 'index.html',
  view: 'library',
  sub: '',
  song: 2,
};

const good = () => ({
  tokens: {
    'color.page': { type: 'color', value: { light: '#ffffff', dark: '#000000' } },
    'color.ink': { type: 'color', value: { light: '#000000', dark: '#ffffff' } },
    'font.serif': { type: 'fontFamily', value: 'serif' },
    'type.row': { type: 'textStyle', font: 'serif', weight: 600, size: 18, lineHeight: 1.35 },
    'space.pad': { type: 'dimension', value: { min: 24, max: 56, vw: 3.4 } },
  },
  palette: {
    contrast: { ink: { on: 'page', min: 7 } },
    page: { light: { L: [0.962, 0.962], C: 0.011 } },
  },
  components: {
    demo: { title: '示例', code: 'src/ds/Demo.tsx', figma: 'Demo', variants: { tone: ['a'] } },
  },
  screens: [structuredClone(screen)],
  rewriteAllowlist: { max: 1, ids: ['demo'] },
});

/** 在一份合格的设计源上改一处，返回校验结果 */
const errorsAfter = (change) => {
  const design = good();
  change(design);
  return validateDesign(design);
};

test('仓库里的 design/ 通过 schema 校验', () => {
  const design = readDesign(join(REPO, 'design'));
  assert.deepEqual(validateDesign(design), []);
  assert.equal(design.screens.length, 75);
});

test('codePathOf / figmaFrameName / mockUrlOf', () => {
  assert.equal(
    codePathOf({ code: 'src/ds/ui/Button.tsx' }),
    'packages/renderer/src/ds/ui/Button.tsx',
  );
  assert.equal(figmaFrameName(screen), 'library-night · Dark · 1440×900');
  assert.equal(mockUrlOf(screen), 'mock/index.html#view=library&sub=&song=2&theme=dark');
});

test('buildTrace 绑定三个名字空间', () => {
  const trace = buildTrace(good());
  assert.deepEqual(
    trace.tokens.find((t) => t.id === 'color.page'),
    {
      id: 'color.page',
      type: 'color',
      cssVars: ['--page'],
      figmaVariable: 'Maestro/color/page',
      figmaTextStyle: null,
    },
  );
  assert.equal(trace.components[0].code, 'packages/renderer/src/ds/Demo.tsx');
  assert.deepEqual(trace.screens[0], {
    id: 'library-night',
    group: '红心库',
    title: '系统是深色时',
    theme: 'dark',
    size: [1440, 900],
    mock: 'mock/index.html#view=library&sub=&song=2&theme=dark',
    figmaFrame: 'library-night · Dark · 1440×900',
  });
});

test('generateAll 返回六个生成物', () => {
  assert.deepEqual(Object.keys(generateAll(good())).sort(), [
    'component-props.ts',
    'palette-params.ts',
    'screens.js',
    'tailwind.tokens.cjs',
    'tokens.css',
    'trace.json',
  ]);
});

test('screens.js 按分组给参考稿用，顺序和 screens.json 一致', () => {
  const design = good();
  design.screens.push({ ...screen, id: 'mini', group: '小窗口', page: 'windows.html' });
  design.screens.push({ ...screen, id: 'library', theme: 'light' });
  const target = {};
  new Function('globalThis', generateAll(design)['screens.js'])(target);
  assert.deepEqual(
    target.FRAMES.map((g) => [g.group, g.items.map((f) => f.id)]),
    [
      ['红心库', ['library-night', 'library']],
      ['小窗口', ['mini']],
    ],
  );
  assert.deepEqual(target.FRAMES[0].items[0], {
    id: 'library-night',
    title: '系统是深色时',
    state: { view: 'library', sub: '', i: 2, theme: 'dark' },
    w: 1440,
    h: 900,
    file: 'index.html',
  });
});

test('validateDesign：合格的设计源没有错误', () => {
  assert.deepEqual(
    errorsAfter(() => {}),
    [],
  );
});

for (const [name, change, expected] of [
  ['颜色缺暗色', (d) => delete d.tokens['color.ink'].value.dark, /color\.ink.*light.*dark/],
  [
    '颜色不是六位 hex',
    (d) => (d.tokens['color.ink'].value.dark = 'rgba(0,0,0,.5)'),
    /color\.ink.*#rrggbb/,
  ],
  ['字体不存在', (d) => (d.tokens['type.row'].font = 'nope'), /type\.row.*font "nope"/],
  ['间距写成字符串', (d) => (d.tokens['space.pad'].value = '8px'), /space\.pad.*value/],
  [
    '最小值不小于最大值',
    (d) => (d.tokens['space.pad'].value = { min: 56, max: 24, vw: 3 }),
    /space\.pad.*min.*max/,
  ],
  ['连续值没有比例', (d) => (d.tokens['type.row'].size = { min: 12, max: 24 }), /type\.row.*vw/],
  ['还在写 compactSize', (d) => (d.tokens['type.row'].compactSize = 12), /type\.row.*compactSize/],
  [
    '还在写 compactValue',
    (d) => (d.tokens['space.pad'].compactValue = 12),
    /space\.pad.*compactValue/,
  ],
  ['缺取色参数', (d) => delete d.palette, /palette/],
  ['对比度引用了不存在的颜色', (d) => (d.palette.contrast.ink.on = 'nope'), /color\.nope/],
  ['取色范围不成对', (d) => (d.palette.page.light.L = [0.9]), /palette\.page\.light/],
  [
    '组件 id 非法',
    (d) => (d.components.bad_id = { ...d.components.demo, figma: 'B' }),
    /组件 id 非法/,
  ],
  ['组件路径不对', (d) => (d.components.demo.code = 'components/x.tsx'), /code 必须以 src\/ 开头/],
  ['变体轴是空的', (d) => (d.components.demo.variants.tone = []), /变体轴 tone/],
  ['画面编号重复', (d) => d.screens.push({ ...screen }), /屏幕 id 重复: library-night/],
  ['画面主题不对', (d) => (d.screens[0].theme = 'blue'), /theme 必须是 light\|dark/],
  ['画面没有大小', (d) => delete d.screens[0].size, /library-night: size/],
  ['画面没有参考稿页面', (d) => delete d.screens[0].page, /library-night: 缺 page/],
  ['白名单超过上限', (d) => d.rewriteAllowlist.ids.push('b'), /超过 max/],
]) {
  test(`validateDesign 抓得到：${name}`, () => {
    const errors = errorsAfter(change);
    assert.ok(
      errors.some((e) => expected.test(e)),
      `没有匹配 ${expected} 的错误：${JSON.stringify(errors)}`,
    );
  });
}
