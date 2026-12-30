// 从右边盖上来的每一页。只拼 HTML；状态和换页在 app.js。
window.SHEETS = (() => {
  const { NAME, esc, L, sp, list, num, I, link, heart, name, row, spotifyId } = window.UI;
  const D = window.DEMO,
    X = window.SAMPLE;
  const P = (id) => D.pool[id];
  const same = (t, s) => t.title === s.title && t.artist === s.artist;

  const head = (title, meta = '', acts = '') =>
    `<header class="head"><h2>${title}</h2>${meta ? `<p class="meta">${meta}</p>` : ''}${acts ? `<div class="do">${acts}</div>` : ''}</header>`;
  const rows = (html, cls = '') => `<ol class="rows ${cls}">${html}</ol>`;
  const tab = (t, on, go) =>
    `<button aria-pressed="${!!on}"${go ? ` data-go="${go}"` : ''}>${t}</button>`;
  const solid = (t, go) => `<button class="solid"${go ? ` data-go="${go}"` : ''}>${t}</button>`;
  const notice = (t, acts = '') => `<p class="notice" role="status">${t}${acts}</p>`;
  const band = (ids, n) =>
    `<div class="band">${ids
      .slice(0, n)
      .map((id) => `<img src="${P(id).thumb}" alt="">`)
      .join('')}</div>`;

  /* ---------- 红心库 ---------- */

  const LIB = [
    '45',
    '04',
    '47',
    '26',
    '03',
    '53',
    '10',
    '36',
    '24',
    '46',
    '09',
    '12',
    '34',
    '57',
    '18',
    '52',
    '30',
    '02',
    '39',
    '50',
  ];
  function library({ s, sub }) {
    if (sub === 'empty')
      return `${head('红心库')}<div class="empty"><p class="big">还没有歌。</p><p class="words">QQ 音乐和网易云已经登录，Spotify 还没有。同一首歌在几个平台都点过红心，导进来只算一条。</p><div class="verbs">${solid('导入红心')}${link('登录 Spotify', 'settings:accounts')}</div></div>`;
    const by = Object.entries(D.counts).sort((a, b) => b[1] - a[1]);
    const busy = sub === 'importing',
      open = sub === 'versions',
      add = sub === 'add';
    const items = LIB.map((id, n) => {
      const t = P(id),
        on = same(t, s);
      if (id !== '26')
        return row(t, n + 1, {
          on,
          still: sub === 'failed',
          cls: add && n === 1 ? 'hot' : '',
          src:
            add && n === 1
              ? '<span class="pop-at"><button class="link">加进歌单</button>' + picker() + '</span>'
              : undefined,
        });
      return (
        row(t, n + 1, {
          on,
          cls: open ? 'open' : '',
          src: `<button class="link">${open ? '收起' : '3 个版本'}</button>`,
        }) + (open ? versions(t) : '')
      );
    }).join('');
    return `${head('红心库', busy ? '' : '上次导入：今天 15:40', busy ? '' : link('重新导入', 'library:importing'))}
      <label class="find"><input placeholder="在红心库里找歌名或歌手" aria-label="在红心库里找"></label>
      ${busy ? notice('正在重新导入三个平台的红心。导完之前，现在的库照常能用。') : ''}
      ${sub === 'partial' ? notice('Spotify 没导进来：登录过期了。', link('重新登录', 'settings:accounts')) : ''}
      <div class="tabs">${tab(`全部 ${num(D.total)}`, true)}${by.map(([k, v]) => tab(`${NAME[k]} ${num(v)}`)).join('')}</div>
      ${rows(items, busy ? 'busy' : '')}`;
  }
  const versions = () =>
    `<li class="vers"><ul>${[
      ['录音室版', '04:47', 'QQ 音乐　网易云　Spotify'],
      ['现场版', '05:12', '网易云'],
      ['翻唱', '04:30', 'QQ 音乐'],
    ]
      .map(([k, d, p]) => `<li><span>${k}</span><em>${p}</em><span class="t">${d}</span></li>`)
      .join('')}</ul></li>`;
  const picker = () =>
    `<span class="pop" role="menu">${X.playlists
      .slice(0, 4)
      .map(
        (p, i) =>
          `<button role="menuitem">${p.name}${i === 1 ? '<small>已经在里面</small>' : ''}</button>`,
      )
      .join('')}<button class="new">新建一张…</button></span>`;

  /* ---------- 歌单 ---------- */

  const said = (p) => (p.said ? `由一句话生成：${p.said}` : '自己攒的');
  function playlists({ s, sub }) {
    if (sub === 'one' || sub === 'delete') {
      const p = X.playlists[0];
      return `<div class="strip">${band(p.ids, 12)}</div>
        ${head(p.name, `${p.n} 首，${p.dur}`)}
        <p class="from">由一句话生成：「${p.said}」</p>
        ${sub === 'delete' ? `${notice('删掉这张歌单？里面的歌不受影响，只是没有这张歌单了。')}<div class="verbs line">${solid('删掉', 'playlists')}${link('算了', 'playlists:one')}</div>` : `<div class="verbs line">${solid('播放')}${link('加歌')}${link('改名')}${link('导出成文本')}${link('删掉这张', 'playlists:delete', 'txt')}</div>`}
        ${rows(p.ids.map((id, n) => row(P(id), n + 1, { on: same(P(id), s), end: '<button class="x">移出</button>' })).join(''), 'ends')}`;
    }
    if (sub === 'import' || sub === 'read') {
      const r = X.remote,
        find = (v) =>
          `<div class="find"><input value="${v}" placeholder="歌单链接或编号" aria-label="歌单链接或编号">${link('读取', 'playlists:read')}</div>`,
        top = head('从平台导入', '', link('回到歌单', 'playlists'));
      if (sub === 'import')
        return `${top}${find('')}
        <p class="words hint">QQ 音乐、网易云、Deezer 的歌单链接都行，只填数字编号也可以。Spotify 的歌单还读不了。</p>
        <h4>你在网易云的歌单</h4>
        <ol class="names">${X.mine.map(([t, n, p]) => `<li>${link(t, 'playlists:read', '')}<span>${p}</span><span class="t">${num(n)} 首</span></li>`).join('')}</ol>`;
      return `${top}${find('music.163.com/playlist?id=2829883282')}
        <section class="got"><div><h3>${r.name}</h3><p class="words">${r.from}上写着 ${r.said} 首，能读到的有 ${r.got} 首。</p></div><div class="verbs">${solid('存成歌单')}${link('现在就放')}${link('接到队列后面')}</div></section>
        ${rows(r.ids.map((id, n) => row(P(id), n + 1, { liked: n % 3 === 0, src: r.vip.includes(id) ? '要会员' : '' })).join(''))}`;
    }
    return `${head('歌单', `${X.playlists.length} 张，存在这台电脑上`, link('新建', 'playlists:new') + link('从平台导入', 'playlists:import'))}
      <ol class="lists">${sub === 'new' ? `<li class="new"><label class="find"><input placeholder="给它起个名字" aria-label="歌单名">${solid('新建', 'playlists')}${link('算了', 'playlists', 'txt')}</label></li>` : ''}${X.playlists.map((p, i) => `<li><button class="name" data-go="playlists:one"><strong>${p.name}</strong><small>${said(p)}</small></button><span class="n">${p.n} 首<br>${p.dur}</span>${band(p.ids, 6)}</li>`).join('')}</ol>`;
  }

  /* ---------- 搜索 ---------- */

  const ALB = [0, 2, 3, 4, 8, 9, 10, 11, 12];
  function search({ s, sub }) {
    const box = (v) =>
      `<div class="head"><input value="${v}" placeholder="歌名、歌手或专辑" aria-label="搜索">${v ? '<button class="link">清掉</button>' : ''}</div>`;
    const bar = (alb, n) =>
      `<div class="tabs under">${tab(alb ? '歌曲' : `歌曲 ${n}`, !alb, 'search')}${tab('专辑', alb, 'search:albums')}<span class="sp"></span>${['全部', 'QQ 音乐', '网易云', 'Spotify', 'Deezer'].map((t, i) => tab(t, i === 0)).join('')}</div>`;
    if (sub === 'idle')
      return `${box('')}<div class="recent"><h4>最近搜过${link('清空', '', 'txt')}</h4><p>${X.searched.map((t) => `<button ${L(t)}>${t}</button>`).join('')}</p></div>`;
    if (sub === 'none')
      return `${box(`${D.search[0].artist} 江南水乡小调`)}${bar(false, 0)}<div class="empty"><p class="big">一首也没有。</p><p class="words">换个写法试试，比如只写歌名，或者用原来的语言。Spotify 没登录，这次没有搜它。</p><div class="verbs">${link('登录 Spotify', 'settings:accounts')}</div></div>`;
    if (sub === 'albums') {
      const a = D.album,
        half = Math.ceil(a.tracks.length / 2);
      return `${box(D.album.artist)}${bar(true)}
        <div class="flow"><section class="spread" data-paint="${a.cover}"><img src="${a.cover}" alt=""><div class="in"><div class="top"><h3>${a.title}</h3><div class="verbs">${solid('播放')}${link('收藏这张专辑')}</div><p class="words">${a.artist}，${a.tracks.length} 首。QQ 音乐、网易云和 Spotify 都有。</p></div>
        <ol class="tracks" style="--half:${half}">${a.tracks.map((t, i) => `<li><span>${i + 1}</span><b>${t.title}</b><span class="t">${t.time}</span></li>`).join('')}</ol></div></section>
        <div class="albums big">${ALB.map((i) => D.albums[i])
          .map((x) => `<button><img src="${x.cover}" alt=""><p>${esc(x.title)}</p></button>`)
          .join('')}</div></div>`;
    }
    if (sub === 'busy')
      return `${box(D.search[0].artist)}${bar(false, '')}${rows([54, 38, 62, 46, 30, 58, 42, 50, 36].map((w, i) => `<li class="ghost"><span class="i">${i + 1}</span><u></u><b style="width:${w}%"></b></li>`).join(''), 'busy')}<p class="words hint after">四个平台一起搜，最多等 5 秒。</p>`;
    const partial = sub === 'partial',
      found = partial
        ? D.search
            .map((t) => ({ ...t, sources: t.sources.filter((p) => p !== 'netease') }))
            .filter((t) => t.sources.length)
        : D.search;
    const uniq = D.search
      .filter((t, i, a) => a.findIndex((x) => x.album === t.album) === i)
      .slice(0, 8);
    return `${box(D.search[0].artist)}${bar(false, D.searchAll)}
      ${partial ? notice('这次没搜到网易云的：登录过期了。', link('重新登录', 'settings:accounts')) : ''}
      <div class="albums">${uniq.map((t) => `<button data-go="search:albums"><img src="${t.thumb}" alt=""><p>${esc(t.album || t.title)}</p></button>`).join('')}</div>
      ${rows(
        found
          .map((t, i) => {
            const dead = i === 4 && !partial;
            return row(t, i + 1, {
              on: same(t, s),
              cls: dead ? 'dead' : '',
              src:
                i === 2
                  ? `<button class="link">${partial ? 3 : 4} 个版本</button>`
                  : dead
                    ? '四个平台都放不了'
                    : undefined,
            });
          })
          .join(''),
      )}`;
  }

  /* ---------- 推荐 ---------- */

  function reco({ s, sub }) {
    const say = (v, act) =>
      `<div class="head say"><input value="${v}" placeholder="说一句想听什么" aria-label="说一句想听什么">${act}</div>`;
    if (sub === 'nokey')
      return `${head('推荐')}<div class="empty"><p class="big">先填一把 DeepSeek 的 key。</p><p class="words">推荐是 DeepSeek 挑的，用你自己的 key，费用算在你的账号上。key 只存在这台电脑上。不填也不影响听歌、搜歌和同步红心。</p><div class="find"><input placeholder="sk-" aria-label="DeepSeek key"><button class="solid">保存</button></div></div>`;
    if (sub === 'running')
      return `${say(X.ask, link('不等了', 'reco'))}<div class="empty wait"><p class="big">正在挑。</p><p class="words">先从各个平台找一批真能放的歌，再从里面选 10 首。你可以接着听，挑好了会出现在这里。</p></div>`;
    if (sub === 'result') {
      const t = D.hero[8];
      return `${say(X.ask, link('重新挑', 'reco:running'))}
        <p class="sense">${X.sense}<span>${X.intent.map(([k, v]) => `${k}：${sp(v)}`).join('　')}</span></p>
        <div class="verbs line">${solid('现在就放')}${link('接到队列后面')}${link('存成歌单')}<span class="words">现在就放，会换掉队列里的 12 首</span></div>
        <section class="spread lead" data-paint="${t.cover}"><img src="${t.cover}" alt=""><div class="in"><h3 ${L(t.title)}>${esc(t.title)}</h3><p class="by" ${L(t.artist)}>${esc(t.artist)}</p><p class="why">${X.lead}</p></div></section>
        ${rows(
          X.picks
            .map(([id, why], n) => {
              const p = P(id);
              return `<li><span class="i">${n + 2}</span><img src="${p.thumb}" alt="">${name(p, esc(p.artist))}<span class="why">${why}</span><span class="t">${p.time}</span>${heart(false)}</li>`;
            })
            .join(''),
          'whys',
        )}`;
    }
    return `${say('', solid('挑 10 首', 'reco:running'))}
      <p class="tries">${X.tries.map((t) => `<button>${t}</button>`).join('')}</p>
      <ol class="ways"><li><button data-go="reco:running"><strong>按红心库挑</strong><small>根据你红心过的 ${num(D.total)} 首，挑 10 首库里没有的</small></button></li><li><button data-go="reco:running"><strong>从这首歌出发</strong><small>挑 10 首和《${esc(s.title)}》差不多的</small></button></li></ol>
      <h4>以前挑的</h4><ol class="lists was">${X.playlists
        .filter((p) => p.said)
        .slice(0, 4)
        .map(
          (p) =>
            `<li><button class="name" data-go="playlists:one"><strong>${p.said}</strong><small>存成了歌单「${p.name}」，${p.n} 首</small></button>${band(p.ids, 6)}</li>`,
        )
        .join('')}</ol>`;
  }

  /* ---------- 队列 ---------- */

  const RADIO = (on) =>
    `<ol class="radios">${X.radios.map(([p, t, d]) => `<li${p === on ? ' class="on"' : ''}><button><strong>${NAME[p]}　${t}</strong><small>${d}</small></button>${p === 'deezer' ? link('换个榜单') : ''}</li>`).join('')}</ol>`;
  function queue({ s, sub }) {
    const bar = (k) =>
      `<div class="tabs under">${tab('接下来', k !== 'history', 'queue')}${tab('放过的', k === 'history', 'queue:history')}</div>`;
    if (sub === 'history')
      return `${head('队列', '', link('清空放过的'))}${bar('history')}${rows(X.history.map(([id, at], n) => row(id === '16' ? { ...P(id), thumb: Sleeve.make(P(id).title, P(id).artist) } : P(id), n + 1, { src: at })).join(''))}`;
    if (sub === 'radio')
      return `${head('队列')}${bar()}<p class="from lone">现在没有队列，放完一首接着放电台里的下一首。点歌单、搜索结果或推荐里的歌，就会排成队列。</p><h4>电台放哪个</h4>${RADIO('netease')}`;
    return `${head('队列', '12 首，48 分')}${bar()}${rows(X.queue.map((id, n) => row(P(id), n + 1, { on: n === 0, cls: '', end: '<button class="x">移出</button>' })).join('') + '<li class="end">放完从头再来。想换口味，可以' + link('从这首歌出发', 'reco:running') + '再挑一批。</li>', 'ends')}`;
  }

  /* ---------- 设置 ---------- */

  const TOC = [
    ['accounts', '平台账号'],
    ['order', '播放顺序'],
    ['sound', '声音'],
    ['reco', '推荐'],
    ['library', '红心库'],
    ['backup', '备份'],
    ['keys', '快捷键'],
    ['about', '关于'],
  ];
  const line = (k, v, act = '') =>
    `<li><div><strong>${k}</strong>${v ? `<small>${v}</small>` : ''}</div>${act}</li>`;
  const pick = (a, on) => `<div class="tabs">${a.map((t) => tab(t, t === on)).join('')}</div>`;

  const PANES = {
    accounts(k) {
      const wait = k === 'wait',
        fail = k === 'fail';
      const sp3 = wait
        ? ['在浏览器里登录，完成以后这里会自己变。', link('不登了')]
        : fail
          ? [
              '<span class="bad">浏览器登录完了，但 Spotify 没有把结果送回来。看看默认浏览器能不能打开。</span>',
              link('再试一次') + link('看详情', '', 'txt'),
            ]
          : [
              '<span class="bad">登录过期了，红心暂时同步不过去。</span>',
              link('重新登录', 'settings:accounts-wait'),
            ];
      const ok = (r) => `${X.who}，12 分钟前确认过登录有效。最近 24 小时搜了 42 次，${r}`;
      return `<ol class="set-rows big">${line('QQ 音乐', ok('都成功了'), link('退出', '', 'txt'))}${line('网易云', ok('3 次没成功，最近一次在 3 小时前'), link('退出', '', 'txt'))}${k === 'id' ? spotifyId('settings:accounts-wait', 'settings:accounts') : line('Spotify', sp3[0], `<span class="acts">${sp3[1]}</span>`)}${line('Deezer', '不用登录，每首歌有 30 秒试听')}</ol><p class="words">登录都在各平台自己的页面里完成。登录信息只存在这台电脑上，不会上传。</p>`;
    },
    order: () =>
      `<ol class="set-rows big order">${X.priority.map((p, i) => `<li><em>${i + 1}</em><div><strong>${NAME[p]}</strong></div><span class="acts"><button class="ic" aria-label="上移"${i ? '' : ' disabled'}>${I.up}</button><button class="ic" aria-label="下移"${i < 3 ? '' : ' disabled'}>${I.down}</button></span></li>`).join('')}</ol><p class="words">一首歌在几个平台都有时，先从排在前面的平台放。放不出来，会自动换下一个。${link('恢复默认顺序')}</p>`,
    sound() {
      const W = 100 / X.bands.length,
        x = (i) => (i + 0.5) * W,
        y = (g) => 50 - g * 4.4;
      const pts = X.rock.map((g, i) => [x(i), y(g)]);
      const path = pts
        .map(([a, b], i) => {
          if (!i) return `M${a} ${b}`;
          const [c, d] = pts[i - 1],
            m = (a + c) / 2;
          return `C${m} ${d} ${m} ${b} ${a} ${b}`;
        })
        .join('');
      return `<ol class="set-rows"><li><div><strong>音量</strong></div><span class="vol long"><i></i></span><span class="t">66%</span>${link('静音')}</li>
        <li class="tall"><div class="cap"><strong>均衡器</strong>${pick(['关', ...X.presets], '摇滚')}</div>
        <div class="eq"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M0 50H100" class="zero"/><path d="${path}" class="curve"/></svg>${X.rock.map((g, i) => `<span style="left:${x(i)}%"><i style="top:${y(g)}%"></i><b>${g > 0 ? '+' : g < 0 ? '−' : ''}${Math.abs(g)}</b><small>${X.bands[i]}</small></span>`).join('')}</div></li>
        <li><div><strong>两首歌之间淡入淡出</strong></div>${pick(['关', '1 秒', '2 秒', '3 秒', '5 秒', '8 秒'], '2 秒')}</li></ol><p class="words">用 Spotify Premium 放全曲时，均衡器和淡入淡出不起作用。</p>`;
    },
    reco: () =>
      `<ol class="set-rows">${line('DeepSeek 的 key', '填好了，推荐能用', `<span class="acts">${link('换一把')}${link('删掉', '', 'txt')}</span>`)}${line('参考的红心', `${num(D.total)} 首，跟着红心库一起更新`)}</ol><p class="words">推荐用你自己的 key，费用算在你的 DeepSeek 账号上。key 只存在这台电脑上。</p>`,
    library: (k) =>
      `<ol class="set-rows">${Object.entries(D.counts)
        .sort((a, b) => b[1] - a[1])
        .map(([k, v]) => line(NAME[k], `${num(v)} 首`, link('清掉这个平台的', '', 'txt')))
        .join(
          '',
        )}${k === 'ask' ? `<li class="ask"><div><strong>全部清空？</strong><small>只清这台电脑上的红心库，各平台上的红心不动。清完可以重新导入。</small></div><span class="acts">${solid('清空')}${link('算了', 'settings:library')}</span></li>` : line('全部', `合起来 ${num(D.total)} 首`, link('全部清空', 'settings:library-ask', 'txt'))}</ol>`,
    backup: (
      k,
    ) => `<ol class="set-rows">${line('自动备份', '每天存一份到本机，现在有 14 份', link('现在存一份'))}
      <li><div><strong>导出</strong><small>登录信息、红心库、歌单和设置，加密打包成一个文件。口令丢了就打不开。</small><label class="find small"><input value="maple-ocean-flint-raven" aria-label="口令"><button class="link">换一个口令</button></label></div>${link('导出')}</li>
      ${k === 'done' ? `<li><div><strong>导入</strong><small>导进来了，重启 Maestro 以后生效。</small></div>${solid('现在重启')}</li>` : `<li><div><strong>导入</strong><small>和现在的数据合并。</small><label class="find small"><input placeholder="导出时的口令" aria-label="口令"><button class="link">选文件</button></label></div>${link('导入', 'settings:backup-done')}</li>`}</ol>`,
    keys: () =>
      `<div class="two"><section><h4>在 Maestro 里</h4><dl>${X.keysIn.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section><section><h4>在任何地方</h4><dl>${X.keysOut.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section></div><p class="words">耳机和键盘上的媒体键也能用。</p>`,
    about: (k) =>
      `<ol class="set-rows">${k === 'update' ? line('Maestro 1.0.0', '1.1.0 已经下载好了，重启就装上', solid('重启并安装')) : line('Maestro 1.0.0', '已经是最新版。有新版本会自己下载，装的时候再问你', link('检查更新', 'settings:about-update'))}${line('重看第一次打开时的页面', '', link('打开', 'welcome'))}${line('恢复界面的初始设置', '红心库、歌单和登录都不受影响', link('恢复', '', 'txt'))}</ol>`,
  };
  function settings({ sub }) {
    const [k, state] = (sub || 'accounts').split('-');
    return `<div class="set"><nav class="toc" aria-label="设置分类"><h2>设置</h2>${TOC.map(([id, t]) => `<button data-go="settings:${id}"${id === k ? ' aria-current="true"' : ''}>${t}</button>`).join('')}</nav><section class="pane ${k}"><h3>${TOC.find(([id]) => id === k)[1]}</h3>${PANES[k](state)}</section></div>`;
  }

  return { library, playlists, search, reco, queue, settings };
})();
