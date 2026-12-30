// 没有封面的歌，用歌名和歌手算出一张固定的图形封面：同一首歌每次都一样。
// 图形不碰右边缘，所以播放页的底色能和它接成一整片。
(function (g) {
  // 底色、主色、点缀色；night 表示深色界面也能用
  const SETS = [
    { c: ['#1f3d36', '#efe3c8', '#d8563a'], night: true },
    { c: ['#17233a', '#e58a4e', '#efe4cf'], night: true },
    { c: ['#4a1d24', '#eec9b4', '#e2603f'], night: true },
    { c: ['#2b2a28', '#d9a441', '#efe6d4'], night: true },
    { c: ['#ece2cd', '#211d19', '#cf4a32'] },
    { c: ['#d9a441', '#3a2416', '#f7eeda'] },
    { c: ['#d9b3a6', '#24463f', '#7c2436'] },
    { c: ['#c9d3cf', '#24408e', '#d8563a'] },
  ];
  const SHAPES = [
    // 唱片
    (a, b, c) =>
      `<circle cx="50" cy="50" r="36" fill="${b}"/><circle cx="50" cy="50" r="27" fill="none" stroke="${a}" stroke-width=".35"/><circle cx="50" cy="50" r="20" fill="none" stroke="${a}" stroke-width=".35"/><circle cx="50" cy="50" r="12.5" fill="${c}"/><circle cx="50" cy="50" r="1.6" fill="${a}"/>`,
    // 错开的两个半圆
    (a, b, c) =>
      `<path d="M50 12a32 32 0 0 0 0 64z" fill="${b}"/><path d="M50 24a32 32 0 0 1 0 64z" fill="${c}"/>`,
    // 四块四分之一圆
    (a, b, c) =>
      `<path d="M14 14h36a36 36 0 0 1-36 36z" fill="${b}"/><path d="M50 14a36 36 0 0 0 36 36V14z" fill="${c}"/><path d="M14 86a36 36 0 0 1 36-36v36z" fill="${c}"/><path d="M50 50a36 36 0 0 1 36 36H50z" fill="${b}"/>`,
    // 从左下角散开的弧
    (a, b, c) =>
      [
        [74, b],
        [58, a],
        [42, b],
        [26, a],
        [12, c],
      ]
        .map(([r, f]) => `<path d="M12 88V${88 - r}A${r} ${r} 0 0 1 ${12 + r} 88z" fill="${f}"/>`)
        .join(''),
    // 一大一小
    (a, b, c) =>
      `<circle cx="43" cy="57" r="30" fill="${b}"/><circle cx="77" cy="23" r="8.5" fill="${c}"/>`,
    // 三个圆叠在一起
    (a, b, c) =>
      `<circle cx="34" cy="50" r="22" fill="${b}"/><circle cx="66" cy="50" r="22" fill="${b}"/><path d="M50 34.9a22 22 0 0 1 0 30.2 22 22 0 0 1 0-30.2z" fill="${c}"/>`,
  ];
  const hash = (s) => {
    let h = 2166136261;
    for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    return h >>> 0;
  };
  const uri = (set, body) =>
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 100 100"><rect width="100" height="100" fill="${set.c[0]}"/>${body}</svg>`,
    );

  g.Sleeve = {
    make(title, artist, night) {
      const h = hash(`${title}\u0000${artist}`),
        sets = night ? SETS.filter((s) => s.night) : SETS;
      const set = sets[h % sets.length],
        shape = SHAPES[(h >>> 8) % SHAPES.length];
      return uri(set, shape(...set.c));
    },
    // 什么都没放的时候：一张大唱片
    brand(night) {
      const set = {
          c: night ? ['#1b1815', '#ece2cd', '#e0674b'] : ['#ece2cd', '#211d19', '#cf4a32'],
        },
        [a, b, c] = set.c;
      return uri(
        set,
        `<circle cx="46" cy="54" r="41" fill="${b}"/>${[34, 29, 24].map((r) => `<circle cx="46" cy="54" r="${r}" fill="none" stroke="${a}" stroke-width=".25" opacity=".55"/>`).join('')}<circle cx="46" cy="54" r="14" fill="${c}"/><circle cx="46" cy="54" r="1.7" fill="${a}"/>`,
      );
    },
    count: { sets: SETS.length, shapes: SHAPES.length },
    sample: (k, s) => uri(SETS[k], SHAPES[s](...SETS[k].c)),
  };
})(typeof window === 'undefined' ? globalThis : window);
