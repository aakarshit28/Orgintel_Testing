/**
 * ORGINTEL - Shared definitions and scoring
 * Imported by the browser app and by the server, so both score a quarter identically.
 * Pure functions only: nothing here touches storage, the DOM or the network.
 */

export const SECTORS = [
  { id: "tech", name: "Technology & SaaS", icon: "laptop-code", description: "High-growth software, cloud platforms, and tech services" },
  { id: "fintech", name: "Financial Services & Banking", icon: "landmark", description: "Banks, fintech platforms, asset managers, and insurance" },
  { id: "healthcare", name: "Healthcare & Life Sciences", icon: "hospital-user", description: "Hospital networks, health-tech, and clinical services" },
  { id: "manufacturing", name: "Manufacturing & Logistics", icon: "industry", description: "Industrial manufacturing, supply chain, and hardware" },
  { id: "education", name: "Higher Education & Public Sector", icon: "graduation-cap", description: "Universities, research institutions, and government bodies" }
];

export const GOVERNANCE_DIMENSIONS = [
  { id: "hr", name: "People & HR Governance", icon: "users", weight: 0.20, color: "#48CAE4" },
  { id: "finance", name: "Finance & Budget Governance", icon: "indian-rupee-sign", weight: 0.20, color: "#06D6A0" },
  { id: "operations", name: "Project & Execution Governance", icon: "briefcase", weight: 0.20, color: "#FFD166" },
  { id: "customer", name: "Customer & Stakeholder Governance", icon: "smile", weight: 0.15, color: "#F78C6B" },
  { id: "compliance", name: "Risk & Compliance Governance", icon: "shield-alt", weight: 0.15, color: "#EF476F" },
  { id: "strategy", name: "Executive & Strategic Governance", icon: "bullseye", weight: 0.10, color: "#118AB2" }
];

