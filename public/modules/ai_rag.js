/**
 * ORGINTEL - Evidence-Based Policy Recommendation Engine
 * Everything here is derived from the active organisation's own reported figures:
 * the summary, the key concern, the recommendations and the assistant's answers.
 * Nothing is scripted for a particular quarter or organisation.
 */

import { GOVERNANCE_DIMENSIONS, QUARTERS, getActiveTenant, getPolicyDocuments } from './data.js';
import { getComparativeAnalysis, analyzeQuarter } from './analytics.js';
import { detectAnomalies, forecastNextQuarter } from './ml_engine.js';

const STATUS_WORD = { green: 'healthy', amber: 'needs attention', red: 'at risk', nodata: 'not reported' };
const shortDim = name => String(name || '').replace(/\s*Governance$/i, '');
const one = n => (Math.round(n * 10) / 10).toString();
const withUnit = (v, unit) => {
  const u = unit || '';
  return (u === '%' || u === 'x' || u.startsWith('/')) ? `${v}${u}` : `${v} ${u}`.trim();
};

/**
 * What to do when a given measure is off target. Keyed by KPI id; organisations that add their own
 * measures fall back to the playbook for the measure's area.
 */
const KPI_PLAYBOOKS = {
  hr_attrition: { title: 'Launch a targeted retention programme', owner: 'Head of People', action: 'Run exit and stay interviews to find the main reasons people are leaving, review pay against market for the roles with the highest turnover, and agree retention measures for critical staff.' },
  hr_retention: { title: 'Secure key talent with individual retention plans', owner: 'Head of People', action: 'Identify the roles the organisation cannot afford to lose, hold career conversations with each holder, and put succession cover in place.' },
  hr_training: { title: 'Restore protected time for training', owner: 'Head of Learning & Development', action: 'Set a minimum number of learning hours per person, schedule them into team plans, and track completion monthly.' },
  hr_satisfaction: { title: 'Act on the engagement survey results', owner: 'Head of People', action: 'Share the lowest-scoring survey themes with each team, agree two concrete changes per team, and re-survey next quarter.' },
  hr_diversity: { title: 'Widen the leadership pipeline', owner: 'Head of People', action: 'Review promotion and hiring shortlists for leadership roles, set shortlist standards, and sponsor high-potential candidates.' },
  fin_budget_var: { title: 'Tighten budget control and reforecast', owner: 'Chief Financial Officer', action: 'Reforecast the departments furthest over budget, require approval for unplanned spend above a set limit, and review variance monthly.' },
  fin_capex_eff: { title: 'Review capital projects for value delivered', owner: 'Chief Financial Officer', action: 'Rank active capital projects by return, pause or rescope the weakest, and reallocate funds to the strongest.' },
  fin_roi: { title: 'Re-prioritise initiatives by return', owner: 'Chief Financial Officer', action: 'Compare the cost and measured benefit of each governance initiative, stop those that are not paying back, and concentrate on the top performers.' },
  fin_cost_per_hire: { title: 'Bring hiring costs back under control', owner: 'Head of Talent Acquisition', action: 'Review agency use and time-to-hire by role, shift volume hiring to direct channels, and renegotiate supplier terms.' },
  op_milestone_on_time: { title: 'Recover the delivery schedule', owner: 'Chief Operating Officer', action: 'Re-baseline late milestones, remove the blockers on the critical path first, and review progress weekly until delivery is back on plan.' },
  op_project_delay_risk: { title: 'Put senior oversight on delayed projects', owner: 'Chief Operating Officer', action: 'Assign an accountable senior lead to each delayed project, agree a recovery plan with dates, and escalate any project that slips again.' },
  op_sla_compliance: { title: 'Close the service-level gap', owner: 'Head of Operations', action: 'Find which services are breaching their service levels and why, add capacity or fix the process at the bottleneck, and report compliance weekly.' },
  op_throughput: { title: 'Remove delivery bottlenecks', owner: 'Head of Operations', action: 'Map where work waits longest, limit work in progress at that stage, and clear the oldest items first.' },
  cust_csat: { title: 'Fix the top causes of customer dissatisfaction', owner: 'Head of Customer Success', action: 'Group recent low-score feedback by cause, assign an owner to the three largest causes, and follow up with the affected customers.' },
  cust_nps: { title: 'Run a detractor recovery programme', owner: 'Head of Customer Success', action: 'Contact every detractor within two weeks, log the reason, and resolve the issues that are raised most often.' },
  cust_escalations: { title: 'Reduce major client escalations', owner: 'Head of Customer Success', action: 'Review each escalation for its root cause, fix repeat causes at source, and give at-risk accounts a named senior contact.' },
  cust_resolution_time: { title: 'Speed up escalation resolution', owner: 'Head of Customer Support', action: 'Set a clear ownership and hand-off rule for escalations, track time at each stage, and remove the slowest hand-off.' },
  risk_audit_score: { title: 'Close open audit findings', owner: 'Head of Compliance', action: 'List every open audit finding with an owner and a due date, clear the highest-risk findings first, and re-test controls once fixed.' },
  risk_sec_vuln: { title: 'Remediate high-risk vulnerabilities', owner: 'Head of Information Security', action: 'Patch or mitigate every open high-risk vulnerability against an agreed deadline, and verify closure with a re-scan.' },
  risk_reg_incidents: { title: 'Investigate and remediate regulatory breaches', owner: 'Head of Compliance', action: 'Complete a root-cause review for each breach, notify regulators where required, and put a preventive control in place.' },
  risk_policy_ack: { title: 'Complete outstanding policy attestations', owner: 'Head of Compliance', action: 'Send reminders to everyone who has not attested, escalate to line managers after one week, and report completion by department.' },
  strat_goal_alignment: { title: 'Realign team objectives with strategy', owner: 'Chief of Staff', action: 'Check each team\'s objectives against the strategic priorities, retire objectives that do not support them, and republish the agreed set.' },
  strat_board_action_closure: { title: 'Clear overdue board actions', owner: 'Company Secretary', action: 'Confirm an owner and a date for every open board action, close the overdue ones first, and report status at each board meeting.' },
  strat_innovation_index: { title: 'Protect capacity for innovation', owner: 'Chief Strategy Officer', action: 'Ring-fence time and budget for new initiatives, review the pipeline monthly, and move the most promising idea into delivery.' }
};
const DIM_PLAYBOOKS = {
  hr: { title: 'Agree a people recovery plan', owner: 'Head of People' },
  finance: { title: 'Agree a financial recovery plan', owner: 'Chief Financial Officer' },
  operations: { title: 'Agree a delivery recovery plan', owner: 'Chief Operating Officer' },
  customer: { title: 'Agree a customer recovery plan', owner: 'Head of Customer Success' },
  compliance: { title: 'Agree a compliance remediation plan', owner: 'Head of Compliance' },
  strategy: { title: 'Agree a strategic alignment plan', owner: 'Chief of Staff' }
};
function playbookFor(kpi) {
  if (KPI_PLAYBOOKS[kpi.id]) return KPI_PLAYBOOKS[kpi.id];
  const base = DIM_PLAYBOOKS[kpi.dimension] || { title: 'Agree a recovery plan', owner: 'Governance Lead' };
  return { title: `${base.title} for ${kpi.name}`, owner: base.owner, action: `Find the cause of the gap in ${kpi.name}, agree corrective steps with an owner and a date, and review progress monthly.` };
}

