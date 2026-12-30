// 从封面像素推出一整套页面颜色。纯函数，不碰 DOM；输入 RGBA 像素，输出 CSS 变量。
(function (g) {
  const lin = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  const toLab = (r, g2, b) => {
    r = lin(r);
    g2 = lin(g2);
    b = lin(b);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g2 + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g2 + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g2 + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  };
  const labToRgb01 = (L, a, b) => {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
      m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
      s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ];
  };
  // OKLCH → 8 位 RGB；超出 sRGB 就降彩度，不改色相和明度
  const lch = (L, C, h) => {
    for (let i = 0; i < 40; i++) {
      const v = labToRgb01(L, C * Math.cos(h), C * Math.sin(h));
      if (v.every((x) => x >= -0.001 && x <= 1.001))
        return v.map((x) => Math.round(Math.min(1, Math.max(0, gam(Math.max(0, x)))) * 255));
      C *= 0.92;
    }
    return [0, 0, 0].fill(Math.round(gam(L ** 3) * 255));
  };
  const lum = ([r, g2, b]) => 0.2126 * lin(r) + 0.7152 * lin(g2) + 0.0722 * lin(b);
  const contrast = (a, b) => {
    const x = lum(a),
      y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  // 沿明度找到第一个满足对比度的颜色：深底往亮走，浅底往暗走
  const reach = (page, darkPage, L0, C, h, min) => {
    let L = L0;
    for (let i = 0; i < 120; i++) {
      const c = lch(L, C, h);
      if (contrast(c, page) >= min) return c;
      L += darkPage ? 0.008 : -0.008;
      if (L > 1 || L < 0) break;
    }
    return darkPage ? [255, 255, 255] : [0, 0, 0];
  };
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const hueGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

  // k-means（OKLab，固定初值，结果可复现）
  function clusters(data, size, k = 7) {
    const px = [];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const p = toLab(data[i], data[i + 1], data[i + 2]);
        p.edge = (x >= size - 4 ? 1 : 0) + (y >= size - 4 ? 0.6 : 0) + (x < 2 || y < 2 ? 0.2 : 0);
        px.push(p);
      }
    const sorted = [...px].sort((a, b) => a[0] - b[0]);
    let cen = Array.from({ length: k - 2 }, (_, i) =>
      sorted[Math.floor(((i + 0.5) / (k - 2)) * sorted.length)].slice(0, 3),
    );
    const byC = [...px].sort((a, b) => Math.hypot(b[1], b[2]) - Math.hypot(a[1], a[2]));
    cen.push(
      byC[Math.floor(px.length * 0.01)].slice(0, 3),
      byC[Math.floor(px.length * 0.08)].slice(0, 3),
    );
    let grp;
    for (let it = 0; it < 12; it++) {
      grp = cen.map(() => ({ n: 0, e: 0, s: [0, 0, 0] }));
      for (const p of px) {
        let bi = 0,
          bd = 9;
        for (let i = 0; i < cen.length; i++) {
          const c = cen[i],
            d = (p[0] - c[0]) ** 2 * 0.7 + (p[1] - c[1]) ** 2 * 2.2 + (p[2] - c[2]) ** 2 * 2.2;
          if (d < bd) {
            bd = d;
            bi = i;
          }
        }
        const q = grp[bi];
        q.n++;
        q.e += p.edge;
        q.s[0] += p[0];
        q.s[1] += p[1];
        q.s[2] += p[2];
      }
      cen = cen.map((c, i) => (grp[i].n ? grp[i].s.map((v) => v / grp[i].n) : c));
    }
    const E = grp.reduce((a, q) => a + q.e, 0) || 1;
    return cen
      .map((c, i) => ({
        L: c[0],
        C: Math.hypot(c[1], c[2]),
        h: Math.atan2(c[2], c[1]),
        w: grp[i].n / px.length,
        e: grp[i].e / E,
      }))
      .filter((c) => c.w > 0.004);
  }

  // 右边缘 4 列的平均色和离散度；足够均匀才当成“纯色边”
  function rightEdge(data, size) {
    const v = [];
    for (let y = 0; y < size; y++)
      for (let x = size - 4; x < size; x++) {
        const i = (y * size + x) * 4;
        v.push(toLab(data[i], data[i + 1], data[i + 2]));
      }
    const m = [0, 1, 2].map((k) => v.reduce((a, p) => a + p[k], 0) / v.length);
    const sd = Math.sqrt(
      v.reduce((a, p) => a + (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2, 0) /
        v.length,
    );
    return { L: m[0], C: Math.hypot(m[1], m[2]), h: Math.atan2(m[2], m[1]), sd };
  }

  function build(page, dark, hue, cs, pageLab) {
    const ink = dark ? lch(0.965, 0.012, hue) : lch(0.19, 0.022, hue);
    // 小字和强调字定在 5：鼠标停在列表行上时底色会略变，还要留在 4.5 以上
    const ink2 = reach(page, dark, dark ? 0.62 : 0.56, dark ? 0.022 : 0.026, hue, 5);
    const rule = dark
      ? lch(clamp(pageLab.L + 0.16, 0, 1), Math.min(pageLab.C, 0.05), hue)
      : lch(pageLab.L - 0.13, Math.min(pageLab.C, 0.04), hue);
    let best = null,
      bs = 0;
    for (const c of cs) {
      if (c.C < 0.045) continue;
      const s = c.C * c.w ** 0.22 * (0.38 + 0.62 * Math.min(1, hueGap(c.h, hue) / 0.9));
      if (s > bs) {
        bs = s;
        best = c;
      }
    }
    const acc = best
      ? reach(
          page,
          dark,
          dark ? Math.max(best.L, 0.6) : Math.min(best.L, 0.66),
          clamp(best.C, 0.1, 0.19),
          best.h,
          3.2,
        )
      : ink;
    const accText = best
      ? reach(
          page,
          dark,
          dark ? Math.max(best.L, 0.64) : Math.min(best.L, 0.6),
          clamp(best.C, 0.09, 0.17),
          best.h,
          5,
        )
      : ink;
    const onAcc =
      contrast(acc, [255, 255, 255]) >= contrast(acc, [18, 16, 14])
        ? [255, 255, 255]
        : [18, 16, 14];
    return { dark, page, ink, ink2, rule, accent: acc, accentText: accText, onAccent: onAcc };
  }

  /** mode: 'cover' = 播放页，明暗由封面定；'cover-night' = 系统是暗色时的播放页，永远深底；
   *  'light' / 'dark' = 列表页，跟随系统，只带一点封面色相 */
  function derive(data, size, mode) {
    const cs = clusters(data, size);
    let f = cs[0],
      fs = -1;
    for (const c of cs) {
      const s = (c.w * 0.7 + c.e * 0.9) * (1 + Math.min(c.C, 0.14) * 11);
      if (s > fs) {
        fs = s;
        f = c;
      }
    }
    if (mode === 'cover' || mode === 'cover-night') {
      const e = rightEdge(data, size);
      if (e.sd < 0.028 && (mode === 'cover' || e.L < 0.42)) {
        const page = lch(e.L, e.C, e.h),
          dark = e.L < 0.62;
        if (contrast(page, dark ? [255, 255, 255] : [0, 0, 0]) >= 7)
          return { ...build(page, dark, e.h, cs, e), seamless: true };
      }
      const deg = ((f.h * 180) / Math.PI + 360) % 360;
      const yellow = deg > 62 && deg < 118; // 黄色压暗会变成橄榄绿，只走浅底
      const grey = f.C < 0.025;
      let dark = f.L < 0.64;
      if (!grey && f.C >= 0.055 && f.L < 0.78 && !yellow) dark = true; // 中间调的彩色走浓底，比粉彩耐看
      if (grey && f.L > 0.55) dark = false;
      if (mode === 'cover-night') dark = true;
      let lab;
      if (dark) {
        const L = grey
          ? clamp(f.L * 0.5, 0.17, 0.25)
          : yellow
            ? 0.25
            : f.L > 0.64
              ? 0.37
              : clamp(f.L, 0.22, 0.4);
        lab = {
          L: mode === 'cover-night' ? Math.min(L, 0.32) : L,
          C: yellow ? Math.min(f.C, 0.04) : Math.min(f.C, 0.105),
          h: f.h,
        };
      } else
        lab = {
          L: clamp(f.L, 0.875, 0.945),
          C: Math.min(f.C * 0.85, yellow ? 0.08 : 0.05),
          h: f.h,
        };
      return build(lch(lab.L, lab.C, lab.h), dark, lab.h, cs, lab);
    }
    const dark = mode === 'dark';
    const lab = dark
      ? { L: 0.195, C: Math.min(f.C * 0.4, 0.022), h: f.h }
      : { L: 0.962, C: Math.min(f.C * 0.25, 0.011), h: f.h };
    return build(lch(lab.L, lab.C, lab.h), dark, lab.h, cs, lab);
  }
  g.CoverPalette = { derive, contrast, css: (c) => `rgb(${c[0]} ${c[1]} ${c[2]})` };
})(typeof window === 'undefined' ? globalThis : window);
