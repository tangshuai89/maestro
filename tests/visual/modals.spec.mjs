// 弹窗视觉基线 + 真机对比度门禁（WCAG AA）
// ─────────────────────────────────────────────────────────────
// 为什么要有它：2026-11 修的那批弹窗 bug（黑底黑字 `7338201`、拉丁文字变 Times
// `c8642c5`、搜索历史错位 `0609631`）全部落在**没有任何基线覆盖**的弹窗上。
// 这条 spec 直接复用 figma:capture 的配方与驱动（scripts/lib/modal-recipe-driver.mjs），
// 每个弹窗一张基线 + 一次真实渲染的对比度检查。
//
// 对比度检查在**浏览器里算**，不解析 SCSS：
//   · portal / shadcn token / UA 默认色都按真实级联生效，覆盖 portal 场景；
//   · 前景色取元素自己的 computed color（含 alpha），
//     背景沿祖先链找第一层非透明背景，逐层合成；
//   · 小字号 ≥ 4.5:1，大字号（≥24px，或 ≥18.66px 且 bold）≥ 3:1；
//   · 只查**可见的、含文字的**元素；placeholder / disabled / 纯装饰 aria-hidden 跳过。
//
// ⚠️ 背景只沿祖先合成，无法知道「背后那张封面图」的真实像素 ⇒ 对**玻璃拟态/透明底**
//    的弹窗，算出来的是保守值（按弹窗底色）。若某处确实靠图片底色才达标，
//    写进 KNOWN_BELOW 并注明理由，不许为了变绿而豁免。
// ─────────────────────────────────────────────────────────────
import { test, expect } from '@playwright/test';
import { RECIPES } from '../../scripts/figma-component-recipes.mjs';
import { dialogBox, openRecipe } from '../../scripts/lib/modal-recipe-driver.mjs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';

/** 在页面里跑的对比度扫描（浏览器上下文）。 */
function scanContrastInPage() {
  const root = document.querySelector('[role="dialog"]');
  if (!root) return { error: 'no dialog' };
  const parse = (str) => {
    const m = str.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const over = (fg, bg) => [
    fg[0] * fg[3] + bg[0] * (1 - fg[3]),
    fg[1] * fg[3] + bg[1] * (1 - fg[3]),
    fg[2] * fg[3] + bg[2] * (1 - fg[3]),
  ];
  const bgOf = (el, base = [255, 255, 255]) => {
    let bg = base;
    const layers = [];
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c[3] > 0) layers.push(c);
    }
    const body = parse(getComputedStyle(document.body).backgroundColor);
    if (body && body[3] > 0) layers.push(body);
    for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
    return bg;
  };
  const lin = (v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  // 弹窗本身是半透玻璃（bg rgba(255,255,255,.55)），它背后的底色决定最终对比度。
  // 祖先链算不到「背后的剧场」⇒ 临时把 portal 藏起来，取弹窗中心点下面那个元素的底色。
  const r = root.getBoundingClientRect();
  const hidden = [];
  for (const el of document.querySelectorAll(
    '[data-radix-portal] > *, [role="dialog"], .fixed.inset-0.z-50',
  )) {
    hidden.push([el, el.style.visibility]);
    el.style.visibility = 'hidden';
  }
  // Radix 打开弹窗时给 body 上 pointer-events:none ⇒ elementFromPoint 会退化成 <html>。
  const prevPE = document.body.style.pointerEvents;
  document.body.style.pointerEvents = 'auto';
  const under = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  document.body.style.pointerEvents = prevPE;
  const pageBg = under ? bgOf(under) : [10, 5, 24];
  for (const [el, v] of hidden) el.style.visibility = v;

  const out = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let n = walker.currentNode;
  while (n) {
    const cs = getComputedStyle(n);
    const text = [...n.childNodes]
      .filter((c) => c.nodeType === Node.TEXT_NODE)
      .map((c) => c.textContent.trim())
      .join(' ')
      .trim();
    const visible =
      text &&
      cs.visibility !== 'hidden' &&
      cs.display !== 'none' &&
      n.getClientRects().length > 0 &&
      n.getAttribute('aria-hidden') !== 'true' &&
      !n.classList.contains('sr-only') &&
      !n.disabled;
    if (visible && parseFloat(cs.opacity) > 0) {
      const fg = parse(cs.color);
      if (fg) {
        const bg = bgOf(n, pageBg);
        const eff = over(fg, bg);
        const ratio = (Math.max(lum(eff), lum(bg)) + 0.05) / (Math.min(lum(eff), lum(bg)) + 0.05);
        const size = parseFloat(cs.fontSize);
        const bold = parseInt(cs.fontWeight, 10) >= 700;
        const large = size >= 24 || (size >= 18.66 && bold);
        out.push({
          selector: `${n.tagName.toLowerCase()}.${[...n.classList].join('.')}`,
          text: text.slice(0, 30),
          ratio: Math.round(ratio * 100) / 100,
          need: large ? 3 : 4.5,
          bg: bg.map(Math.round),
        });
      }
    }
    n = walker.nextNode();
  }
  return { entries: out };
}

// 已知欠账：必须写理由。达标后这里的断言会红，逼着你删掉（自清洁）。
const KNOWN_BELOW = new Map();

for (const recipe of RECIPES) {
  test(`弹窗 ${recipe.id}：基线 + AA 对比度`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openRecipe(page, recipe, BASE_URL);

    // ① 弹窗本体基线（不等 stability，clip 截图，caret 隐藏）
    const box = await dialogBox(page);
    expect(box.width).toBeGreaterThan(100);
    expect(box.height).toBeGreaterThan(60);
    await expect(page).toHaveScreenshot(`${recipe.id}-1440x900.png`, {
      clip: box,
      animations: 'disabled',
      caret: 'hide',
    });

    // ② 真实渲染对比度
    const { entries, error } = await page.evaluate(scanContrastInPage);
    expect(error).toBeUndefined();
    expect(
      entries.length,
      `扫不到任何文字 = 防空扫描失败 ${JSON.stringify(entries)}`,
    ).toBeGreaterThan(0);
    const bad = [];
    const stale = [];
    for (const e of entries) {
      const key = `${recipe.id} ${e.selector}`;
      const exempt = KNOWN_BELOW.get(key);
      if (e.ratio < e.need) {
        if (!exempt) bad.push(`${e.selector} "${e.text}" ${e.ratio}:1（需 ≥ ${e.need}）`);
      } else if (exempt) {
        stale.push(`${key} 已达标 ${e.ratio}:1 —— 从 KNOWN_BELOW 删掉`);
      }
    }
    expect(bad, `以下文字对比度不足：\n  ${bad.join('\n  ')}`).toEqual([]);
    expect(stale, `豁免过期：\n  ${stale.join('\n  ')}`).toEqual([]);
  });
}

// 反向验证：同一 checker 必须能判红黑底黑字（2026-11 那次回归的形态）。
test('反向验证：checker 抓得住「前景≈背景」', async ({ page }) => {
  await page.setContent(`<div role="dialog" style="background:#0f0f14;color:#101015">
    <p style="font-size:13px">几乎看不见的字</p></div>`);
  const { entries } = await page.evaluate(scanContrastInPage);
  expect(entries.length).toBe(1);
  expect(entries[0].ratio).toBeLessThan(4.5);
});
