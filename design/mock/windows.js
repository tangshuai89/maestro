// 主窗口以外的画面：迷你窗口三种大小、桌面歌词四种配色、存成图片的歌词。
(() => {
  const D = window.DEMO,
    X = window.SAMPLE;
  const { esc, lang, L, I } = window.UI;
  const q = new URLSearchParams(location.hash.slice(1)),
    songs = [...D.hero, ...D.long];
  const st = { i: +(q.get('song') || 0), theme: q.get('theme') || 'light' };
  const boxes = [...document.querySelectorAll('#desk > section')],
    tips = boxes.map((e) => e.innerHTML);

  const mini = (
    s,
    w,
    l,
  ) => `<button class="face" aria-label="回到主窗口"><img src="${s.cover}" alt=""></button>
    <div class="row"><div class="who"><strong ${L(s.title)}>${esc(s.title)}</strong><small>${esc(s.artist)}</small></div>
    <p class="word" lang="${l}"><b>${esc(w[3])}</b>${esc(w[4])}</p>
    <div class="keys"><button class="ic" aria-label="上一首">${I.prev}</button><button class="play" aria-label="暂停">${I.pause}</button><button class="ic" aria-label="下一首">${I.next}</button><button class="ic heart" aria-label="红心">${I.heartOn}</button><button class="ic grow" aria-label="回到主窗口">${I.grow}</button></div>
    <div class="seek"><i></i></div></div>`;

  const TONES = [
    ['亮', '#fff'],
    ['暗', '#14171a'],
    ['青', '#4fe3f2'],
    ['琥珀', '#ffb02e'],
  ];
  const press = (t, on) => `<button aria-pressed="${on}">${t}</button>`;
  const panel = `<div class="panel"><span>字号${press('小', false)}${press('中', true)}${press('大', false)}</span>
    <span>配色${TONES.map(([t, v], i) => `<button class="dot" style="background:${v}" aria-label="${t}" aria-pressed="${!i}"></button>`).join('')}</span>
    <span>描边${press('开', true)}${press('关', false)}</span><span><button>锁住</button><button>关掉</button></span></div>`;
  const float = (s, w, l, bare) =>
    `<p class="song">${esc(s.title)}　${esc(s.artist)}</p><p class="cur" lang="${l}">${esc(w[3])}<i aria-hidden="true">${esc(w[3])}</i></p><p class="nxt" lang="${l}">${esc(w[4])}</p>${bare ? '' : panel}`;

  // 存成图片：封面整张在上，下面是歌名和歌词，颜色跟播放页一样。点一句就放大那句，前后各留三句
  const poster = (
    s,
    w,
    l,
    whole,
  ) => `<img src="${s.cover}" alt=""><div class="paper"><h2 ${L(s.title)}>${esc(s.title)}</h2><p class="by" ${L(s.artist)}>${esc(s.artist)}</p>
    <ol lang="${l}">${(whole ? [...w, ...w.slice(0, 4)] : w).map((t, i) => `<li${!whole && i === 3 ? ' class="on"' : ''}>${esc(t)}</li>`).join('')}</ol><p class="sign">MAESTRO</p></div>`;

  async function render() {
    const s = songs[((st.i % songs.length) + songs.length) % songs.length],
      sing = X.speak[s.title] || lang(s.title);
    const w = X.lyrics[sing] || X.lyrics['zh-CN'],
      l = sing === 'ja' ? 'ja' : 'zh-CN';
    const im = new Image();
    im.src = s.cover;
    await im.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(im, 0, 0, 64, 64);
    const px = g.getImageData(0, 0, 64, 64).data;
    boxes.forEach((e, n) => {
      const is = (c) => e.classList.contains(c);
      if (!is('float')) {
        // 图片发出去给别人看，不跟系统的亮暗走
        const p = CoverPalette.derive(
          px,
          64,
          st.theme === 'dark' && !is('poster') ? 'cover-night' : 'cover',
        );
        for (const [k, v] of Object.entries({
          page: p.page,
          ink: p.ink,
          ink2: p.ink2,
          rule: p.rule,
          accent: p.accent,
          'accent-text': p.accentText,
          'on-accent': p.onAccent,
        }))
          e.style.setProperty(`--${k}`, CoverPalette.css(v));
      }
      e.innerHTML =
        tips[n] +
        (is('mini')
          ? mini(s, w, l)
          : is('poster')
            ? poster(s, w, l, is('whole'))
            : float(s, w, l, is('bare')));
    });
    document.body.dataset.ready = '1';
  }

  addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') st.i++;
    else if (e.key === 'ArrowLeft') st.i--;
    else if (e.key === 't' || e.key === 'T') st.theme = st.theme === 'dark' ? 'light' : 'dark';
    else return;
    render();
  });
  render();
})();
