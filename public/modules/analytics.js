/**
 * ORGINTEL - Analytics & OGPI Scoring Engine
 * Deterministic mathematical calculation of KPI scores, dimension averages,
 * Overall Governance Performance Index (OGPI), QoQ / YoY deltas, and status alerts.
 */

import { GOVERNANCE_DIMENSIONS, QUARTERS, getActiveTenant, tenantHasData, getReportedQuarterIds } from './data.js';
import { calculateKPIScore, scoreQuarter } from './shared.mjs';

export { calculateKPIScore };

/**
 * Computes full analysis for a specific quarter based on tenant's active framework.
 * The arithmetic lives in shared.mjs, so the server produces identical scores.
 */
export function analyzeQuarter(quarterId, customKpiData = null) {
  const tenant = getActiveTenant();
  // Only the organisation's own figures are ever scored. No upload means no score.
  const rawData = customKpiData || (tenant && tenant.quarterlyData && tenant.quarterlyData[quarterId]) || {};
  const framework = (tenant && tenant.kpiFramework) ? tenant.kpiFramework : [];
  const result = scoreQuarter(framework, rawData, tenant ? tenant.sector : null);
  return {
    quarterId,
    tenantId: tenant ? tenant.id : "default",
    tenantName: tenant ? tenant.name : "Organization",
    ...result
  };
}

/**
 * Calculates QoQ and YoY comparisons across quarters
 */
export function getComparativeAnalysis(currentQuarterId) {
  const currentAnalysis = analyzeQuarter(currentQuarterId);
  const quarterIndex = QUARTERS.findIndex(q => q.id === currentQuarterId);

  // Previous quarter (QoQ): the most recent earlier quarter this organisation actually reported
  let prevQuarterId = null;
  for (let i = quarterIndex - 1; i >= 0; i--) {
    if (tenantHasData(QUARTERS[i].id)) { prevQuarterId = QUARTERS[i].id; break; }
  }
  const prevCandidate = prevQuarterId ? analyzeQuarter(prevQuarterId) : null;
  const prevAnalysis = prevCandidate && prevCandidate.hasData && currentAnalysis.hasData ? prevCandidate : null;

  // Same quarter last year (YoY), only if it was reported
  let yoyQuarterId = null;
  if (quarterIndex >= 4 && tenantHasData(QUARTERS[quarterIndex - 4].id)) {
    yoyQuarterId = QUARTERS[quarterIndex - 4].id;
  }
  const yoyCandidate = yoyQuarterId ? analyzeQuarter(yoyQuarterId) : null;
  const yoyAnalysis = yoyCandidate && yoyCandidate.hasData && currentAnalysis.hasData ? yoyCandidate : null;

  // Calculate OGPI Deltas
  let qoqDelta = null;
  let qoqPct = null;
  if (prevAnalysis) {
    qoqDelta = Math.round((currentAnalysis.ogpiScore - prevAnalysis.ogpiScore) * 10) / 10;
    qoqPct = Math.round(((currentAnalysis.ogpiScore - prevAnalysis.ogpiScore) / prevAnalysis.ogpiScore) * 1000) / 10;
  }

  let yoyDelta = null;
  let yoyPct = null;
  if (yoyAnalysis) {
    yoyDelta = Math.round((currentAnalysis.ogpiScore - yoyAnalysis.ogpiScore) * 10) / 10;
    yoyPct = Math.round(((currentAnalysis.ogpiScore - yoyAnalysis.ogpiScore) / yoyAnalysis.ogpiScore) * 1000) / 10;
  }

  // Dimension Deltas
  const dimensionDeltas = {};
  GOVERNANCE_DIMENSIONS.forEach(dim => {
    const curDim = currentAnalysis.dimensions[dim.id]?.score ?? null;
    const prevRaw = prevAnalysis ? (prevAnalysis.dimensions[dim.id]?.score ?? null) : null;
    const comparable = curDim !== null && prevRaw !== null;
    const delta = comparable ? Math.round((curDim - prevRaw) * 10) / 10 : 0;
    dimensionDeltas[dim.id] = {
      current: curDim,
      previous: comparable ? prevRaw : curDim,
      delta: delta,
      hasPrevious: comparable,
      direction: delta >= 0 ? 'up' : 'down'
    };
  });

  return {
    currentQuarterId,
    previousQuarterId: prevAnalysis ? prevQuarterId : null,
    hasData: currentAnalysis.hasData,
    current: currentAnalysis,
    previous: prevAnalysis,
    yoy: yoyAnalysis,
    ogpi: {
      score: currentAnalysis.ogpiScore,
      prevScore: prevAnalysis ? prevAnalysis.ogpiScore : null,
      qoqDelta,
      qoqPct,
      yoyDelta,
      yoyPct
    },
    dimensionDeltas
  };
}

/**
 * Returns multi-quarter trend series for charts
 */
export function getOgpiTrendSeries() {
  // Only quarters the organisation has reported; a gap in uploads is a gap in the series
  const reported = new Set(getReportedQuarterIds());
  return QUARTERS.filter(q => reported.has(q.id)).map(q => {
    const analysis = analyzeQuarter(q.id);
    const dim = id => analysis.dimensions[id]?.score ?? null;
    return {
      quarterId: q.id,
      label: q.label,
      ogpiScore: analysis.ogpiScore,
      hr: dim('hr'),
      finance: dim('finance'),
      operations: dim('operations'),
      customer: dim('customer'),
      compliance: dim('compliance'),
      strategy: dim('strategy')
    };
  }).filter(p => p.ogpiScore !== null);
}
