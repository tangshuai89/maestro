// 演示用的曲库。歌名、歌手、专辑全是编的，封面由 sleeve.js 按歌名生成。
// 本机有真实曲库数据时（.superdesign/tmp/round5/data.js）先加载那一份，这里就不生效。
window.DEMO ??= (() => {
  const PLATFORM = { q: 'qq', n: 'netease', s: 'spotify' };
  const ALL = 'qns';

  // 编号　歌名　歌手　专辑　时长　平台（第一个是正在放的那个平台）
  const POOL = [
    ['01', '晚风口信', '林野', '晚风口信', '04:43', 's'],
    ['02', '末班地铁', '城南旧友', '出站口', '03:51', ALL],
    ['03', '雨の降る前に', '青葉ユウ', '窓辺の記録', '04:26', 'qn'],
    ['04', 'Night Runner', 'Halcyon Drive', 'Neon Atlas', '03:38', ALL],
    ['05', '遠い灯台', '青葉ユウ', '灯台', '03:59', ALL],
    ['06', '纸飞机与河', '沈知夏', '小镇来信', '04:12', 'qn'],
    ['07', 'Paper Lanterns', 'Wren & Oak', 'Paper Lanterns', '03:07', 's'],
    ['08', '慢火车', '老周和琴', '绿皮', '05:02', ALL],
    ['09', 'Static Summer', 'The Low Ceilings', 'Garage Tapes', '03:29', 's'],
    ['10', '习惯绕路', '许渡', '绕路', '04:03', ALL],
    ['11', 'Overpass', 'Kilo Meridian', 'Overpass', '05:16', 'sq'],
    ['12', '春を待つ坂', '坂の上バンド', '坂道', '05:26', 'qn'],
    ['13', 'Broken Amplifier', 'The Low Ceilings', 'Garage Tapes', '04:08', ALL],
    [
      '14',
      'Come Back Before the Rain',
      'Marlow Reed',
      'Songs for an Empty Parking Lot (Deluxe Edition)',
      '03:26',
      'qsn',
    ],
    ['15', '把月亮还给海', '沈知夏', '小镇来信', '04:37', 'n'],
    ['16', '南方以南', '城南旧友', '出站口', '04:19', ALL],
    ['17', 'Prelude for a Quiet Room', 'Elin Voss', 'Rooms', '02:48', 'sn'],
    ['18', '下班以后', '许渡', '绕路', '03:44', 'qn'],
    ['19', '山那边的邮局', '老周和琴', '绿皮', '04:31', 'n'],
    ['20', '第七码头的风', '林野', '第七码头的风', '03:32', 'qn'],
    ['21', 'Honey, Slow Down', 'Marlow Reed', 'Side Street', '03:18', 's'],
    ['22', '别再打烊', '铁皮信号', '别再打烊', '04:55', 'qn'],
    ['23', 'Sonatina in Blue', 'Elin Voss', 'Rooms', '03:36', 's'],
    ['24', '落雪', '季白', '无言歌', '03:12', 'n'],
    ['25', '江边有灯', '顾南舟', '渡口', '04:21', 'qn'],
    ['26', '不寄的信', '顾南舟', '渡口', '04:47', ALL],
    ['27', '밤의 정류장', '하늘길', '정류장', '03:41', 'sq'],
    ['28', '湖面', '季白', '无言歌', '02:57', 'n'],
    ['29', '外婆的院子', '老周和琴', '绿皮', '04:06', ALL],
    ['30', '駅で会いましょう', '白波ミオ', '終着駅', '04:52', 's'],
    ['31', 'Rust and Gasoline', 'Iron Petal', 'Rust', '05:33', ALL],
    ['32', '屋顶种菜', '沈知夏', '小镇来信', '03:22', 'qn'],
    ['33', '一格一格的窗', '许渡', '绕路', '03:58', 'qs'],
    ['34', '雨音とギター', '青葉ユウ', '窓辺の記録', '04:14', ALL],
    ['35', 'Lullaby No. 4', 'Elin Voss', 'Rooms', '02:33', 's'],
    ['36', '夜のハイウェイ', '東京ナイトライン', '首都高', '04:01', 's'],
    ['37', '天桥上', '铁皮信号', '别再打烊', '04:44', 'qn'],
    ['38', 'Everything Under the Neon', 'Halcyon Drive', 'Neon Atlas', '03:01', 's'],
    ['39', '日曜日のソファ', '白波ミオ', '終着駅', '03:27', 'sn'],
    ['40', '半杯凉茶', '顾南舟', '旧街', '03:49', 'qn'],
    ['41', '静かな部屋', '白波ミオ', '終着駅', '04:38', 'qn'],
    ['42', 'After Hours', 'Kilo Meridian', 'After Hours', '03:17', 's'],
    ['43', '路过人间', '城南旧友', '出站口', '04:27', ALL],
    ['44', 'Pulse / Release', 'Kilo Meridian', 'Overpass', '06:04', 's'],
    ['45', '海边的旧收音机', '林野', 'Radio by the Sea', '04:16', 's'],
    ['46', 'Turn the City On', 'Halcyon Drive', 'Neon Atlas', '03:53', ALL],
    ['47', '等天亮的人', '沈知夏', '小镇来信', '04:09', ALL],
    ['48', 'Small Hours', 'Wren & Oak', 'Paper Lanterns', '03:34', 'sn'],
    ['49', '低い月', '東京ナイトライン', '首都高', '04:20', 'qn'],
    ['50', '九七年的夏天', '铁皮信号', '噪音日记', '05:11', 'qn'],
    ['51', '冬の手紙', '坂の上バンド', '坂道', '04:59', ALL],
    ['52', '绿灯行', '许渡', '绕路', '03:15', ALL],
    ['53', '一個人散步', '周末電台', '微光', '03:34', 's'],
    ['54', '旧街', '顾南舟', '旧街', '04:33', ALL],
    ['55', 'Loud Enough', 'Iron Petal', 'Rust', '03:47', 's'],
    ['56', 'Porch Light', 'Marlow Reed', 'Songs for an Empty Parking Lot', '02:12', 'qn'],
    ['57', '傘を忘れて', '青葉ユウ', '灯台', '03:55', 'qn'],
    ['58', '窗外', '季白', '无言歌', '03:03', ALL],
    ['59', '晒谷场', '老周和琴', '绿皮', '04:24', 'qn'],
    ['60', '凌晨四点的面包店', '周末電台', '微光', '03:39', 'sq'],
  ];
  const HERO = ['53', '14', '10', '45', '20', '42', '01', '56', '05', '38'];
  // 歌名特别长的三首：版本说明、合作歌手、中英混排
  const LONG = [
    [
      '城市边缘（现场版）[feat. 周末電台, 铁皮信号 & 城南旧友] (2026 Anniversary Remix)',
      '许渡 / 周末電台 / 铁皮信号 / 城南旧友',
      '绕路 Final',
      '04:21',
      'q',
    ],
    [
      'Late to the Party (Nobody Told Me It Was Over) [Extended Mix]',
      'Halcyon Drive / Kilo Meridian / Iron Petal',
      'Late to the Party',
      '03:01',
      's',
    ],
    [
      '終電を逃した夜に君と歩いた線路沿いの道 - From THE FIRST TAKE STYLE SESSION',
      '青葉ユウ / 東京ナイトライン',
      '窓辺の記録',
      '05:08',
      'sn',
    ],
  ];
  const SEARCH = [
    ['渡口', '渡口', '04:04', ALL],
    ['那年的船票', '渡口', '04:11', ALL],
    '26',
    ['写到第三页', '手稿', '03:46', 'qn'],
    ['未完成的合唱', '手稿', '04:58', 'qs'],
    '54',
    ['雾里', '雾里', '03:52', 'ns'],
    ['听潮', '听潮', '04:40', ALL],
    ['十一月', '十一月', '03:21', 'n'],
    '25',
  ];
  const ALBUMS = [
    '南行记',
    '白昼',
    '沿海公路',
    '第三个冬天',
    '小满',
    '候鸟',
    'Postcards',
    '回声',
    '折返点',
    '灰蓝',
    '长信',
    '晴转多云',
    '零点以前',
    '植物园',
  ];
  const TRACKS = [
    ['启程', '03:43'],
    ['沿着铁轨', '03:44'],
    ['小镇', '04:10'],
    ['七月末', '03:13'],
    ['南行记', '04:57'],
    ['渡轮', '03:34'],
    ['没有地址', '04:22'],
    ['灯下', '02:55'],
    ['稻田', '03:22'],
    ['下一站', '03:01'],
    ['返程票', '03:49'],
    ['晚安，南方', '03:58'],
  ];

  const track = (title, artist, album, time, on) => {
    const sources = [...on].map((k) => PLATFORM[k]);
    const cover = Sleeve.make(title, artist);
    return {
      title,
      artist,
      album,
      time,
      sources,
      liked: sources,
      from: sources[0],
      thumb: cover,
      cover,
    };
  };
  const pool = Object.fromEntries(POOL.map(([id, ...t]) => [id, track(...t)]));
  const long = LONG.map((t) => track(...t));
  const singer = '顾南舟',
    band = '陆行舟';
  const search = SEARCH.map((t) =>
    typeof t === 'string' ? pool[t] : track(t[0], singer, t[1], t[2], t[3]),
  );
  return {
    total: 1640,
    counts: { qq: 702, netease: 986, spotify: 1120 },
    pool,
    hero: HERO.map((id) => pool[id]),
    long,
    search,
    searchAll: 33,
    album: {
      ...track(ALBUMS[0], band, ALBUMS[0], '03:43', ALL),
      tracks: TRACKS.map(([title, time]) => ({ title, time })),
    },
    albums: ALBUMS.map((title) => ({ title, artist: band, cover: Sleeve.make(title, band) })),
    titles: [...Object.values(pool), ...long, ...search].map((t) => t.title),
  };
})();