export const BASE_KPI_CATALOG = [
  // People & HR
  { id: "hr_attrition", name: "Annualized Employee Attrition Rate", dimension: "hr", unit: "%", target: 8.0, direction: "lower_is_better", weight: 0.30, min: 0, max: 40, sectorWeightMods: { tech: 1.2, healthcare: 1.3 } },
  { id: "hr_retention", name: "Key Talent Retention Rate", dimension: "hr", unit: "%", target: 92.0, direction: "higher_is_better", weight: 0.25, min: 50, max: 100 },
  { id: "hr_training", name: "Avg Upskilling Hours / Employee", dimension: "hr", unit: "hrs", target: 24.0, direction: "higher_is_better", weight: 0.15, min: 0, max: 60 },
  { id: "hr_satisfaction", name: "Employee Engagement Index", dimension: "hr", unit: "/100", target: 82.0, direction: "higher_is_better", weight: 0.15, min: 0, max: 100 },
  { id: "hr_diversity", name: "Leadership Diversity Ratio", dimension: "hr", unit: "%", target: 45.0, direction: "higher_is_better", weight: 0.15, min: 0, max: 100 },

  // Finance
  { id: "fin_budget_var", name: "Operational Budget Variance", dimension: "finance", unit: "%", target: 2.5, direction: "lower_is_better", weight: 0.30, min: 0, max: 25 },
  { id: "fin_capex_eff", name: "Capital Allocation Efficiency Score", dimension: "finance", unit: "/100", target: 88.0, direction: "higher_is_better", weight: 0.25, min: 0, max: 100 },
  { id: "fin_roi", name: "Quarterly Governance ROI Index", dimension: "finance", unit: "x", target: 2.8, direction: "higher_is_better", weight: 0.25, min: 0, max: 6 },
  { id: "fin_cost_per_hire", name: "Average Cost Per Hire Variance", dimension: "finance", unit: "%", target: 3.0, direction: "lower_is_better", weight: 0.20, min: 0, max: 30 },

  // Operations
  { id: "op_milestone_on_time", name: "On-Time Project Milestone Delivery", dimension: "operations", unit: "%", target: 88.0, direction: "higher_is_better", weight: 0.30, min: 0, max: 100 },
  { id: "op_project_delay_risk", name: "High-Risk Delayed Projects Count", dimension: "operations", unit: "projects", target: 2, direction: "lower_is_better", weight: 0.25, min: 0, max: 20 },
  { id: "op_sla_compliance", name: "Operations SLA Compliance Rate", dimension: "operations", unit: "%", target: 95.0, direction: "higher_is_better", weight: 0.25, min: 0, max: 100 },
  { id: "op_throughput", name: "Quarterly Delivery Velocity Index", dimension: "operations", unit: "/100", target: 85.0, direction: "higher_is_better", weight: 0.20, min: 0, max: 100 },

  // Customer / Stakeholder
  { id: "cust_csat", name: "Customer Satisfaction Score (CSAT)", dimension: "customer", unit: "%", target: 88.0, direction: "higher_is_better", weight: 0.35, min: 0, max: 100 },
  { id: "cust_nps", name: "Institutional Net Promoter Score (NPS)", dimension: "customer", unit: "pts", target: 55, direction: "higher_is_better", weight: 0.30, min: -100, max: 100 },
  { id: "cust_escalations", name: "Major Client Escalations", dimension: "customer", unit: "incidents", target: 3, direction: "lower_is_better", weight: 0.20, min: 0, max: 35 },
  { id: "cust_resolution_time", name: "Avg Escalation Resolution Time", dimension: "customer", unit: "hrs", target: 12.0, direction: "lower_is_better", weight: 0.15, min: 0, max: 72 },

  // Risk & Compliance
  { id: "risk_audit_score", name: "Internal Compliance Audit Index", dimension: "compliance", unit: "/100", target: 90.0, direction: "higher_is_better", weight: 0.35, min: 0, max: 100 },
  { id: "risk_sec_vuln", name: "Unresolved High Risk Vulnerabilities", dimension: "compliance", unit: "flaws", target: 0, direction: "lower_is_better", weight: 0.30, min: 0, max: 30 },
  { id: "risk_reg_incidents", name: "Regulatory Compliance Breaches", dimension: "compliance", unit: "breaches", target: 0, direction: "lower_is_better", weight: 0.20, min: 0, max: 15 },
  { id: "risk_policy_ack", name: "Employee Policy Attestation Rate", dimension: "compliance", unit: "%", target: 98.0, direction: "higher_is_better", weight: 0.15, min: 0, max: 100 },

  // Strategic Governance
  { id: "strat_goal_alignment", name: "OKRs & Strategic Alignment Score", dimension: "strategy", unit: "%", target: 85.0, direction: "higher_is_better", weight: 0.40, min: 0, max: 100 },
  { id: "strat_board_action_closure", name: "Board Action Item Closure Rate", dimension: "strategy", unit: "%", target: 90.0, direction: "higher_is_better", weight: 0.35, min: 0, max: 100 },
  { id: "strat_innovation_index", name: "Quarterly Innovation Velocity", dimension: "strategy", unit: "/100", target: 80.0, direction: "higher_is_better", weight: 0.25, min: 0, max: 100 }
];

export const BENCHMARK = 85;
export const STATUS_WORD = { green: 'Healthy', amber: 'Needs attention', red: 'At risk', nodata: 'Not reported' };
export const statusOf = score => score === null || score === undefined ? 'nodata' : score >= 80 ? 'green' : score >= 65 ? 'amber' : 'red';
export const shortDimension = name => String(name || '').replace(/\s*Governance$/i, '');
export const formatValue = (v, unit) => {
  const u = unit || '';
  return (u === '%' || u === 'x' || u.startsWith('/')) ? `${v}${u}` : `${v} ${u}`.trim();
};

/** "2026-Q3" from "2026 Q3", "Q3 2026", "2026Q3", "q3-2026"; null if it is not a quarter label */
export function parseQuarterLabel(label) {
  const t = String(label || '').trim().toUpperCase();
  let m = t.match(/^(20\d{2})[\s\-_/]*Q([1-4])$/) || t.match(/^(20\d{2})[\s\-_/]*Q([1-4])\b/);
  if (m) return `${m[1]}-Q${m[2]}`;
  m = t.match(/^Q([1-4])[\s\-_/]*(20\d{2})$/);
  if (m) return `${m[2]}-Q${m[1]}`;
  return null;
}
export const isQuarterId = id => /^20\d{2}-Q[1-4]$/.test(String(id));
export function nextQuarterId(id) {
  const [y, q] = [Number(id.slice(0, 4)), Number(id.slice(6))];
  return q === 4 ? `${y + 1}-Q1` : `${y}-Q${q + 1}`;
}

