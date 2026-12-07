// ─────────────────────────────────────────────────────────────
// AETHER — 设计稿质量指标（**纯函数核心**）
//
// 干什么：把快照里的 `quality` 段（采集段算好的聚合值）变成**带分母的比率**，
//        并和棘轮预算比，判定「设计稿的组件化程度是不是退化了」。
//
// 为什么是纯函数：不碰 fs、不 spawn ⇒ 可以离线构造坏数据单测，
//   也可以被 CLI / 门禁 / 报告三处复用（口径只有一份）。
//
// 口径定义在 `specs/figma-quality-metrics/spec.md` §3 —— **分母照抄**，
// 改口径 = 改 schema 版本 = 基线必须重记。
//
// ⚠️ **分母为 0 时比率是 `null`，不是 0**：
//    「没有容器」时 auto-layout 比例是"不适用"，不是"0%"。
//    写成 0 会被棘轮当成"退化到 0"⇒ 误报；也可能在预算里被当成真实基线。
//    ⇒ 棘轮比较时 `null` **不参与**判定（既不红也不 slack）。
//
// 关联：specs/figma-quality-metrics/spec.md
//       · scripts/figma-snapshot-seg.js（采集段，quality 段的唯一生产者）
//       · scripts/figma-quality-check.mjs（CLI 包装）
// ─────────────────────────────────────────────────────────────

/** 本脚本认识的 quality 段口径版本。口径变了 ⇒ +1 ⇒ 基线必须重记。 */
export const QUALITY_SCHEMA = 1;

/** 分母为 0 ⇒ 不适用（null），不是 0。 */
export function ratio(num, den) {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return null;
  return num / den;
}

/**
 * 读快照里的 quality 段，并校验它是不是「当前口径」。
 *
 * ⚠️ **缺 quality 段 ⇒ 报「需要重新采集」，不得当成 0**：
 *    旧快照（2026-10-30 那份）没有 quality 段。若当成 0，
 *    棘轮会把"根本没采"误判成"设计稿退化到 0"（误报），
 *    或者更糟 —— 把 0 当成基线写进预算 ⇒ 之后永远绿（假绿）。
 *
 * @returns {{ok:true, quality:object} | {ok:false, code:string, error:string}}
 */
export function readQuality(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') {
    return {
      ok: false,
      code: 'no-snapshot',
      error: '快照不是对象 —— 没法读 quality 段',
    };
  }
  const q = snapshot.quality;
  if (!q || typeof q !== 'object') {
    return {
      ok: false,
      code: 'missing-quality',
      error:
        '快照里没有 quality 段（capturedAt=' +
        (snapshot.capturedAt ?? '(未记录)') +
        '）—— **需要重新采集**，不是 0。' +
        '旧快照（2026-10-30 那份）没有这个字段；在 Figma 桌面跑一次采集插件即可。',
    };
  }
  if (q.schema !== QUALITY_SCHEMA) {
    return {
      ok: false,
      code: 'schema-mismatch',
      error:
        'quality.schema=' +
        q.schema +
        '，本脚本只认 ' +
        QUALITY_SCHEMA +
        ' —— **口径不同，数字不可比**，需要重新采集并重记基线。',
    };
  }
  return { ok: true, quality: q };
}

/**
 * 一份统计（屏或组件集）→ 一组比率。
 *
 * @param {object} s 采集段产出的 stats
 */
export function metricsOf(s = {}) {
  return {
    nodes: s.nodes ?? 0,
    componentizableNodes: s.componentizableNodes ?? 0,
    containers: s.containers ?? 0,
    autoLayoutContainers: s.autoLayoutContainers ?? 0,
    instances: s.instances ?? 0,
    unresolvedMainComponents: s.unresolvedMainComponents ?? 0,
    unresolvedLookupFailed: s.unresolvedLookupFailed ?? 0,

    // 越高越好
    instanceRatio: ratio(s.instances ?? 0, s.componentizableNodes ?? 0),
    autoLayoutRatio: ratio(s.autoLayoutContainers ?? 0, s.containers ?? 0),
    fillBindingRatio: ratio(s.fillBound ?? 0, s.fillEligible ?? 0),
    strokeBindingRatio: ratio(s.strokeBound ?? 0, s.strokeEligible ?? 0),
    spacingBindingRatio: ratio(s.spacingBound ?? 0, s.spacingEligible ?? 0),
    radiusBindingRatio: ratio(s.radiusBound ?? 0, s.radiusEligible ?? 0),

    // 越低越好
    unresolvedRatio: ratio(s.unresolvedMainComponents ?? 0, s.instances ?? 0),
  };
}

