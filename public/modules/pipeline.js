/**
 * ORGINTEL - Quarterly Operational Data Ingestion & Validation Pipeline
 * Parses operational data from Excel (.xlsx, .csv) and PDF reports,
 * validates KPI values against framework bounds, normalizes scores,
 * and ingests verified data into the OGPI engine.
 */

import { BASE_KPI_CATALOG, GOVERNANCE_DIMENSIONS, QUARTERS, INITIAL_TENANTS, getActiveTenant, ingestQuarterlyData } from './data.js';
import { calculateKPIScore, analyzeQuarter } from './analytics.js';
import { parseQuarterLabel } from './shared.mjs';
import { logAuditActivity } from './auth.js';
import { dispatchNotification } from './live_ai.js';

// Sample operational data payload for quick testing (Q2 2026 crisis baseline)
export const SAMPLE_Q2_SPREADSHEET_CSV = `KPI_ID,KPI_NAME,DIMENSION,EXTRACTED_VALUE,UNIT,STATUS
hr_attrition,Annualized Employee Attrition Rate,People & HR,13.4,%,SURGE_FLAGGED
hr_retention,Key Talent Retention Rate,People & HR,78.5,%,CRITICAL_DROP
hr_training,Avg Upskilling Hours / Employee,People & HR,14.0,hrs,BELOW_TARGET
hr_satisfaction,Employee Engagement Index,People & HR,66.0,/100,DECLINE
hr_diversity,Leadership Diversity Ratio,People & HR,46.2,%,NORMAL
fin_budget_var,Operational Budget Variance,Finance & Budget,4.8,%,OVER_BUDGET
fin_capex_eff,Capital Allocation Efficiency Score,Finance & Budget,79.0,/100,UNFAVORABLE
fin_roi,Quarterly Governance ROI Index,Finance & Budget,2.1,x,SUB_OPTIMAL
fin_cost_per_hire,Average Cost Per Hire Variance,Finance & Budget,6.5,%,INCREASED
op_milestone_on_time,On-Time Project Milestone Delivery,Operations & Delivery,74.0,%,SLIPPAGE
op_project_delay_risk,High-Risk Delayed Projects Count,Operations & Delivery,7,projects,SEVERITY_HIGH
op_sla_compliance,Operations SLA Compliance Rate,Operations & Delivery,88.0,%,DEGRADATION
op_throughput,Quarterly Delivery Velocity Index,Operations & Delivery,72.0,/100,BOTTLENECK
cust_csat,Customer Satisfaction Score (CSAT),Customer & Stakeholder,81.0,%,WARNING
cust_nps,Institutional Net Promoter Score (NPS),Customer & Stakeholder,38,pts,SHARP_DROP
cust_escalations,Major Client Escalations,Customer & Stakeholder,8,incidents,ELEVATED
cust_resolution_time,Avg Escalation Resolution Time,Customer & Stakeholder,21.5,hrs,EXCEEDED
risk_audit_score,Internal Compliance Audit Index,Risk & Compliance,83.0,/100,DEFICIENCY
risk_sec_vuln,Unresolved High Risk Vulnerabilities,Risk & Compliance,6,flaws,ACTION_REQ
risk_reg_incidents,Regulatory Compliance Breaches,Risk & Compliance,1,breaches,BREACH_LOGGED
risk_policy_ack,Employee Policy Attestation Rate,Risk & Compliance,94.0,%,ACCEPTABLE
strat_goal_alignment,OKRs & Strategic Alignment Score,Strategic Governance,78.0,%,OFF_TRACK
strat_board_action_closure,Board Action Item Closure Rate,Strategic Governance,81.0,%,PENDING
strat_innovation_index,Quarterly Innovation Velocity,Strategic Governance,73.0,/100,DECELERATED`;

