/**
 * ORGINTEL - Analytics engine
 *
 * Everything here is calculated from the figures the organisation has reported, with methods
 * that can be explained in one sentence and checked by hand:
 *
 *  1. Unusual movements   - a measure that moved at least two standard deviations in the harmful
 *                           direction compared with its own earlier quarters, or fell into the
 *                           at-risk band.
 *  2. Why the score moved - an exact split of the change in the overall score into the measures
 *                           that caused it.
 *  3. Trend outlook       - a straight-line trend per measure (least squares) with an 80% range,
 *                           once a measure has at least three quarters of history.
 *  4. What-if             - the overall score recalculated with values the user types in.
 *
 * Nothing here is a trained machine-learning model, and no figure is invented: where there is not
 * enough history the result says so instead of guessing.
 */

import { QUARTERS, getActiveTenant, tenantHasData } from './data.js';
import { calculateKPIScore } from './analytics.js';
import { scoreQuarter, statusOf, GOVERNANCE_DIMENSIONS } from './shared.mjs';

export const MIN_HISTORY_FOR_STATS = 3;     // earlier quarters needed before a statistical flag
export const MIN_POINTS_FOR_TREND = 3;      // quarters needed before a trend is drawn

const round1 = n => Math.round(n * 10) / 10;
const activeKpis = tenant => ((tenant && tenant.kpiFramework) || []).filter(k => k.enabled !== false);
const dataFor = (tenant, quarterId) => ((tenant && tenant.quarterlyData) || {})[quarterId] || {};
const has = v => v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v));

/** Reported quarter ids, oldest first, up to and including `uptoId` when given */
function reportedUpTo(uptoId) {
  const ids = QUARTERS.map(q => q.id).filter(id => tenantHasData(id));
  return uptoId ? ids.filter(id => id <= uptoId) : ids;
}
const quarterOrdinal = id => Number(id.slice(0, 4)) * 4 + Number(id.slice(6)) - 1;
const nextQuarter = id => { const n = quarterOrdinal(id) + 1; return `${Math.floor(n / 4)}-Q${(n % 4) + 1}`; };
const isWorse = (kpi, from, to) => kpi.direction === 'lower_is_better' ? to > from : to < from;

/* ------------------------------------------------------------------ */
/* 1. Unusual movements                                                */
/* ------------------------------------------------------------------ */
export function detectAnomalies(quarterId) {
  const tenant = getActiveTenant();
  const current = dataFor(tenant, quarterId);
  const earlier = reportedUpTo(quarterId).filter(id => id < quarterId).slice(-6);
  const out = [];

  activeKpis(tenant).forEach(kpi => {
    if (!has(current[kpi.id])) return;
    const value = Number(current[kpi.id]);
    const hist = earlier.map(id => dataFor(tenant, id)[kpi.id]).filter(has).map(Number);
    const score = calculateKPIScore(kpi, value);
    const atRisk = score < 65;

    let mean = null, sd = null, z = null, statistical = false;
    if (hist.length) {
      mean = hist.reduce((s, v) => s + v, 0) / hist.length;
      const variance = hist.length > 1 ? hist.reduce((s, v) => s + (v - mean) ** 2, 0) / (hist.length - 1) : 0;
      // A spread estimated from very few quarters is unreliable and can be near zero, which would turn
      // every ordinary change into an outlier. It is floored at 5% of the measure's usual level and 2.5% of
      // its allowed range, so a count that moves from 0 to 1 is not reported as twenty deviations.
      const span = (kpi.max ?? 100) - (kpi.min ?? 0);
      sd = Math.max(Math.sqrt(variance), 0.05 * Math.abs(mean), 0.025 * Math.abs(span), 0.1);
      z = Math.abs(value - mean) / sd;
      statistical = hist.length >= MIN_HISTORY_FOR_STATS && isWorse(kpi, mean, value) && z >= 2;
    }
    if (!statistical && !atRisk) return;

    const severity = statistical ? (z >= 3.5 ? 'Critical' : z >= 2.5 ? 'High' : 'Moderate') : 'High';
    const reason = statistical
      ? `${round1(z)} standard deviations worse than its average of ${round1(mean)} over the previous ${hist.length} quarters`
      : `in the at-risk band (score ${round1(score)} of 100)`;
    out.push({
      kpiId: kpi.id, kpiName: kpi.name, dimension: kpi.dimension, unit: kpi.unit,
      currentValue: value, baselineMean: mean === null ? null : round1(mean), historyQuarters: hist.length,
      zScore: z === null ? null : round1(z), score: round1(score), severity,
      kind: statistical ? 'unusual' : 'at_risk', isNegative: true,
      detail: `${reason.charAt(0).toUpperCase()}${reason.slice(1)}.`,
      explanation: `${kpi.name} is ${reason}.`
    });
  });

  const rank = { Critical: 3, High: 2, Moderate: 1 };
  return out.sort((a, b) => rank[b.severity] - rank[a.severity] || (b.zScore || 0) - (a.zScore || 0));
}

