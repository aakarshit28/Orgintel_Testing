/**
 * ORGINTEL - Executive Board Report & Data Exporter
 * Generates formal printable board governance filings, PDF exports, and CSV datasets.
 */

import { PROJECT_METADATA, GOVERNANCE_DIMENSIONS, QUARTERS, getActiveTenant } from './data.js';
import { analyzeQuarter, getComparativeAnalysis } from './analytics.js';
import { generateAIExecutiveSummary } from './ai_rag.js';
import { detectAnomalies, explainScoreChange, forecastNextQuarter } from './ml_engine.js';
import { getAllActions, measureGovernanceInterventionImpact } from './action_tracker.js';
import { getCurrentUser, DEFAULT_USERS } from './auth.js';

/**
 * Generates Printable Executive Board Filing HTML
 */
export function generateBoardReportHTML(quarterId) {
  const tenant = getActiveTenant();
  const analysis = getComparativeAnalysis(quarterId);
  const summary = generateAIExecutiveSummary(quarterId);
  const change = explainScoreChange(quarterId);
  const outlook = forecastNextQuarter(quarterId);
  const anomalies = detectAnomalies(quarterId);
  const actions = getAllActions();
  const user = getCurrentUser();

  // Closed loop: this quarter against the next reported quarter, if there is one
  const closedLoop = measureGovernanceInterventionImpact(quarterId);

  const curQObj = QUARTERS.find(q => q.id === quarterId) || { label: quarterId };

  // Sign-off: the person preparing the report, plus blank lines for the other signatories.
  // The sample organisation shows its sample executives.
  const signatories = [{ name: user.name, roleName: user.title || user.roleName }];
  if (tenant.isDemo) {
    DEFAULT_USERS.forEach(u => {
      if (u.id !== user.id && signatories.length < 3) signatories.push({ name: u.name, roleName: u.title || u.roleName });
    });
  } else {
    signatories.push({ name: '&nbsp;', roleName: 'Name and title' }, { name: '&nbsp;', roleName: 'Name and title' });
  }
  const topDrivers = change.available ? change.rows.filter(r => Math.abs(r.effect) >= 0.05).slice(0, 3) : [];

  return `
    <div class="printable-board-report" id="printable-board-report">
      <!-- Formal Letterhead -->
      <div class="board-letterhead">
        <div class="letterhead-brand">
          <div class="orgintel-seal"><i class="fas fa-landmark"></i></div>
          <div>
            <h1>ORGINTEL INSTITUTIONAL GOVERNANCE REPORT</h1>
            <p>QUARTERLY EXECUTIVE PERFORMANCE & COMPLIANCE ASSESSMENT</p>
          </div>
        </div>
        <div class="letterhead-meta">
          <div>Filing Ref: <strong>GOV-REP-${quarterId}-${tenant.id.toUpperCase()}</strong></div>
          <div>Assessment Period: <strong>${curQObj.label}</strong></div>
          <div>Generated Date: <strong>${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</strong></div>
          <div>Prepared By: <strong>${user.name} (${user.roleName})</strong></div>
        </div>
      </div>

      <div class="report-divider"></div>

      <!-- Executive Overview Banner -->
      <div class="board-exec-banner">
        <div class="banner-tenant-info">
          <h2>${tenant.name}</h2>
          <div class="tenant-tags-row">
            <span>Sector: <strong>${tenant.sectorName}</strong></span>
            <span>Size: <strong>${tenant.companySize || 'Enterprise'}</strong></span>
            <span>Measures reported: <strong>${analysis.current.coverage.reported} of ${analysis.current.coverage.expected}</strong></span>
          </div>
        </div>
        <div class="banner-score-box">
          <div class="score-label">OVERALL GOVERNANCE INDEX (OGPI)</div>
          <div class="score-num-row">
            <span class="score-huge">${analysis.ogpi.score}</span>
            <span class="score-max">/ 100</span>
          </div>
          <div class="score-status-badge ${analysis.current.status}">
            STATUS: ${analysis.current.status.toUpperCase()} (${analysis.ogpi.qoqPct >= 0 ? '+' : ''}${analysis.ogpi.qoqPct || 0}% QoQ)
          </div>
        </div>
      </div>

      <!-- Executive Summary Narrative -->
      <div class="report-section">
        <h3 class="section-title">1. EXECUTIVE SUMMARY & VERDICT</h3>
        <p class="section-paragraph">${summary.executiveVerdict}</p>
        <div class="highlight-callout-box">
          <strong>Key Governance Risk:</strong> ${summary.keyConcern.title} &mdash; ${summary.keyConcern.details}
        </div>
      </div>

      <!-- 6 Governance Dimensions Table -->
      <div class="report-section">
        <h3 class="section-title">2. GOVERNANCE DIMENSIONS SCORECARD</h3>
        <table class="report-data-table">
          <thead>
            <tr>
              <th>Governance Dimension</th>
              <th>Weight</th>
              <th>Dimension Score</th>
              <th>Status</th>
              <th>QoQ Variance</th>
              <th>Key Indicators Evaluated</th>
            </tr>
          </thead>
          <tbody>
            ${GOVERNANCE_DIMENSIONS.map(dim => {
              const d = analysis.current.dimensions[dim.id];
              if (!d || !d.hasData) {
                return `<tr><td><strong>${dim.name}</strong></td><td>${Math.round(dim.weight * 100)}%</td><td colspan="4">Not reported this quarter</td></tr>`;
              }
              const dd = analysis.dimensionDeltas[dim.id];
              const delta = dd && dd.hasPrevious ? dd.delta : null;
              return `
                <tr>
                  <td><strong>${dim.name}</strong></td>
                  <td>${Math.round(dim.weight * 100)}%</td>
                  <td><strong>${d.score}/100</strong></td>
                  <td><span class="badge ${d.status}">${d.status.toUpperCase()}</span></td>
                  <td>${delta === null ? 'n/a' : `${delta >= 0 ? '+' : ''}${delta} pts`}</td>
                  <td><small>${d.kpis.length} measure${d.kpis.length === 1 ? '' : 's'}</small></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>

      <!-- Risk and trends -->
      <div class="report-section">
        <h3 class="section-title">3. RISK AND TREND ASSESSMENT</h3>
        <div class="report-risk-grid">
          <div class="report-risk-box">
            <h4>Unusual movements</h4>
            <p>${anomalies.length ? `<strong>${anomalies.length} measure${anomalies.length === 1 ? ' is' : 's are'}</strong> clearly worse than their own history or in the at-risk band.` : 'No measure got unusually worse or fell into the at-risk band.'}</p>
            <ul>
              ${anomalies.slice(0, 3).map(a => `<li>${a.explanation}</li>`).join('')}
            </ul>
          </div>
          <div class="report-risk-box">
            <h4>Why the score moved, and where it is heading</h4>
            <p>${change.available ? `Change since ${change.previousId}: <strong>${change.change > 0 ? '+' : ''}${change.change} points</strong>.${topDrivers.length ? ` Largest causes: ${topDrivers.map(r => `${r.name} (${r.effect > 0 ? '+' : ''}${Math.round(r.effect * 10) / 10})`).join(', ')}.` : ''}` : 'This is the first reported quarter.'}</p>
            <p>${outlook.available ? `If each measure's trend continues, the overall score would be about <strong>${outlook.projectedScore}</strong> in ${outlook.targetQuarterId}. This is a straight-line extrapolation, not a forecast model.` : 'A trend outlook needs three quarters of figures.'}</p>
          </div>
        </div>
      </div>

      <!-- Closed-Loop Intervention Verification -->
      <div class="report-section">
        <h3 class="section-title">4. CLOSED-LOOP GOVERNANCE INTERVENTION TRACKING</h3>
        ${closedLoop.available ? `
        <p>${closedLoop.sourceQuarterId} compared with the next reported quarter, ${closedLoop.targetQuarterId}:</p>
        <div class="report-intervention-box">
          <div class="inter-row">
            <div>${closedLoop.sourceQuarterId} OGPI: <strong>${closedLoop.preInterventionOgpi}/100</strong></div>
            <div>&rarr;</div>
            <div>${closedLoop.targetQuarterId} OGPI: <strong>${closedLoop.postInterventionOgpi}/100</strong></div>
            <div class="badge ${closedLoop.ogpiRecoveryPoints >= 0 ? 'green' : 'red'}">NET CHANGE: ${closedLoop.ogpiRecoveryPoints >= 0 ? '+' : ''}${closedLoop.ogpiRecoveryPoints} PTS</div>
          </div>
          <p class="inter-evidence"><strong>Measured changes:</strong> ${closedLoop.keyMetricComparisons.map(m => `${m.name}: ${m.summary}`).join(' ')}</p>
          <p class="inter-evidence">${closedLoop.actionsTrackedCount} action${closedLoop.actionsTrackedCount === 1 ? '' : 's'} recorded for ${closedLoop.sourceQuarterId}; ${closedLoop.actionsCompletedCount} in progress or completed.</p>
        </div>` : `
        <p>${closedLoop.reason}</p>`}
      </div>

      <!-- Formal Governance Board Sign-Off -->
      <div class="report-section sign-off-section">
        <h3 class="section-title">5. EXECUTIVE COMMITTEE SIGN-OFF & ATTESTATION</h3>
        <p class="attest-text">The undersigned certify that this quarterly governance review has been evaluated against organizational policies, validated data pipelines, and approved action remediation workflows.</p>
        <div class="signature-grid">
          ${signatories.map(s => `
          <div class="sig-box">
            <div class="sig-line"></div>
            <div class="sig-name">${s.name}</div>
            <div class="sig-title">${s.roleName || s.title || ''}</div>
          </div>`).join('')}
        </div>
      </div>

      <div class="board-report-footer">
        <span>${tenant.name} • Quarterly governance report • Confidential</span>
        <span>Page 1 of 1</span>
      </div>
    </div>
  `;
}

/**
 * Triggers browser print dialog for the executive board report
 */
export function printExecutiveReport() {
  window.print();
}

/**
 * Exports current quarterly KPI metrics as CSV
 */
export function exportQuarterlyMetricsCSV(quarterId) {
  const analysis = analyzeQuarter(quarterId);
  const tenant = getActiveTenant();

  const headers = "TENANT_ID,TENANT_NAME,QUARTER,KPI_ID,KPI_NAME,DIMENSION,EXTRACTED_RAW_VALUE,UNIT,TARGET_BENCHMARK,DIRECTION,NORMALIZED_SCORE,STATUS";
  const rows = Object.values(analysis.kpis).map(k => {
    return `"${tenant.id}","${tenant.name}","${quarterId}","${k.id}","${k.name}","${k.dimension}",${k.rawVal},"${k.unit}",${k.target},"${k.direction}",${k.score},"${k.status}"`;
  });

  const csvText = [headers, ...rows].join("\n");
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ORGINTEL_${tenant.sector}_${quarterId}_Metrics_Export.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
