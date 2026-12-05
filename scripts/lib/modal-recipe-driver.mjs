// ─────────────────────────────────────────────────────────────
// 弹窗「打开 + 定格」驱动 —— figma:capture 与 tests/visual/modals.spec.mjs 共用
//
// 为什么要共享：同一条配方如果两处各写一份，采集到的规格与视觉基线会对不上；
// 11 月那批弹窗 bug（黑底黑字 / Times 字体 / 布局错位）正是「没人真跑一遍」造成的。
//
// 用法：
//   await openRecipe(page, recipe);        // 打开弹窗 + 冻结动画 + 等字体
//   const box = await dialogBox(page);     // 弹窗绝对矩形（给 clip 截图用）
//   await page.route('**/api/**', makeStub(recipe.fixtures));  // openRecipe 里已做
// ─────────────────────────────────────────────────────────────

/**
 * API stub —— 与 tests/visual/theater.spec.mjs 同一套语义。
 * 形状错了页面就渲染出假状态，截出来的规格/基线都是假的。
 */
export function makeStub(fixtures = {}) {
  const corsHeaders = (req) => {
    const h = req.headers();
    const headers = {};
    if (h['origin']) {
      headers['Access-Control-Allow-Origin'] = h['origin'];
      headers['Access-Control-Allow-Credentials'] = 'true';
      headers['Vary'] = 'Origin';
    }
    if (h['access-control-request-method'])
      headers['Access-Control-Allow-Methods'] = h['access-control-request-method'];
    if (h['access-control-request-headers'])
      headers['Access-Control-Allow-Headers'] = h['access-control-request-headers'];
    return headers;
  };
  const pick = (url) => {
    // fixtures 优先（按声明顺序，先命中先用）
    for (const [needle, body] of Object.entries(fixtures)) {
      if (url.includes(needle)) return body;
    }
    return null;
  };
  return async (route) => {
    const req = route.request();
    const headers = corsHeaders(req);
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const url = req.url();
    const json = (status, body) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        headers,
        body: JSON.stringify(body),
      });
    const override = pick(url);
    if (override !== null) return json(200, override);
    if (url.includes('/music/library')) return json(404, { message: 'library_not_imported' });
    if (url.includes('/music/liked')) return json(200, []);
    if (url.includes('/music/next')) return json(200, null);
    if (url.includes('/editorials')) return json(200, { items: [] });
    // ⚠️ **两个歌单端点形状不同，别混**：
    //   `/library/playlists` → 裸 `Playlist[]`（api.ts:386 `json<Playlist[]>`）
    //   `/music/playlists`   → `{ supported, items }`（远端歌单目录，RemotePlaylistListResult）
    //   theater.spec 把两者合并成 `{items:[]}` —— 那边没人消费 `/library/playlists`，
    //   所以没暴露；这里要渲染歌单列表 ⇒ 必须分开。
    if (url.includes('/library/playlists')) return json(200, []);
    if (url.includes('/music/playlists')) return json(200, { supported: true, items: [] });
    return json(200, {});
  };
}

/** 把动画/过渡钉在起始帧：同一份代码任意时刻截出的像素一致。 */
export const FREEZE_CSS = `
  *, *::before, *::after {
    animation-delay: 0s !important;
    animation-duration: 0s !important;
    animation-iteration-count: 1 !important;
    animation-play-state: paused !important;
    transition-delay: 0s !important;
    transition-duration: 0s !important;
  }
`;

/** 按配方打开弹窗，等字体与入场动画落定，再冻结。 */
export async function openRecipe(page, recipe, baseURL) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('music-provider', 'deezer');
      localStorage.setItem('maestro:onboarding-done', '1');
    } catch {
      /* private mode：后面断言会明确失败 */
    }
  });
  await page.route('http://localhost:3200/**', makeStub(recipe.fixtures));
  await page.route('**/api/**', makeStub(recipe.fixtures));
  await page.goto(baseURL, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  for (const step of recipe.steps) {
    if (step.click) {
      const loc = page.locator(step.click).first();
      await loc.waitFor({ state: 'visible', timeout: 15_000 });
      await loc.click({ timeout: 15_000 });
    } else if (step.fill) {
      const loc = page.locator(step.fill).first();
      await loc.waitFor({ state: 'visible', timeout: 15_000 });
      await loc.fill(step.text);
    } else if (step.waitFor) {
      await page.locator(step.waitFor).first().waitFor({ state: 'visible', timeout: 15_000 });
    } else if (step.waitMs) {
      await page.waitForTimeout(step.waitMs);
    }
  }
  const ready = recipe.ready ?? '[role="dialog"]';
  await page.locator(ready).first().waitFor({ state: 'visible', timeout: 20_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  await page.addStyleTag({ content: FREEZE_CSS });
  await page.waitForTimeout(150);
}

/** 弹窗在页面上的绝对矩形（不等 stability，避免持续动效导致超时）。 */
export async function dialogBox(page) {
  const box = await page.evaluate(() => {
    const el = document.querySelector('[role="dialog"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: Math.round(r.x + window.scrollX),
      y: Math.round(r.y + window.scrollY),
      width: Math.round(r.width),
      height: Math.round(r.height),
    };
  });
  if (!box) throw new Error('量不到 [role="dialog"] 的矩形');
  return box;
}