export const SAMPLE_Q2_PDF_TEXT_REPORT = `================================================================================
ORGINTEL DIGITAL GOVERNANCE AUDIT & OPERATIONAL REPORT
Assessment Quarter: 2026 Q2 (April - June 2026)
Source Document: Executive Operational & HR Audit Filing.pdf
Classification: Institutional Confidential
================================================================================

1. WORKFORCE & HUMAN RESOURCES GOVERNANCE
- Annualized Employee Attrition Rate: 13.4% [AUDIT NOTE: Spike from Q1 8.2%]
- Key Talent Retention Rate: 78.5%
- Avg Upskilling Hours / Employee: 14.0 hrs
- Employee Engagement Index: 66.0 / 100
- Leadership Diversity Ratio: 46.2%

2. FINANCE & CAPITAL GOVERNANCE
- Operational Budget Variance: 4.8%
- Capital Allocation Efficiency Score: 79.0 / 100
- Quarterly Governance ROI Index: 2.1x
- Average Cost Per Hire Variance: 6.5%

3. PROJECT & OPERATIONS GOVERNANCE
- On-Time Project Milestone Delivery: 74.0%
- High-Risk Delayed Projects Count: 7 projects [AUDIT NOTE: Breaches threshold > 3]
- Operations SLA Compliance Rate: 88.0%
- Quarterly Delivery Velocity Index: 72.0 / 100

4. CUSTOMER & STAKEHOLDER GOVERNANCE
- Customer Satisfaction Score (CSAT): 81.0%
- Institutional Net Promoter Score (NPS): 38 pts
- Major Client Escalations: 8 incidents
- Avg Escalation Resolution Time: 21.5 hrs

5. RISK, SECURITY & COMPLIANCE GOVERNANCE
- Internal Compliance Audit Index: 83.0 / 100
- Unresolved High Risk Vulnerabilities: 6 flaws
- Regulatory Compliance Breaches: 1 breach
- Employee Policy Attestation Rate: 94.0%

6. STRATEGIC GOVERNANCE
- OKRs & Strategic Alignment Score: 78.0%
- Board Action Item Closure Rate: 81.0%
- Quarterly Innovation Velocity: 73.0 / 100
================================================================================`;

/**
 * Returns dynamic sample CSV data matching the active quarter
 */
export function getSampleSpreadsheetForQuarter(quarterId, framework = BASE_KPI_CATALOG) {
  // Sample files exist only inside the demo organisation; a real organisation uploads its own figures
  const tenant = getActiveTenant();
  if (!tenant || !tenant.isDemo) return null;
  if (quarterId === "2026-Q2") return SAMPLE_Q2_SPREADSHEET_CSV;

  const qData = (tenant && tenant.quarterlyData && tenant.quarterlyData[quarterId]) 
    || (INITIAL_TENANTS[0] && INITIAL_TENANTS[0].quarterlyData && INITIAL_TENANTS[0].quarterlyData[quarterId])
    || {};

  const rows = framework.map(kpi => {
    const val = qData[kpi.id] !== undefined ? qData[kpi.id] : kpi.target;
    let status = "NORMAL";
    if (kpi.direction === "lower_is_better" && val > kpi.target * 1.2) status = "WARNING";
    if (kpi.direction === "higher_is_better" && val < kpi.target * 0.8) status = "BELOW_TARGET";
    return `${kpi.id},"${kpi.name}",${kpi.dimension},${val},${kpi.unit},${status}`;
  });

  return ["KPI_ID,KPI_NAME,DIMENSION,EXTRACTED_VALUE,UNIT,STATUS", ...rows].join("\n");
}

/**
 * Returns dynamic sample PDF text report matching the active quarter
 */