const nextQuarterId = quarterId => {
  const i = QUARTERS.findIndex(q => q.id === quarterId);
  return i >= 0 && i < QUARTERS.length - 1 ? QUARTERS[i + 1].id : null;
};
const isoDatePlus = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

/** Score gain if one measure returned to its target, holding everything else constant */
function gainIfOnTarget(quarterId, kpi, baseScore) {
  const tenant = getActiveTenant();
  const raw = (tenant && tenant.quarterlyData && tenant.quarterlyData[quarterId]) || {};
  const simulated = analyzeQuarter(quarterId, { ...raw, [kpi.id]: kpi.target });
  return simulated.ogpiScore === null ? 0 : Math.round((simulated.ogpiScore - baseScore) * 10) / 10;
}

/** The organisation's own policy document that best matches a topic, or null */
function bestPolicyFor(topic) {
  const hit = searchRAGDocuments(topic).find(d => d.matchedTerms > 0);
  return hit || null;
}

/**
 * Builds the executive narrative, the key concern and the recommendations for a quarter.
 */
export function generateAIExecutiveSummary(quarterId) {
  const tenant = getActiveTenant();
  const analysis = getComparativeAnalysis(quarterId);
  const cur = analysis.current;
  const tenantName = tenant ? tenant.name : 'Your organisation';

  if (!cur.hasData) {
    return {
      quarterId,
      hasData: false,
      tenantName,
      ogpi: null,
      qoqPct: null,
      executiveVerdict: `${tenantName} has not reported any figures for ${quarterId} yet. Upload the quarter's data to generate a summary.`,
      keyConcern: { title: 'No data for this quarter', details: 'There is nothing to assess until figures are uploaded.', dimensionId: null, score: null },
      aiInsight: { summary: 'No analysis is available without data.', anomaliesCount: 0, riskLevel: 'LOW', riskProbability: 0 },
      structuredRecommendations: []
    };
  }

  const anomalies = detectAnomalies(quarterId);
  const outlook = forecastNextQuarter(quarterId);
  const ogpi = analysis.ogpi.score;
  const qoq = analysis.ogpi.qoqDelta;

  const dims = Object.values(cur.dimensions).filter(d => d.hasData).sort((a, b) => a.score - b.score);
  const lowestDim = dims[0];
  const allKpis = Object.values(cur.kpis);
  const offTarget = allKpis.filter(k => k.status !== 'green').sort((a, b) => a.score - b.score);

  const movement = qoq === null
    ? 'This is the first quarter on record, so there is no earlier quarter to compare with.'
    : qoq <= -1 ? `That is ${one(Math.abs(qoq))} points lower than ${analysis.previousQuarterId}.`
    : qoq >= 1 ? `That is ${one(qoq)} points higher than ${analysis.previousQuarterId}.`
    : `That is level with ${analysis.previousQuarterId}.`;

  const executiveVerdict =
    `${tenantName} scored ${ogpi} out of 100 in ${quarterId} (${STATUS_WORD[cur.status]}). ${movement} ` +
    (offTarget.length
      ? `${offTarget.length} of ${allKpis.length} reported measures scored below the healthy band, and the weakest area was ${shortDim(lowestDim.name)} at ${lowestDim.score}.`
      : `All ${allKpis.length} reported measures are in the healthy band.`) +
    (cur.missingKpis.length ? ` ${cur.missingKpis.length} measures were not reported and are left out of the score.` : '');

  const worstInLowest = lowestDim.kpis.filter(k => k.status !== 'green').sort((a, b) => a.score - b.score).slice(0, 3);
  const keyConcern = offTarget.length
    ? {
        title: `${shortDim(lowestDim.name)} is the weakest area`,
        details: `${shortDim(lowestDim.name)} scored ${lowestDim.score} out of 100. ` +
          (worstInLowest.length
            ? `The measures furthest from target are ${worstInLowest.map(k => `${k.name} at ${withUnit(k.rawVal, k.unit)} (target ${withUnit(k.target, k.unit)})`).join('; ')}.`
            : 'Its measures are close to target, but it is the lowest-scoring area this quarter.'),
        dimensionId: lowestDim.dimId,
        score: lowestDim.score
      }
    : {
        title: 'Nothing needs attention',
        details: `Every reported measure is in the healthy band this quarter, though some are still short of their exact target. The lowest-scoring area is ${shortDim(lowestDim.name)} at ${lowestDim.score}.`,
        dimensionId: lowestDim.dimId,
        score: lowestDim.score
      };

  const aiInsightText =
    (anomalies.length
      ? `${anomalies.length} measure${anomalies.length === 1 ? ' is' : 's are'} clearly worse than usual or in the at-risk band, led by ${anomalies[0].kpiName}. `
      : 'No measure got unusually worse or fell into the at-risk band. ') +
    (outlook.available
      ? `If current trends continue, the overall score would be about ${outlook.projectedScore} next quarter${outlook.watch.length ? `, with ${outlook.watch.map(m => m.name).slice(0, 3).join(', ')} heading into a worse band` : ''}.`
      : 'A trend outlook needs three quarters of figures.');

  // One recommendation per off-target measure, ranked by how much the overall score would gain
  const targetQuarter = nextQuarterId(quarterId);
  const structuredRecommendations = offTarget
    .map(kpi => ({ kpi, gain: gainIfOnTarget(quarterId, kpi, ogpi) }))
    .sort((a, b) => b.gain - a.gain)
    .slice(0, 3)
    .map(({ kpi, gain }, i) => {
      const play = playbookFor(kpi);
      const dim = GOVERNANCE_DIMENSIONS.find(d => d.id === kpi.dimension);
      const policy = bestPolicyFor(`${kpi.name} ${dim ? dim.name : ''}`);
      return {
        id: `REC-${String(i + 1).padStart(3, '0')}`,
        title: play.title,
        dimension: kpi.dimension,
        kpiId: kpi.id,
        priority: kpi.status === 'red' ? 'Critical' : 'High',
        owner: play.owner,
        targetDate: isoDatePlus(45),
        policyCitation: policy ? policy.title : 'No policy document on file',
        rationale: `${kpi.name} is at ${withUnit(kpi.rawVal, kpi.unit)} against a target of ${withUnit(kpi.target, kpi.unit)}. ${play.action}`,
        projectedImpact: {
          targetQuarter,
          kpiUpdates: { [kpi.id]: kpi.target },
          ogpiImpact: gain > 0 ? `+${one(gain)} points if back on target` : 'Small effect on the overall score'
        }
      };
    });

  return {
    quarterId,
    hasData: true,
    tenantName,
    ogpi,
    qoqPct: analysis.ogpi.qoqPct,
    executiveVerdict,
    keyConcern,
    aiInsight: {
      summary: aiInsightText,
      anomaliesCount: anomalies.length,
      projectedScore: outlook.available ? outlook.projectedScore : null
    },
    structuredRecommendations
  };
}

