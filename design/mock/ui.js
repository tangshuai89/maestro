// 各页共用的小件：文字处理、图标、列表行。只拼 HTML，不含状态。
window.UI = (() => {
  const NAME = { qq: 'QQ 音乐', netease: '网易云', spotify: 'Spotify', deezer: 'Deezer' };
  const esc = (s) =>
    String(s).replace(
      /[&<>"]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    );
  const lang = (s) =>
    /[\u3040-\u30ff]/.test(s)
      ? 'ja'
      : /[\uac00-\ud7af]/.test(s)
        ? 'ko'
        : /[\u4e00-\u9fff]/.test(s)
          ? 'zh-CN'
          : 'en';
  const L = (s) => `lang="${lang(s)}"`;
  // 中文和拉丁字母、数字之间补一个空格；只处理纯文本
  const sp = (t) =>
    t
      .replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2')
      .replace(/([A-Za-z0-9])([\u4e00-\u9fff])/g, '$1 $2');
  // 断行：「QQ 音乐」、数字和单位不拆到两行；按钮后面的标点跟着按钮走，不落到下一行开头
  const glue = (html) =>
    html
      .replace(/QQ 音乐/g, 'QQ\u00a0音乐')
      .replace(/(\d) (?=[\u4e00-\u9fff])/g, '$1\u00a0')
      .replace(/(<\/button>|<\/span>)(?=[，。、；：！？）》」])/g, '$1\u2060');
  // 一句一块：放不下就整句换行，不从半句断开
  const lines = (a) => a.map((t) => (t ? `<span class="s">${t}</span>` : '')).join('');
  const list = (a) => (a.length > 1 ? sp(`${a.slice(0, -1).join('、')}和${a.at(-1)}`) : a[0] || '');
  const num = (n) => n.toLocaleString('en');

  const svg = (p, fill) =>
    `<svg viewBox="0 0 24 24" fill="${fill ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const HEART =
    '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>';
  const I = {
    prev: svg('<path d="M18 5.5v13L8.5 12z" fill="currentColor"/><path d="M6 5.5v13"/>'),
    next: svg('<path d="M6 5.5v13L15.5 12z" fill="currentColor"/><path d="M18 5.5v13"/>'),
    pause: svg('<path d="M8 5v14M16 5v14" stroke-width="3.4" stroke-linecap="butt"/>'),
    play: svg('<path d="M8 5.2v13.6L19 12z" fill="currentColor"/>'),
    wait: '<svg class="spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 4a8 8 0 0 1 8 8"/></svg>',
    heart: svg(HEART),
    heartOn: svg(HEART, true),
    vol: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/>'),
    up: svg('<path d="M12 19V5M6 11l6-6 6 6"/>'),
    down: svg('<path d="M12 5v14M6 13l6 6 6-6"/>'),
    grow: svg('<path d="M14 5h5v5M10 19H5v-5M19 5l-6 6M5 19l6-6"/>'),
    lock: svg('<path d="M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v8.5h-13z"/>'),
    gear: svg(
      '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    ),
  };

  const link = (t, go, cls = 'link') =>
    `<button class="${cls}"${go ? ` data-go="${go}"` : ''}>${t}</button>`;
  const heart = (on) =>
    `<button class="h" aria-label="${on ? '取消红心' : '红心'}" aria-pressed="${!!on}">${on ? I.heartOn : I.heart}</button>`;
  const name = (t, small) =>
    `<div class="name"><strong ${L(t.title)}>${esc(t.title)}</strong><small>${small ?? esc(t.artist) + (t.album ? ' · ' + esc(t.album) : '')}</small></div>`;
  const platforms = (t) => (t.sources.length ? t.sources : t.liked).map((p) => NAME[p]).join('　');
  // 列表行：序号、小封面、歌名、右侧说明、时长、红心。on 是当前这首，still 表示它没在响
  const row = (t, n, o = {}) =>
    `<li class="${o.on ? 'on' : ''}${o.cls ? ' ' + o.cls : ''}"><span class="i">${o.on && !o.still ? '<i class="bars"><b></b><b></b><b></b></i>' : n}</span><img src="${t.thumb}" alt="">${name(t, o.small)}<span class="src">${o.src ?? platforms(t)}</span><span class="t">${t.time}</span>${o.end ?? heart(o.liked ?? t.liked.length)}</li>`;

  // 第一次登录 Spotify：先填自己的 Client ID。设置页和第一次打开那页共用
  const spotifyId = (save, quit) =>
    `<li><div><strong>Spotify</strong><small>第一次登录，先去 ${link('Spotify 的开发者后台')} 建一个应用，回调地址填 maestro://spotify-callback　${link('复制')}。再把它的 Client ID 填到下面。</small><label class="find small wide"><input placeholder="Client ID" aria-label="Spotify 的 Client ID">${link('保存，接着登录', save)}${link('先不登', quit, 'txt')}</label></div></li>`;

  return {
    NAME,
    esc,
    lang,
    L,
    sp,
    glue,
    lines,
    list,
    num,
    I,
    link,
    heart,
    name,
    platforms,
    row,
    spotifyId,
  };
})();
