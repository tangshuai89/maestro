import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scanText, isAllowlisted, stripComments } from './lib/design-hardcoded.mjs';

test('scanText 找 hex/rgb/hsl，忽略行注释与块注释', () => {
  const src = [
    '.a { color: #fff; background: rgba(0, 0, 0, .5); }',
    '  // 说明 #000 不算',
    '/* #123456 也不算 */',
    '.b { color: hsl(10 20% 30%); }',
    '.c { color: var(--ink); border: 1px solid var(--rule); }',
  ].join('\n');
  const hits = scanText(src);
  assert.deepEqual(
    hits.map((h) => h.match),
    ['#fff', 'rgba(', 'hsl('],
  );
  assert.equal(hits[0].line, 1);
  assert.equal(hits[2].line, 4);
});

test('stripComments 保留行号', () => {
  const out = stripComments('a // x\n/* y\nz */\nb');
  assert.equal(out.split('\n').length, 4);
  assert.doesNotMatch(out, /x|y|z/);
});

test('isAllowlisted：目录前缀 / 精确文件', () => {
  const allow = { legacy: ['src/styles/', 'src/lib/debug.ts'] };
  assert.equal(isAllowlisted('src/styles/base/_themes.scss', allow), true);
  assert.equal(isAllowlisted('src/lib/debug.ts', allow), true);
  assert.equal(isAllowlisted('src/lib/coverColor.ts', allow), false);
  assert.equal(isAllowlisted('src/stylesx/a.ts', allow), false);
});