/**
 * Keyword search over the organisation's policy documents.
 * With no query it lists every document the organisation has on file.
 */
export function searchRAGDocuments(queryText) {
  const docs = getPolicyDocuments();
  if (!queryText || queryText.trim() === '') {
    return docs.map(doc => ({ ...doc, matchScore: 1, matchedTerms: 0 }));
  }

  const STOP = new Set(['the', 'and', 'for', 'our', 'with', 'what', 'how', 'should', 'does', 'are', 'rate', 'score', 'index', 'governance']);
  const queryTokens = queryText.toLowerCase().split(/[^a-z0-9]+/).filter(t => t.length > 2 && !STOP.has(t));

  return docs.map(doc => {
    const haystack = `${doc.title} ${doc.snippet} ${doc.fullText} ${doc.category}`.toLowerCase();
    const matchedTerms = queryTokens.filter(token => haystack.includes(token)).length;
    const matchScore = queryTokens.length ? Math.round((matchedTerms / queryTokens.length) * 100) / 100 : 0;
    return { ...doc, matchScore, matchedTerms };
  }).sort((a, b) => b.matchScore - a.matchScore);
}

const TOPIC_WORDS = {
  hr: ['attrition', 'retention', 'people', 'hr', 'talent', 'staff', 'employee', 'training', 'engagement', 'diversity', 'hiring'],
  finance: ['finance', 'budget', 'cost', 'capex', 'spend', 'roi', 'financial'],
  operations: ['project', 'delay', 'delivery', 'milestone', 'sla', 'operations', 'velocity'],
  customer: ['customer', 'csat', 'nps', 'client', 'escalation', 'stakeholder'],
  compliance: ['compliance', 'audit', 'vulnerab', 'security', 'regulat', 'breach', 'risk', 'policy'],
  strategy: ['strategy', 'strategic', 'okr', 'board', 'innovation', 'goal']
};