export function getSamplePDFTextForQuarter(quarterId, framework = BASE_KPI_CATALOG) {
  const tenant = getActiveTenant();
  if (!tenant || !tenant.isDemo) return null;
  if (quarterId === "2026-Q2") return SAMPLE_Q2_PDF_TEXT_REPORT;

  const qData = (tenant && tenant.quarterlyData && tenant.quarterlyData[quarterId]) 
    || (INITIAL_TENANTS[0] && INITIAL_TENANTS[0].quarterlyData && INITIAL_TENANTS[0].quarterlyData[quarterId])
    || {};
  const currentQObj = QUARTERS.find(q => q.id === quarterId) || { label: quarterId };

  let text = `================================================================================\n`;
  text += `ORGINTEL DIGITAL GOVERNANCE AUDIT & OPERATIONAL REPORT\n`;
  text += `Assessment Quarter: ${currentQObj.label || quarterId}\n`;
  text += `Organization: ${tenant ? tenant.name : "Enterprise Organization"}\n`;
  text += `Source Document: Quarterly Operational & HR Audit Filing.pdf\n`;
  text += `Classification: Institutional Confidential\n`;
  text += `================================================================================\n\n`;

  GOVERNANCE_DIMENSIONS.forEach((dim, idx) => {
    text += `${idx + 1}. ${dim.name.toUpperCase()}\n`;
    const dimKPIs = framework.filter(k => k.dimension === dim.id);
    dimKPIs.forEach(kpi => {
      const val = qData[kpi.id] !== undefined ? qData[kpi.id] : kpi.target;
      text += `- ${kpi.name}: ${val} ${kpi.unit}\n`;
    });
    text += `\n`;
  });
  text += `================================================================================`;
  return text;
}

/**
 * Validates a single extracted metric against KPI catalog criteria
 */
export function validateKPIMetric(kpiDef, rawVal) {
  if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
    return {
      isValid: false,
      severity: "MISSING",
      message: "Not reported. This measure will be left out of the score."
    };
  }
  if (isNaN(rawVal)) {
    return {
      isValid: false,
      severity: "ERROR",
      message: `"${rawVal}" is not a number`
    };
  }

  const numVal = parseFloat(rawVal);

  // Range checks
  if (kpiDef.min !== undefined && numVal < kpiDef.min) {
    return {
      isValid: false,
      severity: "ERROR",
      message: `Value ${numVal} violates minimum allowable limit (${kpiDef.min})`
    };
  }

  if (kpiDef.max !== undefined && numVal > kpiDef.max) {
    return {
      isValid: false,
      severity: "ERROR",
      message: `Value ${numVal} exceeds maximum allowable threshold (${kpiDef.max})`
    };
  }

  // Tolerance warning checks against target
  const target = kpiDef.target;
  let isWarning = false;
  let warnMessage = "Valid & within expected bounds";

  if (kpiDef.direction === "lower_is_better") {
    if (target === 0) {
      if (numVal > 0) {
        isWarning = true;
        warnMessage = `Tolerance alert: target is zero incidents, but ${numVal} were logged`;
      }
    } else if (numVal > target * 1.35) {
      isWarning = true;
      warnMessage = `High variance alert: value ${numVal} is ${Math.round(((numVal - target) / target) * 100)}% worse than target (${target})`;
    }
  } else if (kpiDef.direction === "higher_is_better") {
    if (target > 0 && numVal < target * 0.75) {
      isWarning = true;
      warnMessage = `Significant degradation: value ${numVal} is ${Math.round(((target - numVal) / target) * 100)}% below target (${target})`;
    }
  }

  return {
    isValid: true,
    severity: isWarning ? "WARNING" : "VALID",
    message: warnMessage,
    numVal
  };
}

