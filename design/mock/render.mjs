#!/usr/bin/env node
// 按 design/screens.json 的清单出图，并拼一页总览。都写进 git 忽略的 .superdesign/tmp/design-mock，不进仓库。
// 用法：node design/mock/render.mjs [编号前缀…]，前面加 SCALE=1 出小图更快
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import '../generated/screens.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(here, 'noop.js'))('@playwright/test');
const out = path.join(here, '../../.superdesign/tmp/design-mock/out');
mkdirSync(out, { recursive: true });

const all = globalThis.FRAMES.flatMap((g) => g.items),
  want = process.argv.slice(2);
const todo = all.filter((f) => !want.length || want.some((w) => f.id.startsWith(w)));
const errors = [],
  queue = [...todo],
  browser = await chromium.launch();
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let f; (f = queue.shift());) {
      const page = await browser.newPage({
        viewport: { width: f.w, height: f.h },
        deviceScaleFactor: +process.env.SCALE || 2,
      });
      page.on('pageerror', (e) => errors.push(`${f.id}: ${e.message}`));
      const { view = '', sub, i, theme } = f.state;
      await page.goto(
        `${pathToFileURL(path.join(here, f.file)).href}#view=${view}&sub=${sub}&song=${i}&theme=${theme}`,
      );
      await page
        .waitForSelector('body[data-ready]', { timeout: 15000 })
        .catch(() => errors.push(`${f.id}: 没有画完`));
      await page.waitForTimeout(850); // 等颜色过渡走完
      await page.screenshot({ path: path.join(out, `${f.id}.png`) });
      await page.close();
    }
  }),
);
await browser.close();

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
writeFileSync(
  path.join(out, '../gallery.html'),
  `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Maestro · 封面故事 · 全部画面</title>
<style>body{margin:0;padding:40px 48px 80px;background:#e9e8e6;color:#222;font:14px/1.6 "PingFang SC",sans-serif}h1{font:900 34px/1.3 "Songti SC",serif;margin:0}h2{font:900 24px/1.4 "Songti SC",serif;margin:48px 0 12px}
.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(520px,1fr));gap:28px 24px;align-items:start}a{color:inherit;text-decoration:none}img{width:100%;display:block}p{margin:8px 0 0}</style>
<h1>封面故事，全部画面</h1><p>点图看原尺寸。歌词、推荐理由、歌单名、时间和各种数字都是示例。</p>
${globalThis.FRAMES.map(
  (g) =>
    `<h2>${g.group}</h2><div class="g">${g.items
      .filter((f) => existsSync(path.join(out, `${f.id}.png`)))
      .map(
        (f) =>
          `<a href="out/${f.id}.png" target="_blank"><img src="out/${f.id}.png" loading="lazy" alt=""><p>${esc(f.title)}</p></a>`,
      )
      .join('')}</div>`,
).join('')}</html>`,
);
console.log(
  `${todo.length} 张 → ${path.relative(process.cwd(), out)}，总览在 ${path.relative(process.cwd(), path.join(out, '../gallery.html'))}`,
);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