/** 组件属性按类型的计数（TEXT / BOOLEAN / INSTANCE_SWAP / VARIANT / SLOT）。 */
export function propertyCounts(components = {}) {
  const byType = { TEXT: 0, BOOLEAN: 0, INSTANCE_SWAP: 0, VARIANT: 0, SLOT: 0 };
  let total = 0;
  for (const c of Object.values(components)) {
    const props = c?.properties ?? {};
    for (const p of Object.values(props)) {
      const t = p?.type ?? 'UNKNOWN';
      byType[t] = (byType[t] ?? 0) + 1;
      total += 1;
    }
  }
  return { total, byType };
}

/**
 * 整份快照的 quality 段 → 全部指标。
 *
 * @returns {{screens:object, components:object, totals:object, properties:object, flat:object}}
 */
export function computeMetrics(quality) {
  const screens = {};
  for (const [name, s] of Object.entries(quality?.screens ?? {})) {
    screens[name] = metricsOf(s);
  }
  const components = {};
  for (const [name, c] of Object.entries(quality?.components ?? {})) {
    components[name] = metricsOf(c);
  }
  const totals = {
    screens: metricsOf(quality?.totals?.screens),
    components: metricsOf(quality?.totals?.components),
  };
  const properties = propertyCounts(quality?.components);

  // 棘轮用的扁平表：**只取 totals**（逐屏波动不该让全局棘轮红）
  const flat = {};
  for (const [k, v] of Object.entries(totals.screens)) {
    if (typeof v === 'number' || v === null) flat[`screens.${k}`] = v;
  }
  for (const [k, v] of Object.entries(totals.components)) {
    if (typeof v === 'number' || v === null) flat[`components.${k}`] = v;
  }
  // 组件属性总数（只许增）
  flat['components.properties.total'] = properties.total;

  return { screens, components, totals, properties, flat };
}

/**
 * 棘轮管哪些指标。
 *
 * - `higherIsBetter`：组件化程度，越高越好（只许升不许降）
 * - `lowerIsBetter`：结构问题，越低越好（只许降不许升）
 *
 * ⚠️ **刻意不收的**：`nodes` / `instances` / `containers` 等**绝对数量** ——
 *    数量变化不代表质量变化（屏幕简化会减少节点数，但那是好事）。
 *    比率才是可比的。
 */
export const HIGHER_IS_BETTER_KEYS = [
  'screens.instanceRatio',
  'screens.autoLayoutRatio',
  'screens.fillBindingRatio',
  'screens.strokeBindingRatio',
  'screens.spacingBindingRatio',
  'screens.radiusBindingRatio',
  'components.instanceRatio',
  'components.autoLayoutRatio',
  'components.fillBindingRatio',
  'components.strokeBindingRatio',
  'components.spacingBindingRatio',
  'components.radiusBindingRatio',
  'components.properties.total',
];

export const LOWER_IS_BETTER_KEYS = ['screens.unresolvedRatio', 'components.unresolvedRatio'];

/**
 * 由当前指标生成一份预算（`--write-budget` 用）。
 *
 * ⚠️ 分母为 0 的比率是 `null` ⇒ **不进预算**（预算里写 0 等于把"不适用"
 *    变成"必须等于 0"，将来分母一出现就会被误判成退化）。
 */
