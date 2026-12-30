import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateAll } from './lib/design-registry.mjs';
import { contrastRatio, runAllChecks } from './lib/design-check.mjs';

function makeFixture() {
  const root = mkdtempSync(join(tmpdir(), 'design-check-'));
  const design = {
    tokens: {
      'color.page': { type: 'color', value: { light: '#ece2cd', dark: '#1b1815' } },
      'color.ink': { type: 'color', value: { light: '#211d19', dark: '#f6f3ee' } },
      'font.serif': { type: 'fontFamily', value: 'serif' },
      'type.title': {
        type: 'textStyle',
        font: 'serif',
        weight: 900,
        size: { min: 27, max: 108, vw: 6.6 },
        lineHeight: 1.1,
      },
      'space.1': { type: 'dimension', value: 4 },
    },
    palette: {
      contrast: { ink: { on: 'page', min: 7 } },
      page: { light: { L: [0.962, 0.962], C: 0.011 } },
    },
    components: {
      demo: {
        title: '示例',
        code: 'src/ds/Demo.tsx',
        figma: 'Demo',
        variants: { tone: ['a', 'b'] },
      },
    },
    screens: [
      {
        id: 'player',
        group: '播放页',
        title: '有队列',
        theme: 'light',
        size: [1440, 900],
        page: 'index.html',
        view: 'player',
        sub: '',
        song: 3,
      },
    ],
    rewriteAllowlist: { max: 1, ids: ['demo'] },
  };
  const d = join(root, 'design');
  mkdirSync(join(d, 'mock'), { recursive: true });
  mkdirSync(join(d, 'generated'), { recursive: true });
  writeFileSync(
    join(d, 'tokens.json'),
    JSON.stringify({ version: 2, tokens: design.tokens, palette: design.palette }),
  );
  writeFileSync(join(d, 'components.json'), JSON.stringify({ components: design.components }));
  writeFileSync(join(d, 'screens.json'), JSON.stringify({ screens: design.screens }));
  writeFileSync(join(d, 'rewrite-allowlist.json'), JSON.stringify(design.rewriteAllowlist));
  writeFileSync(join(d, 'mock/index.html'), 'x');
  writeFileSync(join(d, 'DESIGN.md'), '颜色 `--page` 与 `color.page` 与 `comp:demo`。\n');
  for (const [name, content] of Object.entries(generateAll({ ...design, dir: d }))) {
    writeFileSync(join(d, 'generated', name), content);
  }
  // fixture 默认处于「重写期」：Demo.tsx 不存在、demo 在白名单里
  mkdirSync(join(root, 'packages/renderer/src/ds'), { recursive: true });
  return { root, designDir: d, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

test('全绿：fixture 通过 runAllChecks', () => {
  const f = makeFixture();
  try {
    const { errors } = runAllChecks({ repoRoot: f.root });
    assert.deepEqual(errors, []);
  } finally {
    f.cleanup();
  }
});

test('生成物与源不一致时报错', () => {
  const f = makeFixture();
  try {
    writeFileSync(join(f.designDir, 'generated/tokens.css'), '/* stale */\n');
    const { errors } = runAllChecks({ repoRoot: f.root });
    assert.ok(errors.some((e) => /design\/generated\/tokens\.css 与源不一致/.test(e)));
  } finally {
    f.cleanup();
  }
});

test('白名单：缺 code 的组件必须在白名单；已有 code 还留在白名单要报错', () => {
  const f = makeFixture();
  try {
    let { errors } = runAllChecks({ repoRoot: f.root });
    assert.deepEqual(errors, []); // demo 缺 code 但在 allowlist 里，允许
    // 移出白名单 → 必须报缺 code
    writeFileSync(join(f.designDir, 'rewrite-allowlist.json'), JSON.stringify({ max: 1, ids: [] }));
    ({ errors } = runAllChecks({ repoRoot: f.root }));
    assert.ok(errors.some((e) => /组件 demo 的代码文件不存在/.test(e)));
    // 把文件放回去但仍在白名单 → 报 stale
    writeFileSync(join(f.root, 'packages/renderer/src/ds/Demo.tsx'), 'x');
    writeFileSync(
      join(f.designDir, 'rewrite-allowlist.json'),
      JSON.stringify({ max: 1, ids: ['demo'] }),
    );
    ({ errors } = runAllChecks({ repoRoot: f.root }));
    assert.ok(errors.some((e) => /已有代码文件/.test(e)));
  } finally {
    f.cleanup();
  }
});

test('DESIGN.md 引用不存在的 CSS 变量 / token 报错', () => {
  const f = makeFixture();
  try {
    writeFileSync(
      join(f.designDir, 'DESIGN.md'),
      '不存在的 `--nope` 与 `color.nope` 与 `comp:nope`。\n',
    );
    const { errors } = runAllChecks({ repoRoot: f.root });
    assert.ok(errors.some((e) => /不存在的 CSS 变量 --nope/.test(e)));
    assert.ok(errors.some((e) => /不存在的 token color\.nope/.test(e)));
    assert.ok(errors.some((e) => /不存在的组件 comp:nope/.test(e)));
  } finally {
    f.cleanup();
  }
});

test('DESIGN.md 缺失时报错（不再静默通过）', () => {
  const f = makeFixture();
  try {
    rmSync(join(f.designDir, 'DESIGN.md'));
    const { errors } = runAllChecks({ repoRoot: f.root });
    assert.ok(errors.some((e) => /缺少 design\/DESIGN\.md/.test(e)));
  } finally {
    f.cleanup();
  }
});

test('非法 token 类别：runAllChecks 不抛错并返回结构化错误', () => {
  const f = makeFixture();
  try {
    const tokensPath = join(f.designDir, 'tokens.json');
    const doc = JSON.parse(readFileSync(tokensPath, 'utf8'));
    doc.tokens['motion.fast'] = { type: 'dimension', value: 180 };
    writeFileSync(tokensPath, JSON.stringify(doc));
    let result;
    assert.doesNotThrow(() => {
      result = runAllChecks({ repoRoot: f.root });
    });
    assert.ok(result.errors.some((e) => /未知 token 类别: motion\.fast/.test(e)));
  } finally {
    f.cleanup();
  }
});

test('画面指向的参考稿页面不存在时报错', () => {
  const f = makeFixture();
  try {
    rmSync(join(f.designDir, 'mock/index.html'));
    const { errors } = runAllChecks({ repoRoot: f.root });
    assert.ok(errors.some((e) => /屏幕 player 的参考稿缺失: design\/mock\/index\.html/.test(e)));
  } finally {
    f.cleanup();
  }
});

test('默认颜色低于对比度下限时报错，亮暗分开算', () => {
  const f = makeFixture();
  try {
    const tokensPath = join(f.designDir, 'tokens.json');
    const doc = JSON.parse(readFileSync(tokensPath, 'utf8'));
    doc.tokens['color.ink'].value.dark = '#6b655c';
    writeFileSync(tokensPath, JSON.stringify(doc));
    const errors = runAllChecks({ repoRoot: f.root }).errors.filter((e) => /对比度/.test(e));
    assert.equal(errors.length, 1);
    assert.match(errors[0], /color\.ink（dark）.*color\.page.*3\.\d\d.*7/);
  } finally {
    f.cleanup();
  }
});

test('contrastRatio 与 WCAG 的两个端点一致', () => {
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.equal(contrastRatio('#777777', '#777777'), 1);
});