/**
 * Built-in assistant: answers from the organisation's reported figures for the quarter.
 */
export function askAIGovernanceAssistant(question, quarterId) {
  const q = String(question || '').toLowerCase();
  const tenant = getActiveTenant();
  const tenantName = tenant ? tenant.name : 'Your organisation';
  const summary = generateAIExecutiveSummary(quarterId);
  const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const policy = bestPolicyFor(question);

  if (!summary.hasData) {
    return {
      question,
      answer: `**${tenantName}** has no figures for **${quarterId}** yet, so there is nothing to analyse. Upload the quarter's data in the Data Pipeline tab and ask again.`,
      citedDocument: null,
      quarterId,
      timestamp
    };
  }

  const cur = getComparativeAnalysis(quarterId).current;
  const topic = Object.keys(TOPIC_WORDS).find(id => TOPIC_WORDS[id].some(w => q.includes(w)));
  let answer;

  if (topic && cur.dimensions[topic] && cur.dimensions[topic].hasData) {
    const dim = cur.dimensions[topic];
    const weak = dim.kpis.filter(k => k.status !== 'green').sort((a, b) => a.score - b.score);
    answer = `In **${quarterId}**, **${shortDim(dim.name)}** scored **${dim.score}/100** (${STATUS_WORD[dim.status]}).`;
    if (weak.length) {
      answer += `\n\nNeeding attention: ${weak.slice(0, 4).map(k => `**${k.name}** at ${withUnit(k.rawVal, k.unit)} (target ${withUnit(k.target, k.unit)})`).join('; ')}.`;
      const play = playbookFor(weak[0]);
      answer += `\n\nSuggested first step for ${weak[0].name}: ${play.action}`;
    } else {
      answer += `\n\nAll ${dim.kpis.length} reported measures in this area are in the healthy band.`;
    }
  } else if (q.includes('recommend') || q.includes('what should') || q.includes('next step') || q.includes('priorit')) {
    answer = summary.structuredRecommendations.length
      ? `The highest-value actions for **${quarterId}** are:\n\n${summary.structuredRecommendations.map((r, i) => `${i + 1}. **${r.title}** (${r.owner}). ${r.projectedImpact.ogpiImpact}.`).join('\n')}`
      : `Every reported measure is in the healthy band in **${quarterId}**, so no corrective action is recommended.`;
  } else {
    answer = `${summary.executiveVerdict}\n\n**${summary.keyConcern.title}.** ${summary.keyConcern.details}\n\n${summary.aiInsight.summary}`;
  }

  answer += policy
    ? `\n\nRelevant policy on file: **${policy.title}**. ${policy.snippet}`
    : `\n\nNo policy document on file matches this question. Add your policies in the knowledge base to have them cited here.`;

  return { question, answer, citedDocument: policy, quarterId, timestamp };
}