/**
 * Normalizes a raw KPI value to a 0-100 score scale
 */
export function calculateKPIScore(kpiDef, rawVal) {
  if (rawVal === undefined || rawVal === null) return 50;

  const { target, direction, min, max } = kpiDef;
  let score = 0;

  if (direction === 'higher_is_better') {
    if (rawVal >= target) {
      const bonusRange = Math.max(1, (max || 100) - target);
      score = 85 + Math.min(15, ((rawVal - target) / bonusRange) * 15);
    } else {
      const lowerRange = Math.max(1, target - (min || 0));
      score = Math.max(0, (rawVal - (min || 0)) / lowerRange * 85);
    }
  } else {
    if (rawVal <= target) {
      const bonusRange = Math.max(0.1, target - (min || 0));
      score = 85 + Math.min(15, ((target - rawVal) / bonusRange) * 15);
    } else {
      const upperRange = Math.max(0.1, (max || 50) - target);
      score = Math.max(0, 85 - ((rawVal - target) / upperRange) * 85);
    }
  }

  return Math.round(score * 10) / 10;
}

/**
 * Checks one value against a measure's allowed range.
 * Returns { ok, value } or { ok: false, missing | reason }.
 */
export function validateValue(kpi, raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return { ok: false, missing: true };
  const num = typeof raw === 'number' ? raw : Number(String(raw).replace(/[%,\s]/g, ''));
  if (Number.isNaN(num)) return { ok: false, reason: `"${raw}" is not a number` };
  if (kpi.min !== undefined && num < kpi.min) return { ok: false, reason: `${num} is below the minimum of ${kpi.min}` };
  if (kpi.max !== undefined && num > kpi.max) return { ok: false, reason: `${num} is above the maximum of ${kpi.max}` };
  return { ok: true, value: num };
}

/**
 * Scores one quarter of one organisation.
 * Measures that were not reported are left out; areas with no reported measure are left out
 * and the remaining area weights are rescaled.
 */
export function scoreQuarter(framework, rawData, sector) {
  const data = rawData || {};
  const kpis = {};
  const missingKpis = [];
  const acc = {};
  GOVERNANCE_DIMENSIONS.forEach(dim => {
    acc[dim.id] = { dimId: dim.id, name: dim.name, weight: dim.weight, color: dim.color, totalWeightedScore: 0, totalWeight: 0, kpis: [] };
  });

  (framework || []).forEach(kpi => {
    if (kpi.enabled === false) return;
    const v = data[kpi.id];
    if (v === undefined || v === null || v === '') {
      missingKpis.push({ id: kpi.id, name: kpi.name, dimension: kpi.dimension });
      return;
    }
    const rawVal = Number(v);
    const score = calculateKPIScore(kpi, rawVal);
    const sectorMod = (kpi.sectorWeightMods && sector && kpi.sectorWeightMods[sector]) ? kpi.sectorWeightMods[sector] : 1.0;
    const effectiveWeight = (kpi.weight || 0.2) * sectorMod;
    const result = { ...kpi, rawVal, score, status: statusOf(score), effectiveWeight: Math.round(effectiveWeight * 1000) / 1000 };
    kpis[kpi.id] = result;
    if (acc[kpi.dimension]) {
      acc[kpi.dimension].totalWeightedScore += score * effectiveWeight;
      acc[kpi.dimension].totalWeight += effectiveWeight;
      acc[kpi.dimension].kpis.push(result);
    }
  });

  const dimensions = {};
  let weighted = 0;
  let coveredWeight = 0;
  GOVERNANCE_DIMENSIONS.forEach(dim => {
    const d = acc[dim.id];
    const covered = d.totalWeight > 0;
    const score = covered ? Math.round((d.totalWeightedScore / d.totalWeight) * 10) / 10 : null;
    dimensions[dim.id] = { ...d, score, hasData: covered, status: statusOf(score) };
    if (covered) { weighted += score * dim.weight; coveredWeight += dim.weight; }
  });

  const ogpiScore = coveredWeight > 0 ? Math.round((weighted / coveredWeight) * 10) / 10 : null;
  const reported = Object.keys(kpis).length;
  return {
    hasData: reported > 0 && ogpiScore !== null,
    ogpiScore,
    status: statusOf(ogpiScore),
    dimensions,
    kpis,
    missingKpis,
    coverage: { reported, expected: reported + missingKpis.length }
  };
}

