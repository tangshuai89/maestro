#!/usr/bin/env node
// 设计稿自查：有没有撑破、互相压住、看不清、断行难看、点了没反应，字号和间距在不在标度上。画面清单和出图用同一份 design/screens.json。
// 用法：node design/mock/check.mjs　　有问题就逐条列出来，退出码 1
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import '../generated/screens.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(here, 'noop.js'))('@playwright/test');
const url = (file, s = {}) =>
  `${pathToFileURL(path.join(here, file)).href}#view=${s.view ?? ''}&sub=${s.sub ?? ''}&song=${s.i ?? 0}&theme=${s.theme ?? 'light'}`;
const SIZES = [
  [960, 640],
  [1200, 800],
  [1440, 900],
  [1920, 1200],
];
const THEMES = ['light', 'dark'];
const problems = [],
  say = (where, what) => problems.push(`${where}：${what}`);

/* ---------- 只看样式文件：字号、字重、间距都在标度上 ---------- */

const { tokens, palette } = JSON.parse(readFileSync(path.join(here, '../tokens.json'), 'utf8'));
const styles = Object.entries(tokens).filter(([id]) => id.startsWith('type.'));
const SIZE = styles.flatMap(([, t]) => (t.size.min ? [t.size.min, t.size.max] : [t.size])),
  WEIGHT = [...new Set(styles.map(([, t]) => t.weight))];
function scale(file) {
  const css = readFileSync(path.join(here, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) =>
    c.replace(/[^\n]/g, ' '),
  );
  let n = 0;
  for (const m of css.matchAll(
    /(?<=[{;]\s*)(font|font-size|font-weight|(?:margin|padding)(?:-\w+)?|(?:row-|column-)?gap):([^;}]+)/g,
  )) {
    const [, prop, value] = m,
      at = `${file}:${css.slice(0, m.index).split('\n').length}`,
      px = [...value.matchAll(/(-?[\d.]+)px/g)].map((x) => Math.abs(+x[1]));
    n++;
    if (/^font(-size)?$/.test(prop)) {
      for (const v of px) if (!SIZE.includes(v)) say(at, `字号 ${v}px 不在标度上`);
    } else if (prop !== 'font-weight')
      for (const v of px) if (v > 2 && v % 4) say(at, `间距 ${v}px 不是 4 的倍数`);
    const w =
      prop === 'font-weight' ? value.trim() : prop === 'font' ? value.trim().split(/\s/)[0] : '';
    if (/^\d+$/.test(w) && !WEIGHT.includes(+w)) say(at, `字重 ${w} 不在三种里`);
  }
  return n;
}

/* ---------- 在页面里跑：找出这一屏的毛病 ---------- */

