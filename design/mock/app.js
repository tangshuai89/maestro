// 演示外壳：状态、换页、播放页。不是产品代码，数据和文字都来自别的文件。
(() => {
  const D = window.DEMO,
    X = window.SAMPLE;
  const $ = (s, r = document) => r.querySelector(s),
    $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { NAME, esc, lang, L, sp, glue, lines, list, num, I, link, spotifyId } = window.UI;

  const q = new URLSearchParams(location.hash.slice(1));
  const songs = [...D.hero, ...D.long];
  const st = {
    view: q.get('view') || 'player',
    sub: q.get('sub') || '',
    i: +(q.get('song') || 0),
    theme:
      q.get('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
    paused: false,
  };
  const app = $('#app');

  /* ---------- 颜色 ---------- */

  const paint = (el, p) => {
    for (const [k, v] of Object.entries({
      page: p.page,
      ink: p.ink,
      ink2: p.ink2,
      rule: p.rule,
      accent: p.accent,
      'accent-text': p.accentText,
      'on-accent': p.onAccent,
    }))
      el.style.setProperty('--' + k, CoverPalette.css(v));
  };
  const cache = new Map();
  async function pixels(src) {
    if (cache.has(src)) return cache.get(src);
    const im = new Image();
    im.src = src;
    await im.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, 64, 64);
    const px = g.getImageData(0, 0, 64, 64).data;
    cache.set(src, px);
    return px;
  }

  /* ---------- 歌名字号：从大到小试，取第一个放得下的；两行还放不下才省略 ---------- */

  function fit(h) {
    h.style.fontSize = '';
    const max = parseFloat(getComputedStyle(h).fontSize); // --fs-title
    const steps = [1, 0.86, 0.74, 0.63, 0.54, 0.46, 0.4].map((k) =>
      Math.max(27, Math.round(max * k)),
    );
    h.classList.remove('clamp2');
    for (const [n, s] of steps.entries()) {
      h.style.fontSize = s + 'px';
      const lines = Math.round(h.scrollHeight / (s * 1.1));
      if (lines <= 1 || (lines <= 2 && n > 0)) return { size: s, lines, cut: false };
    }
    h.classList.add('clamp2');
    return { size: steps.at(-1), lines: 2, cut: true };
  }

  /* ---------- 播放页 ---------- */

  const NAV = () => [
    ['player', '正在播放'],
    ['library', st.sub === 'empty' ? '红心库' : `红心库<b>${num(D.total)}</b>`],
    ['playlists', '歌单'],
    ['search', '搜索'],
    ['reco', '推荐'],
    ['settings', '设置'],
  ];
  const nav = () =>
    `<span class="brand">MAESTRO</span>${NAV()
      .map(
        ([v, t]) =>
          `<button data-go="${v}"${v === st.view || (v === 'player' && st.view === 'idle') ? ' aria-current="page"' : ''}>${t}</button>`,
      )
      .join('')}`;
  // 句子里的名字左右按需留空格，名字本身可以点
  const mid = (t, go) =>
    `${/^[A-Za-z0-9]/.test(t) ? ' ' : ''}${link(t, go)}${/[A-Za-z0-9]$/.test(t) ? ' ' : ''}`;

  function caption(s) {
    const album = s.album ? `选自《${esc(s.album)}》。` : '',
      from = NAME[s.from] || '网易云',
      synced = sp(list(s.liked.map((p) => NAME[p])));
    if (st.sub === 'trial')
      return lines([
        album,
        '正在从 Deezer 播放 30 秒试听。',
        `想听全曲，要登录 ${link('QQ 音乐', 'settings:accounts')}或${link('网易云', 'settings:accounts')}。`,
      ]);
    if (st.sub === 'failed')
      return `<strong>放不了</strong>${lines(['它在 QQ 音乐的付费专辑里，要单独买。', '别的平台没有。', '4 秒后放下一首。'])}<span class="acts">${link('留在这首')}${link('现在就放下一首')}${link('去 QQ 音乐看看')}</span>`;
    if (st.sub === 'loading')
      return lines([album, `正在从${mid(from, 'settings:order')}取这首歌。`]);
    const cn = s.liked.some((p) => p === 'qq' || p === 'netease');
    return `${lines([
      album,
      `正在从${mid(from, 'settings:order')}播放${s.from === 'spotify' ? '' : `，音质${quality()}`}。`,
      `红心已同步到${/^[A-Za-z]/.test(synced) ? ' ' : ''}${synced}。`,
    ])}${cn ? `<span class="s opt">QQ 音乐和网易云上有 ${X.likes}人红心了它。</span>` : ''}`;
  }

  // 点音质，菜单往上弹；平台没给的档位不列出来
  const quality = () =>
    st.sub === 'quality'
      ? `<span class="pop-at">${link('极高 320', 'player')}<span class="pop" role="menu"><button role="menuitem">标准</button><button role="menuitem">极高 320<small>现在用的</small></button><button role="menuitem">无损<small>要会员</small></button></span></span>`
      : link('极高 320', 'player:quality');

  const verbs = `<div><span>推荐</span><p class="verbs">${link('从这首歌出发', 'reco:running')}${link('按红心库挑', 'reco:running')}</p>${link('说一句想听什么', 'reco', 'txt')}</div>`;
  function next() {
    const t = X.next.map((id) => D.pool[id]),
      one = (x) =>
        `<b ${L(x.title)}>${esc(x.title.replace(/\s*[（(].*$/, ''))}</b><span>${esc(x.artist)}</span>`;
    if (st.sub === 'radio')
      return `<div><span>接下来</span><p class="plain">没有队列，放完接着听网易云的私人 FM</p>${link('换个电台', 'queue:radio', 'txt')}</div>${verbs}`;
    if (st.sub === 'reason')
      return `<div><span>接下来</span><p>${one(t[0])}</p>${link('队列 10', 'queue', 'txt')}</div><div class="why"><span>理由</span><p>${X.picks[0][1]}和你红心里的《Lemon》是一路的。</p></div>${verbs}`;
    return `<div><span>接下来</span><p>${t.map(one).join('')}</p>${link('队列 12', 'queue', 'txt')}</div>${verbs}`;
  }

  function lyrics(s) {
    const l = s.sing,
      words = X.lyrics[l] || X.lyrics['zh-CN'],
      ol = $('.lyrics'),
      note = $('.lyric-note');
    ol.lang = l === 'ja' ? 'ja' : 'zh-CN';
    ol.className = 'lyrics';
    const from = sp('歌词来自' + (NAME[s.liked.find((p) => p !== 'spotify')] || '网易云')),
      acts = `${link('复制')}${link('存成图片')}${link('换个来源')}`;
    if (st.sub === 'nolyrics') {
      ol.className = 'lyrics none';
      ol.innerHTML = '<li>没有找到歌词。</li>';
      note.innerHTML = `${link('去别的平台找找')}${link('去网易云补一份')}`;
      return;
    }
    if (st.sub === 'loading') {
      ol.className = 'lyrics wait';
      ol.innerHTML = [32, 40, 26, 58, 44, 34, 38]
        .map((w) => `<li style="width:${w}%"></li>`)
        .join('');
      note.innerHTML = '正在找歌词。';
      return;
    }
    if (st.sub === 'unsynced') {
      ol.className = 'lyrics plain';
      ol.innerHTML = [...words, ...words.slice(0, 5)].map((w) => `<li>${esc(w)}</li>`).join('');
      note.innerHTML = `${from}，没有时间标记，不会跟着歌走。${acts}`;
      return;
    }
    if (st.sub === 'failed') {
      ol.className = 'lyrics dim';
      ol.innerHTML = words.map((w) => `<li>${esc(w)}</li>`).join('');
      note.innerHTML = `${from}。${acts}`;
      return;
    }
    const act = `<span class="do">${link('从这句放')}${link('复制')}${link('存成图片')}</span>`;
    ol.innerHTML = words
      .map(
        (w, i) =>
          `<li${i === 3 ? ' class="on"' : i === 4 && st.sub === 'line' ? ' class="hot"' : ''}>${esc(w)}${act}</li>`,
      )
      .join('');
    note.innerHTML = `${from}。${acts}`;
  }

  // 没有歌的两页：第一次打开、没有在放的歌
  const BLANK = {
    idle: () => ({
      title: '今天放什么？',
      by: '',
      html: `<ol class="ways">${[
        ['红心库', `${num(D.total)} 首，随便点一首开始`, 'library'],
        ['按红心库挑 10 首', '挑库里没有的', 'reco:running'],
        ['说一句想听什么', '比如「下雨天开车听的日文歌」', 'reco'],
        ['听网易云的私人 FM', '一首接一首，不用选', 'player:radio'],
      ]
        .map(
          ([t, d, go]) =>
            `<li><button data-go="${go}"><strong>${t}</strong><small>${d}</small></button></li>`,
        )
        .join('')}</ol>`,
    }),
    welcome: () => {
      const ready = st.sub === 'ready';
      const rows = [
        ['QQ 音乐', '搜歌、放全曲、同步红心', ready],
        ['网易云', '搜歌、放全曲、同步红心，还有私人 FM', ready],
        ['Spotify', '搜歌、同步红心，Premium 能放全曲', false],
        ['Deezer', '每首歌 30 秒试听', null],
      ];
      return {
        title: '先把歌接进来。',
        by: '',
        html: `<p class="words">登录几个平台都行。你在各处点过的红心会合成一个库，以后点一次，几个平台一起记。登录信息只存在这台电脑上。</p>
        <ol class="set-rows big">${rows.map(([t, d, on]) => (t === 'Spotify' && st.sub === 'spotify' ? spotifyId('welcome:ready', 'welcome') : `<li><div><strong>${t}</strong><small>${d}</small></div>${on === null ? '<span class="t">不用登录</span>' : on ? `<span class="ok">${X.who}，已登录</span>` : link('登录', t === 'Spotify' ? 'welcome:spotify' : 'welcome:ready')}</li>`)).join('')}</ol>
        <div class="verbs line"><button class="solid" data-go="player">${ready ? '导入红心，开始听' : '先不登录，听听看'}</button>${ready ? '<span class="words">以后在设置里还能接别的平台</span>' : '<span class="words">会放 Deezer 的公开榜单，每首 30 秒</span>'}</div>`,
      };
    },
  };

  /* ---------- 画一遍 ---------- */

  async function render() {
    const blank = BLANK[st.view],
      open = blank || st.view === 'player',
      night = st.theme === 'dark';
    const s = { ...songs[((st.i % songs.length) + songs.length) % songs.length] };
    s.lang = lang(s.title);
    s.sing = X.speak[s.title] || s.lang;
    if (blank) s.cover = Sleeve.brand(night);
    else if (st.sub === 'nocover') s.cover = Sleeve.make(s.title, s.artist, night);
    Object.assign(app.dataset, {
      layout: open ? 'open' : 'sheet',
      view: st.view,
      sub: st.sub,
      theme: st.theme,
    });

    const px = await pixels(s.cover),
      cover = CoverPalette.derive(px, 64, night ? 'cover-night' : 'cover');
    paint(app, cover);
    paint($('.sheet'), CoverPalette.derive(px, 64, st.theme));
    $('.cover img').src = s.cover;
    await $('.cover img').decode();

    $('.now .caption .words').innerHTML = blank ? '' : glue(caption(s));
    const words = X.lyrics[s.sing] || X.lyrics['zh-CN'],
      small = $('.now-title');
    small.innerHTML = `<strong ${L(s.title)}>${esc(s.title)}</strong><span>${esc(s.artist)}</span><em lang="${s.sing === 'ja' ? 'ja' : 'zh-CN'}"><b>${esc(words[3])}</b><i>${esc(words[4])}</i><i>${esc(words[5])}</i></em>`;

    const b = blank?.(),
      h = $('h1');
    $('.story .nav').innerHTML =
      st.view === 'welcome' ? '<span class="brand">MAESTRO</span>' : nav();
    h.textContent = b ? b.title : s.title;
    h.lang = b ? 'zh-CN' : s.lang;
    h.title = h.textContent;
    $('.by').textContent = b ? '' : s.artist;
    $('.blank').innerHTML = b ? glue(b.html) : '';
    if (!b) {
      lyrics(s);
      $('.next').innerHTML = next();
    }

    const busy = st.sub === 'loading',
      stop = blank || st.sub === 'failed' || st.paused,
      total = st.sub === 'trial' ? '00:30' : s.time;
    $('.ctl').innerHTML =
      `<button class="ic" aria-label="上一首">${I.prev}</button><button class="play" aria-label="${busy ? '加载中' : stop ? '播放' : '暂停'}">${busy ? I.wait : stop ? I.play : I.pause}</button><button class="ic" aria-label="下一首">${I.next}</button><span class="time">${blank ? '' : busy || st.sub === 'failed' ? `00:00 / ${total}` : st.sub === 'trial' ? `00:12 / ${total}` : `01:36 / ${total}`}</span>`;
    $('.act').innerHTML =
      `<button class="ic heart" aria-label="红心" aria-pressed="true">${I.heartOn}</button><button class="txt" title="取消红心，跳过这首">不想听</button><span class="sp"></span><button class="ic" aria-label="静音">${I.vol}</button><span class="vol"><i></i></span><button class="txt" data-go="queue"${st.view === 'queue' ? ' aria-current="page"' : ''}>队列</button><button class="txt extra">桌面歌词</button><button class="txt extra">迷你窗口</button>`;
    $('.sheet').innerHTML = open
      ? ''
      : glue(`<nav class="nav">${nav()}</nav>${SHEETS[st.view]({ s, sub: st.sub })}`);
    for (const el of $$('[data-paint]'))
      paint(
        el,
        CoverPalette.derive(await pixels(el.dataset.paint), 64, night ? 'cover-night' : 'cover'),
      );

    window.__fit = open ? fit(h) : null;
    window.__pal = cover;
    document.title = `${b ? b.title : s.title} · Maestro`;
    document.body.dataset.ready = '1';
  }

  /* ---------- 演示操作 ---------- */

  const go = (o) => {
    Object.assign(st, o);
    return render();
  };
  const menu = $('.menu');
  menu.innerHTML = `<p>全部画面　<span>M 或 Esc 关掉　← → 换歌　T 换亮暗</span></p>${FRAMES.map(
    (g) =>
      `<section><h6>${g.group}</h6>${g.items
        .filter((f) => !/^size-/.test(f.id))
        .map((f) =>
          f.file === 'index.html'
            ? `<button data-frame="${f.id}">${f.title}</button>`
            : `<a href="${f.file}#song=${f.state.i}">${f.title}</a>`,
        )
        .join('')}</section>`,
  ).join('')}`;
  addEventListener('resize', () => app.dataset.layout === 'open' && fit($('h1')));
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'm' || e.key === 'M') {
      menu.hidden = !menu.hidden;
      return;
    }
    if (e.key === 'Escape') {
      if (!menu.hidden) menu.hidden = true;
      else go({ view: 'player', sub: '' });
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      go({ paused: !st.paused });
      return;
    }
    const v = {
      1: 'player',
      2: 'library',
      3: 'playlists',
      4: 'search',
      5: 'reco',
      6: 'queue',
      7: 'settings',
    }[e.key];
    if (e.key === 'ArrowRight') go({ i: st.i + 1 });
    else if (e.key === 'ArrowLeft') go({ i: st.i - 1 });
    else if (e.key === 't' || e.key === 'T') go({ theme: st.theme === 'dark' ? 'light' : 'dark' });
    else if (v) go({ view: v, sub: '' });
  });
  addEventListener('click', (e) => {
    const f = e.target.closest('[data-frame]'),
      b = e.target.closest('[data-go]');
    if (f) {
      const x = FRAMES.flatMap((g) => g.items).find((y) => y.id === f.dataset.frame);
      menu.hidden = true;
      go({ ...x.state });
      return;
    }
    if (b) {
      const [view, sub = ''] = b.dataset.go.split(':');
      go({ view, sub });
      return;
    }
    if (e.target.closest('.play')) {
      go({ paused: !st.paused });
      return;
    }
    const h = e.target.closest('.h, .heart');
    if (h) {
      const on = h.getAttribute('aria-pressed') !== 'true';
      h.setAttribute('aria-pressed', on);
      h.innerHTML = on ? I.heartOn : I.heart;
    }
  });

  Object.assign(window, { __songs: songs.length, __go: go, __fitTitle: fit });
  render();
})();