export function buildBudget(metrics) {
  const higherIsBetter = {};
  const lowerIsBetter = {};
  for (const key of HIGHER_IS_BETTER_KEYS) {
    const v = metrics.flat?.[key];
    if (typeof v === 'number' && Number.isFinite(v)) higherIsBetter[key] = v;
  }
  for (const key of LOWER_IS_BETTER_KEYS) {
    const v = metrics.flat?.[key];
    if (typeof v === 'number' && Number.isFinite(v)) lowerIsBetter[key] = v;
  }
  return {
    schema: QUALITY_SCHEMA,
    _comment:
      '设计稿质量指标棘轮：**只许升不许降**（higherIsBetter）/ **只许降不许升**（lowerIsBetter）。\n' +
      '数字由 `node scripts/figma-quality-check.mjs --write-budget` 生成（可复现，不要手改）。\n' +
      '要下调必须写 reason —— 没有 reason 视为未登记。',
    reason: '',
    higherIsBetter,
    lowerIsBetter,
  };
}

/**
 * 和棘轮预算比。
 *
 * 预算形状：
 *   { schema: 1,
 *     higherIsBetter: { "screens.instanceRatio": 0.12, ... },   // 只许升
 *     lowerIsBetter:  { "screens.unresolvedRatio": 0.05, ... } } // 只许降
 *
 * - `null`（分母为 0 ⇒ 不适用）**不参与**判定。
 * - 预算里没有的指标**不参与**判定（不是"必须达标"）。
 *
 * @returns {{over:object[], slack:object[], missing:string[]}}
 */
export function compareToBudget(metrics, budget) {
  const over = [];
  const slack = [];
  const missing = [];
  const flat = metrics.flat ?? {};

  const check = (key, allowed, kind) => {
    const actual = flat[key];
    if (actual === undefined || actual === null) {
      missing.push(key);
      return;
    }
    if (kind === 'higherIsBetter') {
      if (actual < allowed) over.push({ key, allowed, actual, kind });
      else if (actual > allowed) slack.push({ key, allowed, actual, kind });
    } else {
      if (actual > allowed) over.push({ key, allowed, actual, kind });
      else if (actual < allowed) slack.push({ key, allowed, actual, kind });
    }
  };

  for (const [key, allowed] of Object.entries(budget?.higherIsBetter ?? {})) {
    check(key, allowed, 'higherIsBetter');
  }
  for (const [key, allowed] of Object.entries(budget?.lowerIsBetter ?? {})) {
    check(key, allowed, 'lowerIsBetter');
  }
  return { over, slack, missing };
}

/**
 * 人可读的报告（CLI 与门禁共用）。
 *
 * @param {object} metrics computeMetrics 的结果
 */
export function renderReport(metrics) {
  const lines = [];
  const pct = (v) => (v === null || v === undefined ? 'n/a' : (v * 100).toFixed(1) + '%');

  lines.push('设计稿质量指标（quality 段）');
  lines.push('');
  lines.push('  范围                 屏                组件集');
  const rows = [
    ['实例化覆盖率', 'instanceRatio'],
    ['auto-layout 比例', 'autoLayoutRatio'],
    ['变量绑定 · fill', 'fillBindingRatio'],
    ['变量绑定 · stroke', 'strokeBindingRatio'],
    ['变量绑定 · 间距', 'spacingBindingRatio'],
    ['变量绑定 · 圆角', 'radiusBindingRatio'],
    ['主组件不可解析', 'unresolvedRatio'],
  ];
  for (const [label, key] of rows) {
    lines.push(
      `  ${label.padEnd(18)} ${pct(metrics.totals.screens[key]).padStart(12)}   ` +
        `${pct(metrics.totals.components[key]).padStart(12)}`,
    );
  }
  lines.push('');
  lines.push(
    `  节点：屏 ${metrics.totals.screens.nodes} · 组件集 ${metrics.totals.components.nodes} · ` +
      `实例：屏 ${metrics.totals.screens.instances} · 组件集 ${metrics.totals.components.instances}`,
  );
  lines.push(
    `  组件属性：${metrics.properties.total} 个（` +
      Object.entries(metrics.properties.byType)
        .map(([t, n]) => `${t}=${n}`)
        .join(' ') +
      '）',
  );
  return lines.join('\n');
}