function audit() {
  const bad = new Set(),
    css = getComputedStyle;
  const seen = (e) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && css(e).visibility === 'visible';
  };
  const id = (e) =>
    e.className
      ? `.${String(e.className.baseVal ?? e.className)
          .trim()
          .split(/\s+/)
          .join('.')}`
      : e.tagName.toLowerCase();

  // 撑破：内容比自己的框大。能滚动的、故意截断的不算
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.add('整页横向撑破');
  for (const e of document.querySelectorAll(
    '.now, .now-title, .caption, .story, .sheet, .ctl, .act, .flow > *, .spread .in, .got, .set, .mini, .mini .row, .float, .paper',
  )) {
    if (!seen(e) || css(e).display === 'contents') continue;
    if (e.scrollHeight > e.clientHeight + 1)
      bad.add(`${id(e)} 高出 ${e.scrollHeight - e.clientHeight}px`);
    if (e.scrollWidth > e.clientWidth + 1)
      bad.add(`${id(e)} 宽出 ${e.scrollWidth - e.clientWidth}px`);
  }

  // 互相压住：同一行里相邻的两样东西重叠，或者伸到这一行外面
  for (const box of document.querySelectorAll(
    '.nav, .ctl, .act, .head, .tabs, .verbs, .acts, .cap, .top, .find, .keys, .panel, .next div, .set-rows > li, .rows > li, .lists > li',
  )) {
    if (!seen(box)) continue;
    const kids = [...box.children]
      .filter((k) => seen(k) && css(k).position !== 'absolute')
      .map((k) => ({ k, r: k.getBoundingClientRect() }))
      .sort((a, b) => a.r.left - b.r.left);
    for (let i = 1; i < kids.length; i++)
      for (let j = 0; j < i; j++) {
        const a = kids[j].r,
          b = kids[i].r;
        if (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2 && a.right > b.left + 1)
          bad.add(`${id(box)} 里 ${id(kids[j].k)} 压住 ${id(kids[i].k)}`);
      }
    const right = Math.max(0, ...kids.map((x) => x.r.right)),
      edge = box.getBoundingClientRect().right;
    if (right > edge + 1) bad.add(`${id(box)} 的内容伸出去 ${Math.round(right - edge)}px`);
  }

  // 主按钮要整个露在窗口里，不能靠滚动才看得到
  for (const e of document.querySelectorAll('.solid')) {
    const r = e.getBoundingClientRect();
    if (seen(e) && (r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth))
      bad.add(`主按钮「${e.textContent}」没有整个露出来`);
  }

  // 断行：标点不落在行首，最后一行不只剩一两个字
  const range = document.createRange(),
    box = (n, i) => {
      range.setStart(n, i);
      range.setEnd(n, i + 1);
      return range.getBoundingClientRect();
    };
  for (const e of document.querySelectorAll(
    'h1, .words, .words .s, .notice, .from, .sense, .why, .set-rows small, .big, .now-title :is(strong, b, i), .poster h2',
  )) {
    if (!seen(e) || e.closest('.menu')) continue;
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT),
      rows = [];
    let last = null;
    for (let n; (n = walk.nextNode());)
      for (let i = 0; !n.parentElement.closest('.pop') && i < n.data.length; i++) {
        if (/[\s\u2060]/.test(n.data[i])) continue;
        const r = box(n, i);
        if (!r.width) continue;
        const wrap = last && r.top > last.bottom - 2;
        if (wrap && /[，。、；：！？）》」』]/.test(n.data[i]))
          bad.add(`标点落在行首：${id(e)}「${n.data.slice(i, i + 10)}」`);
        if (!last || wrap)
          rows.push({
            left: r.left,
            right: r.right,
            px: parseFloat(css(n.parentElement).fontSize),
          });
        else rows.at(-1).right = Math.max(rows.at(-1).right, r.right);
        last = r;
      }
    const end = rows.at(-1);
    if (rows.length > 1 && !e.querySelector('.s, .acts') && end.right - end.left < end.px * 2.4)
      bad.add(`最后一行只剩一两个字：${id(e)}「${e.textContent.trim().slice(-12)}」`);
  }

  // 看不清：文字和背后的颜色比。小字 4.5，大字 3
  const parse = (c) => {
    const m = c.match(/[\d.]+/g).map(Number);
    return { rgb: m.slice(0, 3), a: m[3] ?? 1 };
  };
  const over = (top, a, base) => top.map((v, i) => v * a + base[i] * (1 - a));
  const inside = (e, n) => {
    const t = e.getBoundingClientRect(),
      r = n.getBoundingClientRect(),
      x = (t.left + t.right) / 2,
      y = (t.top + t.bottom) / 2;
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  const shown = (e) => {
    for (let n = e.parentElement; n && n !== document.body; n = n.parentElement)
      if (css(n).overflowY !== 'visible' && !inside(e, n)) return false;
    return true;
  }; // 滚到外面去的不看
  const behind = (e) => {
    // 只算真的垫在文字下面的层；半透明的叠起来，叠到底还不实就当垫在白底上
    const layers = [];
    for (let n = e; n; n = n.parentElement) {
      const c = parse(css(n).backgroundColor);
      if (c.a > 0 && inside(e, n)) {
        layers.push(c);
        if (c.a >= 1) break;
      }
    }
    return layers.reverse().reduce((base, c) => over(c.rgb, c.a, base), [255, 255, 255]);
  };
  const check = (e, color, text) => {
    const c = parse(color),
      base = behind(e);
    let a = c.a;
    for (let n = e; n; n = n.parentElement) a *= +css(n).opacity;
    const s = css(e),
      px = parseFloat(s.fontSize),
      big = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
    const got = CoverPalette.contrast(over(c.rgb, a, base), base);
    if (got < (big ? 3 : 4.5))
      bad.add(`看不清（${got.toFixed(2)}）：${id(e)}「${text.trim().slice(0, 16)}」`);
  };
  const skip = '[disabled], .dead, .menu, .tip, .float.bare, [aria-hidden="true"]'; // 不能点的、演示用的说明、直接浮在桌面上的歌词
  for (const li of document.querySelectorAll('.rows > li:not(.vers, .end)'))
    li.classList.add('hot'); // 每一行都按鼠标停在上面算
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement;
    if (n.data.trim() && !e.closest(`script, style, ${skip}`) && seen(e) && shown(e))
      check(e, css(e).color, n.data);
  }
  for (const e of document.querySelectorAll('input'))
    if (seen(e) && !e.value) check(e, css(e, '::placeholder').color, e.placeholder);
  return [...bad];
}