/* ------------------------------------------------------------------ */
/* 2. Why the overall score moved                                     */
/* ------------------------------------------------------------------ */
/**
 * Splits the change in the overall score between two quarters into the measures that caused it.
 * Overall = sum over areas of (area weight / covered weight) x (measure weight / area weight total) x measure score,
 * so for measures reported in both quarters each one's share of the change is exact. Anything left over
 * comes from measures reported in only one of the two quarters.
 */
export function explainScoreChange(quarterId, previousId = null) {
  const tenant = getActiveTenant();
  const ids = reportedUpTo(quarterId);
  const prevId = previousId || ids.filter(id => id < quarterId).pop();
  if (!prevId || !tenantHasData(quarterId)) return { available: false, reason: 'Needs two reported quarters.' };

  const fw = activeKpis(tenant);
  const cur = scoreQuarter(fw, dataFor(tenant, quarterId), tenant.sector);
  const prev = scoreQuarter(fw, dataFor(tenant, prevId), tenant.sector);
  const share = res => {
    const covered = GOVERNANCE_DIMENSIONS.filter(d => res.dimensions[d.id] && res.dimensions[d.id].hasData);
    const totalW = covered.reduce((s, d) => s + d.weight, 0);
    const out = {};
    covered.forEach(d => {
      const dim = res.dimensions[d.id];
      dim.kpis.forEach(k => { out[k.id] = (d.weight / totalW) * (k.effectiveWeight / dim.totalWeight); });
    });
    return out;
  };
  const sc = share(cur), sp = share(prev);
  const rows = [];
  fw.forEach(kpi => {
    const a = prev.kpis[kpi.id], b = cur.kpis[kpi.id];
    if (!a || !b) return;
    const w = (sc[kpi.id] + sp[kpi.id]) / 2;               // average share keeps the split exact when coverage is equal
    const effect = w * (b.score - a.score);
    rows.push({ kpiId: kpi.id, name: kpi.name, dimension: kpi.dimension, unit: kpi.unit, before: a.rawVal, after: b.rawVal, scoreBefore: round1(a.score), scoreAfter: round1(b.score), effect });
  });
  const total = (cur.ogpiScore || 0) - (prev.ogpiScore || 0);
  const coverageChanged = Object.keys(cur.kpis).sort().join() !== Object.keys(prev.kpis).sort().join();
  const explained = rows.reduce((s, r) => s + r.effect, 0);
  rows.forEach(r => { r.effect = Math.round(r.effect * 100) / 100; });
  rows.sort((x, y) => Math.abs(y.effect) - Math.abs(x.effect));
  return {
    available: true, previousId: prevId, quarterId,
    before: prev.ogpiScore, after: cur.ogpiScore, change: round1(total),
    rows, other: Math.round((total - explained) * 100) / 100, coverageChanged
  };
}

/* ------------------------------------------------------------------ */
/* 3. Trend outlook                                                    */
/* ------------------------------------------------------------------ */
// Two-sided 80% t values by degrees of freedom
const T80 = [null, 3.078, 1.886, 1.638, 1.533, 1.476, 1.440, 1.415, 1.397, 1.383, 1.372];
const t80 = df => df >= 30 ? 1.282 : df > 10 ? 1.33 : T80[df];