function splitCsvLine(line) {
  const cols = []; let cur = ""; let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) { cols.push(cur.trim().replace(/^["']|["']$/g, "")); cur = ""; }
    else cur += ch;
  }
  cols.push(cur.trim().replace(/^["']|["']$/g, ""));
  return cols;
}

/** A cell as a number, or the original text if it is not one. An empty or unit-only cell is never read as 0. */
function readCell(cell) {
  const stripped = String(cell).replace(/[%,\s]/g, "");
  if (stripped === "") return cell;
  const num = Number(stripped);
  return Number.isNaN(num) ? cell : num;
}

const HEADER_ID = /^(kpi|metric|measure)([\s_]*(id|code|key))?$|^id$/i;
const HEADER_VALUE = /value|actual|result|reported|figure/i;

/**
 * Parses CSV operational text into structured KPI key-value pairs.
 * The header row is found by its content, so title lines above it are skipped, and the value
 * column is found by its heading (a quarter such as "2026-Q1", or "..._VALUE"), not by position.
 */
export function parseCSVData(csvText, quarterId = null) {
  const rows = csvText.replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim().length > 0).map(splitCsvLine);
  const result = {};

  if (rows.length === 0) return result;

  // The header is the first of the opening rows that names a quarter column or starts with a KPI heading
  let headerIndex = -1;
  let quarterCols = [];
  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const cells = rows[r];
    const filled = cells.filter(c => c !== "").length;
    const quarters = cells.map((h, i) => ({ i, quarter: parseQuarterLabel(h) })).filter(c => c.quarter);
    if (filled >= 2 && quarters.length) { headerIndex = r; quarterCols = quarters; break; }
    if (filled >= 2 && cells.some(c => HEADER_ID.test(c) || /^kpi[\s_]/i.test(c))) { headerIndex = r; break; }
  }
  const header = headerIndex >= 0 ? rows[headerIndex] : [];
  const idCol = Math.max(0, header.findIndex(h => HEADER_ID.test(h)));
  const body = rows.slice(headerIndex + 1);

  // One column per quarter ("2026-Q3", "Q4 2026", ...). Read the column for the quarter being added;
  // never guess from another column.
  if (quarterCols.length) {
    const found = quarterCols.map(c => c.quarter);
    const col = quarterCols.find(c => c.quarter === quarterId);
    const note = { quarters: found, wanted: quarterId, matched: !!col };
    Object.defineProperty(result, '__sheet', { value: note, enumerable: false });
    if (!col) return result;
    body.forEach(cols => {
      const key = cols[idCol], cell = cols[col.i];
      if (!key || cell === undefined || cell === "") return;
      result[key] = readCell(cell);
    });
    return result;
  }

  // Template layout: the value column is the one headed "..._VALUE". Without such a heading it is
  // the fourth column (or the second in a simple id,value file). A blank cell means "not reported"
  // and must never be replaced by another column such as the target.
  const namedValueCol = header.findIndex((h, i) => i !== idCol && HEADER_VALUE.test(h));
  body.forEach(cols => {
    if (cols.length < 2) return;
    const key = cols[idCol];
    if (!key) return;
    const valueCol = namedValueCol >= 0 ? namedValueCol : (cols.length >= 4 ? 3 : 1);
    const cell = cols[valueCol];
    if (cell === undefined || cell === "") return;
    result[key] = readCell(cell);
  });

  return result;
}

/**
 * Parses unstructured text from operational PDF documents
 */
export function parsePDFText(pdfText, framework = BASE_KPI_CATALOG) {
  const result = {};
  
  // Dynamic matching against framework KPI names & IDs
  framework.forEach(kpi => {
    const escapedName = kpi.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:${escapedName}|${kpi.id})[:\\s]+([\\d.-]+)`, 'i');
    const match = pdfText.match(regex);
    if (match && match[1]) {
      const parsed = parseFloat(match[1]);
      if (!isNaN(parsed)) {
        result[kpi.id] = parsed;
      }
    }
  });

  // Fallback regex match patterns for common abbreviations
  const patterns = [
    { key: "hr_attrition", regex: /attrition(?:\s+rate)?[:\s]+([\d.]+)/i },
    { key: "hr_retention", regex: /retention(?:\s+rate)?[:\s]+([\d.]+)/i },
    { key: "hr_training", regex: /training|upskilling[:\s]+([\d.]+)/i },
    { key: "hr_satisfaction", regex: /engagement|satisfaction[:\s]+([\d.]+)/i },
    { key: "hr_diversity", regex: /diversity[:\s]+([\d.]+)/i },
    { key: "fin_budget_var", regex: /budget\s+variance[:\s]+([\d.]+)/i },
    { key: "fin_capex_eff", regex: /capital(?:\s+allocation)?[:\s]+([\d.]+)/i },
    { key: "fin_roi", regex: /governance\s+roi[:\s]+([\d.]+)/i },
    { key: "fin_cost_per_hire", regex: /cost\s+per\s+hire[:\s]+([\d.]+)/i },
    { key: "op_milestone_on_time", regex: /milestone(?:\s+delivery)?[:\s]+([\d.]+)/i },
    { key: "op_project_delay_risk", regex: /delayed\s+projects[:\s]+([\d.]+)/i },
    { key: "op_sla_compliance", regex: /sla\s+compliance[:\s]+([\d.]+)/i },
    { key: "op_throughput", regex: /velocity|throughput[:\s]+([\d.]+)/i },
    { key: "cust_csat", regex: /csat|satisfaction\s+score[:\s]+([\d.]+)/i },
    { key: "cust_nps", regex: /nps|net\s+promoter[:\s]+([\d.-]+)/i },
    { key: "cust_escalations", regex: /escalations[:\s]+([\d.]+)/i },
    { key: "cust_resolution_time", regex: /resolution\s+time[:\s]+([\d.]+)/i },
    { key: "risk_audit_score", regex: /compliance\s+audit[:\s]+([\d.]+)/i },
    { key: "risk_sec_vuln", regex: /vulnerabilities[:\s]+([\d.]+)/i },
    { key: "risk_reg_incidents", regex: /regulatory\s+breaches[:\s]+([\d.]+)/i },
    { key: "risk_policy_ack", regex: /policy\s+attestation[:\s]+([\d.]+)/i },
    { key: "strat_goal_alignment", regex: /alignment\s+score[:\s]+([\d.]+)/i },
    { key: "strat_board_action_closure", regex: /board\s+action[:\s]+([\d.]+)/i },
    { key: "strat_innovation_index", regex: /innovation[:\s]+([\d.]+)/i }
  ];

  patterns.forEach(p => {
    if (result[p.key] === undefined) {
      const match = pdfText.match(p.regex);
      if (match && match[1]) {
        const parsed = parseFloat(match[1]);
        if (!isNaN(parsed)) {
          result[p.key] = parsed;
        }
      }
    }
  });

  return result;
}

/**
 * Executes full Pipeline validation against tenant's framework
 */
export function runValidationPipeline(extractedMap, framework = BASE_KPI_CATALOG) {
  const auditRows = [];
  let validCount = 0;
  let warningCount = 0;
  let errorCount = 0;
  let missingCount = 0;
  const verifiedMap = {};

  // Build lowercase and normalized lookup maps for flexible matching
  const normalizedExtracted = {};
  Object.keys(extractedMap).forEach(k => {
    normalizedExtracted[k] = extractedMap[k];
    normalizedExtracted[k.toLowerCase().trim()] = extractedMap[k];
    normalizedExtracted[k.toLowerCase().replace(/[^a-z0-9]/g, '')] = extractedMap[k];
  });

  const activeKpis = framework.filter(kpi => kpi.enabled !== false);
  activeKpis.forEach(kpi => {
    let rawVal = extractedMap[kpi.id];
    if (rawVal === undefined) {
      rawVal = extractedMap[kpi.name]
        ?? normalizedExtracted[kpi.name.toLowerCase().trim()]
        ?? normalizedExtracted[kpi.id.toLowerCase().replace(/[^a-z0-9]/g, '')]
        ?? normalizedExtracted[kpi.name.toLowerCase().replace(/[^a-z0-9]/g, '')];
    }

    const validation = validateKPIMetric(kpi, rawVal);

    // Only values that were supplied and passed validation are ever stored. Nothing is filled in.
    let normalizedScore = null;
    if (validation.isValid) {
      normalizedScore = calculateKPIScore(kpi, validation.numVal);
      verifiedMap[kpi.id] = validation.numVal;
      if (validation.severity === "WARNING") warningCount++;
      else validCount++;
    } else if (validation.severity === "MISSING") {
      missingCount++;
    } else {
      errorCount++;
    }

    auditRows.push({
      kpiId: kpi.id,
      kpiName: kpi.name,
      dimension: kpi.dimension,
      unit: kpi.unit,
      target: kpi.target,
      direction: kpi.direction,
      extractedVal: (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') ? rawVal : "Not reported",
      isValid: validation.isValid,
      severity: validation.severity,
      message: validation.message,
      normalizedScore
    });
  });

  // Each of the six areas needs at least one valid measure, otherwise it cannot be scored
  const acceptedCount = validCount + warningCount;
  const uncoveredDimensions = GOVERNANCE_DIMENSIONS
    .filter(dim => activeKpis.some(k => k.dimension === dim.id))
    .filter(dim => !activeKpis.some(k => k.dimension === dim.id && verifiedMap[k.id] !== undefined))
    .map(dim => dim.name);

  const blockers = [];
  if (acceptedCount === 0) blockers.push("No values could be read from this file. Check that it follows the template.");
  if (errorCount > 0) blockers.push(`${errorCount} value${errorCount === 1 ? ' is' : 's are'} out of range or not a number. Correct ${errorCount === 1 ? 'it' : 'them'} and upload again.`);
  if (acceptedCount > 0 && uncoveredDimensions.length) blockers.push(`No valid measure for: ${uncoveredDimensions.join(', ')}. Each area needs at least one.`);

  return {
    totalKPIs: activeKpis.length,
    validCount,
    warningCount,
    errorCount,
    missingCount,
    acceptedCount,
    uncoveredDimensions,
    blockers,
    isReadyForIngestion: blockers.length === 0,
    auditRows,
    verifiedMap
  };
}

/**
 * Commits verified pipeline metrics to the active tenant quarterly store and recomputes OGPI
 */
export function commitPipelineToTenant(quarterId, verifiedMap) {
  const tenant = getActiveTenant();
  if (!tenant) return null;

  if (!verifiedMap || Object.keys(verifiedMap).length === 0) return null;
  ingestQuarterlyData(tenant.id, quarterId, verifiedMap);
  const updatedAnalysis = analyzeQuarter(quarterId);

  logAuditActivity(
    "DATA_PIPELINE_INGESTION",
    `Ingested operational data for ${quarterId} (${Object.keys(verifiedMap).length} metrics)`,
    `Recalculated OGPI score: ${updatedAnalysis.ogpiScore}/100 with status ${updatedAnalysis.status.toUpperCase()}.`,
    "SUCCESS"
  );

  dispatchNotification(
    "Quarterly Data Ingestion Complete",
    `Successfully ingested ${Object.keys(verifiedMap).length} validated metrics for ${quarterId}. Recalculated OGPI: ${updatedAnalysis.ogpiScore}/100.`,
    "SUCCESS",
    "dashboard"
  );

  return {
    tenantId: tenant.id,
    quarterId,
    verifiedMetricsCount: Object.keys(verifiedMap).length,
    newOgpiScore: updatedAnalysis.ogpiScore,
    status: updatedAnalysis.status
  };
}

/**
 * Generates downloadable sample template file contents (CSV)
 */
export function generateDownloadableCSV(framework = BASE_KPI_CATALOG) {
  const headers = "KPI_ID,KPI_NAME,DIMENSION,OPERATIONAL_VALUE,UNIT,TARGET_BENCHMARK";
  // OPERATIONAL_VALUE is intentionally left blank — fill with actual quarterly data before uploading.
  const rows = framework.map(k => `${k.id},"${k.name}",${k.dimension},,${k.unit},${k.target}`);
  return [headers, ...rows].join("\n");
}