/* ---------- 四组检查，各开各的页面，同时跑 ---------- */

const browser = await chromium.launch();
async function open(file, state, [width, height] = [1440, 900]) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' }); // 不等颜色过渡
  page.on('pageerror', (e) => say(file, `脚本报错 ${e.message}`));
  await page.goto(url(file, state));
  await page.waitForSelector('body[data-ready]', { timeout: 15000 });
  return page;
}
const look = async (page, where) => {
  for (const b of await page.evaluate(audit)) say(where, b);
};

async function frames(list, theme) {
  const main = await open('index.html');
  for (const f of list) {
    const where = `${f.id}（${theme === 'dark' ? '暗' : '亮'}）`,
      state = { ...f.state, theme };
    if (f.file !== 'index.html') {
      const p = await open(f.file, state, [f.w, f.h]);
      await look(p, where);
      await p.close();
      continue;
    }
    await main.setViewportSize({ width: f.w, height: f.h });
    await main.evaluate((s) => window.__go(s), state);
    await look(main, where);
  }
  await main.close();
}

// 每首示例歌在四种窗口里各看一遍；再把整个曲库的歌名都排一次
async function songs(size) {
  const page = await open('index.html', {}, size),
    n = await page.evaluate(() => window.__songs),
    at = size.join('×');
  for (let i = 0; i < n; i++)
    for (const [view, sub] of [
      ['player', ''],
      ['player', 'reason'],
      ['library', ''],
    ]) {
      await page.evaluate((s) => window.__go(s), { view, sub, i, theme: 'light' });
      await look(page, `第 ${i + 1} 首 ${view} ${sub} ${at}`);
    }
  await page.evaluate(() => window.__go({ view: 'player', sub: 'reason', i: 0 }));
  const r = await page.evaluate(() => {
    const h = document.querySelector('h1'),
      ly = document.querySelector('.lyrics'),
      r = { n: DEMO.titles.length, long: 0, cut: [], low: 9999 };
    for (const t of DEMO.titles) {
      h.textContent = t;
      h.lang = UI.lang(t);
      const f = window.__fitTitle(h);
      if (f.lines > 2) r.long++;
      if (f.cut) r.cut.push(t);
      r.low = Math.min(r.low, ly.clientHeight);
    }
    return r;
  });
  if (r.long) say(at, `${r.long} 个歌名超过两行`);
  if (r.low < 90) say(at, `歌名太长时歌词区只剩 ${r.low}px，放不下三句`);
  await page.close();
  return `${at}：${r.n} 个歌名，${r.cut.length} 个要省略，歌词区最矮 ${r.low}px`;
}

// 60 张封面，四种配色各算一遍。下限和 design:check 读同一份 tokens.json
async function covers() {
  const page = await open('index.html');
  const r = await page.evaluate(async () => {
    const low = { 正文: 99, 小字: 99, 强调字: 99, 播放键: 99 },
      c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d', { willReadFrequently: true }),
      all = Object.values(DEMO.pool);
    for (const t of all) {
      const im = new Image();
      im.src = t.thumb;
      await im.decode();
      g.drawImage(im, 0, 0, 64, 64);
      const px = g.getImageData(0, 0, 64, 64).data;
      for (const mode of ['cover', 'cover-night', 'light', 'dark']) {
        const p = CoverPalette.derive(px, 64, mode),
          k = CoverPalette.contrast;
        for (const [n, v] of [
          ['正文', k(p.ink, p.page)],
          ['小字', k(p.ink2, p.page)],
          ['强调字', k(p.accentText, p.page)],
          ['播放键', k(p.onAccent, p.accent)],
        ])
          low[n] = Math.min(low[n], v);
      }
    }
    return { n: all.length, low };
  });
  for (const [k, name] of [
    ['正文', 'ink'],
    ['小字', 'ink2'],
    ['强调字', 'accent-text'],
    ['播放键', 'on-accent'],
  ]) {
    const need = palette.contrast[name].min;
    if (r.low[k] < need) say('封面配色', `${k}最低 ${r.low[k].toFixed(2)}，不到 ${need}`);
  }
  await page.close();
  return `${r.n} 张封面 × 4 种配色，最低对比：${Object.entries(r.low)
    .map(([k, v]) => `${k} ${v.toFixed(2)}`)
    .join('，')}`;
}