function fitLine(points) {
  const n = points.length;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const slope = sxx ? points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx : 0;
  const intercept = my - slope * mx;
  const ssr = points.reduce((s, p) => s + (p.y - (intercept + slope * p.x)) ** 2, 0);
  const se = n > 2 ? Math.sqrt(ssr / (n - 2)) : 0;
  return { slope, intercept, se, n, mx, sxx };
}

/**
 * Projects each measure one quarter ahead from its own history (straight-line trend, last 8 quarters)
 * and recalculates the overall score from those projections.
 */
export function forecastNextQuarter(quarterId) {
  const tenant = getActiveTenant();
  const ids = reportedUpTo(quarterId).slice(-8);
  const target = nextQuarter(quarterId);
  const x0 = quarterOrdinal(target);
  const measures = [];
  const projected = { ...dataFor(tenant, quarterId) };

  activeKpis(tenant).forEach(kpi => {
    const pts = ids.map(id => ({ x: quarterOrdinal(id), y: dataFor(tenant, id)[kpi.id] })).filter(p => has(p.y)).map(p => ({ x: p.x, y: Number(p.y) }));
    if (pts.length < MIN_POINTS_FOR_TREND) return;
    const f = fitLine(pts);
    const clamp = v => Math.min(kpi.max ?? Infinity, Math.max(kpi.min ?? -Infinity, v));
    const mid = f.intercept + f.slope * x0;
    const half = t80(f.n - 2) * f.se * Math.sqrt(1 + 1 / f.n + (x0 - f.mx) ** 2 / (f.sxx || 1));
    const last = pts[pts.length - 1].y;
    const value = clamp(mid);
    const scoreNow = calculateKPIScore(kpi, last), scoreNext = calculateKPIScore(kpi, value);
    projected[kpi.id] = round1(value);
    measures.push({
      kpiId: kpi.id, name: kpi.name, dimension: kpi.dimension, unit: kpi.unit, direction: kpi.direction,
      // With three points the 80% range is too wide to be useful (one degree of freedom), so it is only given from four
      points: pts.length, last, forecast: round1(value),
      low: pts.length >= 4 ? round1(clamp(mid - half)) : null, high: pts.length >= 4 ? round1(clamp(mid + half)) : null,
      slopePerQuarter: Math.round(f.slope * 100) / 100,
      worsening: isWorse(kpi, last, value) && Math.abs(value - last) > 1e-9,
      statusNow: statusOf(scoreNow), statusNext: statusOf(scoreNext)
    });
  });

  const order = { green: 0, amber: 1, red: 2 };
  const watch = measures.filter(m => m.worsening && order[m.statusNext] > order[m.statusNow])
    .sort((a, b) => order[b.statusNext] - order[a.statusNext]);
  const projectedScore = measures.length ? scoreQuarter(activeKpis(tenant), projected, tenant.sector).ogpiScore : null;
  const longest = Math.max(0, ...activeKpis(tenant).map(k => ids.filter(id => has(dataFor(tenant, id)[k.id])).length));
  return {
    available: measures.length > 0,
    quarterId, targetQuarterId: target,
    quartersUsed: ids.length,
    needMore: Math.max(0, MIN_POINTS_FOR_TREND - longest),
    currentScore: scoreQuarter(activeKpis(tenant), dataFor(tenant, quarterId), tenant.sector).ogpiScore,
    projectedScore, measures, watch
  };
}

/* ------------------------------------------------------------------ */
/* 4. What-if                                                          */
/* ------------------------------------------------------------------ */
/** Overall and area scores for this quarter with some measures replaced by the given values */
export function simulateScenario(quarterId, overrides = {}) {
  const tenant = getActiveTenant();
  const base = dataFor(tenant, quarterId);
  const fw = activeKpis(tenant);
  const before = scoreQuarter(fw, base, tenant.sector);
  const after = scoreQuarter(fw, { ...base, ...overrides }, tenant.sector);
  return { before, after, change: round1((after.ogpiScore || 0) - (before.ogpiScore || 0)) };
}
