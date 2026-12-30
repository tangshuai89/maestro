// 取色：随机造 60 张封面，四种配色都算一遍，颜色必须落在 tokens.json 写的范围里。
// 真实封面不进仓库，所以这里用色块；真实曲库的那一遍在 design/mock/check.mjs，只在本机跑。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDesign } from './lib/design-registry.mjs';
import '../design/mock/palette.js';

const { derive, contrast } = globalThis.CoverPalette;
const { palette } = readDesign(
  join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'design'),
);
const FIELD = { ink2: 'ink2', 'accent-text': 'accentText', 'on-accent': 'onAccent' };
const colorOf = (p, name) => p[FIELD[name] ?? name];
const SIZE = 64;

// 固定种子，失败时能复现
let seed = 20261228;
const random = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
function cover() {
  const px = new Uint8ClampedArray(SIZE * SIZE * 4);
  const paint = (x0, y0, w, h) => {
    const c = [random() * 256, random() * 256, random() * 256];
    for (let y = y0; y < Math.min(SIZE, y0 + h); y++)
      for (let x = x0; x < Math.min(SIZE, x0 + w); x++) px.set([...c, 255], (y * SIZE + x) * 4);
  };
  paint(0, 0, SIZE, SIZE);
  for (let n = Math.floor(random() * 9); n > 0; n--)
    paint(...[0, 0, 8, 8].map((min) => min + Math.floor(random() * 48)));
  return px;
}
const covers = Array.from({ length: 60 }, cover);

function oklch(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    C: Math.hypot(
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ),
  };
}
// 播放页的底色有亮有暗，由封面定，分开对范围
const rangeOf = (mode, p) =>
  palette.page[mode === 'cover' ? (p.dark ? 'cover-dark' : 'cover-light') : mode];

for (const mode of ['cover', 'cover-night', 'light', 'dark']) {
  test(`${mode}：60 张封面的颜色都不低于对比度下限`, () => {
    for (const [n, px] of covers.entries()) {
      const p = derive(px, SIZE, mode);
      for (const [name, { on, min }] of Object.entries(palette.contrast)) {
        const got = contrast(colorOf(p, name), colorOf(p, on));
        assert.ok(
          got >= min,
          `第 ${n + 1} 张 ${name} 在 ${on} 上只有 ${got.toFixed(2)}，要 ${min}`,
        );
      }
    }
  });

  test(`${mode}：底色的亮度和彩度在范围里`, () => {
    let checked = 0;
    for (const [n, px] of covers.entries()) {
      const p = derive(px, SIZE, mode);
      if (p.seamless) continue; // 封面右边缘是纯色时直接用那个颜色，只要求对比度
      const { L, C } = oklch(p.page);
      const range = rangeOf(mode, p);
      const slack = 0.004; // 取整成 8 位颜色带来的误差
      assert.ok(
        L >= range.L[0] - slack && L <= range.L[1] + slack && C <= range.C + slack,
        `第 ${n + 1} 张底色 L=${L.toFixed(3)} C=${C.toFixed(3)}，范围 ${JSON.stringify(range)}`,
      );
      checked++;
    }
    assert.ok(checked >= 20, `只检查到 ${checked} 张`);
  });
}