async function hands() {
  const page = await open('index.html');
  let n = 0;
  page.setDefaultTimeout(1500);
  const now = () =>
    page.evaluate(() => {
      const a = document.querySelector('#app').dataset;
      return {
        view: a.view,
        sub: a.sub,
        theme: a.theme,
        title: document.querySelector('.now-title strong').textContent,
        play: document.querySelector('.play').getAttribute('aria-label'),
        menu: !document.querySelector('.menu').hidden,
      };
    });
  const step = async (name, act, ok) => {
    const was = await now();
    await act().catch(() => say('操作', `${name} 点不到`));
    await page.waitForTimeout(120);
    const is = await now();
    n++;
    if (!ok(is, was)) say('操作', `${name} 没有反应：${JSON.stringify(is)}`);
  };
  const key = (k) => () => page.keyboard.press(k),
    click = (s) => () => page.click(s);
  await step('右箭头', key('ArrowRight'), (a, b) => a.title !== b.title);
  await step('左箭头', key('ArrowLeft'), (a, b) => a.title !== b.title);
  await step('T', key('t'), (a) => a.theme === 'dark');
  await step('空格', key('Space'), (a) => a.play === '播放');
  for (const [k, v] of [
    'player',
    'library',
    'playlists',
    'search',
    'reco',
    'queue',
    'settings',
  ].entries())
    await step(`数字 ${k + 1}`, key(String(k + 1)), (a) => a.view === v);
  await step('Esc', key('Escape'), (a) => a.view === 'player');
  await step('M', key('m'), (a) => a.menu);
  await step(
    '在目录里选一张',
    click('[data-frame="search-albums"]'),
    (a) => !a.menu && a.view === 'search' && a.sub === 'albums',
  );
  await step('点封面回去', click('.cover'), (a) => a.view === 'player');
  await step(
    '点音质',
    click('.caption .pop-at button, .caption [data-go="player:quality"]'),
    (a) => a.sub === 'quality',
  );
  await step('点导航', click('.story .nav [data-go="playlists"]'), (a) => a.view === 'playlists');
  await step(
    '点删掉',
    async () => {
      await page.click('.lists .name');
      await page.click('[data-go="playlists:delete"]');
    },
    (a) => a.sub === 'delete',
  );
  await step('点算了', click('.sheet [data-go="playlists:one"]'), (a) => a.sub === 'one');
  // 目录里的每个跳转都要有去处
  const dead = await page.evaluate(async () => {
    const out = new Set(),
      views = ['player', 'idle', 'welcome', ...Object.keys(SHEETS)];
    for (const f of FRAMES.flatMap((g) => g.items).filter((x) => x.file === 'index.html')) {
      await window.__go({ ...f.state });
      for (const e of document.querySelectorAll('[data-go]'))
        if (!views.includes(e.dataset.go.split(':')[0])) out.add(`${f.id} → ${e.dataset.go}`);
    }
    return [...out];
  });
  for (const d of dead) say('操作', `跳转没有去处 ${d}`);
  await page.close();
  return `按键和点击 ${n} 项`;
}

const ruled = ['style.css', 'sheets.css', 'windows.css'].reduce((n, f) => n + scale(f), 0);
const all = globalThis.FRAMES.flatMap((g) => g.items),
  half = Math.ceil(all.length / 2),
  t0 = Date.now();
const [, , , , ...lines] = await Promise.all([
  ...THEMES.flatMap((t) => [frames(all.slice(0, half), t), frames(all.slice(half), t)]),
  ...SIZES.map(songs),
  covers(),
  hands(),
]);
await browser.close();

console.log(
  [`${all.length} 张画面，亮暗各看一遍`, ...lines, `样式里 ${ruled} 处字号、字重和间距`].join('\n'),
);
if (problems.length) {
  console.error(
    `\n${problems.length} 个问题：\n${[...new Set(problems)].slice(0, 40).join('\n')}${problems.length > 40 ? '\n……' : ''}`,
  );
  process.exit(1);
}
console.log(`没有发现问题（${Math.round((Date.now() - t0) / 1000)} 秒）`);