/** Quarter ids an organisation has reported, oldest first */
export function reportedQuarters(org) {
  return Object.keys((org && org.quarterlyData) || {})
    .filter(id => isQuarterId(id) && Object.keys(org.quarterlyData[id] || {}).length > 0)
    .sort();
}

/**
 * Everything an executive briefing needs for one quarter, as plain data.
 * Used for the emailed briefing and for alerts; contains no wording a model has to invent.
 */
export function buildBrief(org, quarterId) {
  const current = scoreQuarter(org.kpiFramework, (org.quarterlyData || {})[quarterId], org.sector);
  if (!current.hasData) return { hasData: false, quarterId, orgName: org.name };
  const earlier = reportedQuarters(org).filter(id => id < quarterId);
  const previousQuarterId = earlier.length ? earlier[earlier.length - 1] : null;
  const previous = previousQuarterId ? scoreQuarter(org.kpiFramework, org.quarterlyData[previousQuarterId], org.sector) : null;
  const delta = previous && previous.hasData ? Math.round((current.ogpiScore - previous.ogpiScore) * 10) / 10 : null;

  const areas = GOVERNANCE_DIMENSIONS
    .filter(d => current.dimensions[d.id].hasData)
    .map(d => {
      const cur = current.dimensions[d.id];
      const prev = previous && previous.dimensions[d.id].hasData ? previous.dimensions[d.id].score : null;
      return { id: d.id, name: shortDimension(d.name), score: cur.score, status: cur.status, delta: prev === null ? null : Math.round((cur.score - prev) * 10) / 10 };
    })
    .sort((a, b) => a.score - b.score);

  const all = Object.values(current.kpis);
  const attention = all.filter(k => k.status !== 'green').sort((a, b) => a.score - b.score);
  const changes = previous
    ? all.filter(k => previous.kpis[k.id]).map(k => ({
        id: k.id, name: k.name, unit: k.unit, target: k.target,
        before: previous.kpis[k.id].rawVal, after: k.rawVal,
        scoreDelta: Math.round((k.score - previous.kpis[k.id].score) * 10) / 10,
        statusBefore: previous.kpis[k.id].status, statusAfter: k.status
      }))
    : [];
  const newlyAtRisk = changes.filter(c => c.statusBefore === 'green' && c.statusAfter !== 'green');
  const recovered = changes.filter(c => c.statusBefore !== 'green' && c.statusAfter === 'green');

  const headline = delta === null
    ? `First reported quarter: ${current.ogpiScore} out of 100`
    : delta <= -1 ? `Governance health fell ${Math.abs(delta)} points to ${current.ogpiScore}`
    : delta >= 1 ? `Governance health improved ${delta} points to ${current.ogpiScore}`
    : `Governance health held steady at ${current.ogpiScore}`;

  return {
    hasData: true,
    orgName: org.name,
    quarterId,
    previousQuarterId,
    score: current.ogpiScore,
    status: current.status,
    statusWord: STATUS_WORD[current.status],
    delta,
    benchmarkGap: Math.round((current.ogpiScore - BENCHMARK) * 10) / 10,
    headline,
    areas,
    attention: attention.slice(0, 6).map(k => ({ id: k.id, name: k.name, dimension: k.dimension, value: formatValue(k.rawVal, k.unit), target: formatValue(k.target, k.unit), status: k.status })),
    attentionCount: attention.length,
    reportedCount: all.length,
    missingCount: current.missingKpis.length,
    newlyAtRisk: newlyAtRisk.map(c => ({ name: c.name, before: formatValue(c.before, c.unit), after: formatValue(c.after, c.unit) })),
    recovered: recovered.map(c => ({ name: c.name, before: formatValue(c.before, c.unit), after: formatValue(c.after, c.unit) })),
    current,
    previous
  };
}
