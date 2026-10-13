/**
 * ORGINTEL - Management Action & Closed-Loop Impact Tracker
 * Manages action lifecycles and provides Next-Quarter Verification Analytics:
 * Measures whether governance interventions in Quarter N actually improved performance in Quarter N+1.
 */

import { INITIAL_MANAGEMENT_ACTIONS, QUARTERS, GOVERNANCE_DIMENSIONS, getActiveTenant, tenantHasData, getCalendarQuarterId } from './data.js';
import { analyzeQuarter } from './analytics.js';
import { loadStorage, saveStorage, STORAGE_KEYS } from './storage.js';
import { logAuditActivity } from './auth.js';

let actionsStore = loadStorage(STORAGE_KEYS.ACTIONS, INITIAL_MANAGEMENT_ACTIONS);

/**
 * Retrieves actions for the active tenant
 */
export function getAllActions() {
  const tenant = getActiveTenant();
  const tenantId = tenant ? tenant.id : null;
  return actionsStore.filter(a => a.tenantId === tenantId);
}

/**
 * Retrieves actions for a specific quarter and active tenant
 */
export function getActionsByQuarter(quarterId) {
  const tenant = getActiveTenant();
  const tenantId = tenant ? tenant.id : null;
  return actionsStore.filter(a => a.tenantId === tenantId && a.quarter === quarterId);
}

/**
 * Creates a new management action item (e.g. converted from GenAI recommendation)
 */
export function createAction(actionData) {
  const tenant = getActiveTenant();
  if (!tenant) return null;
  // Number actions per organisation and per year so ids never collide across organisations
  const year = new Date().getFullYear();
  const prefix = `ACT-${year}-`;
  const taken = actionsStore.filter(a => a.tenantId === tenant.id && String(a.id).startsWith(prefix))
    .map(a => parseInt(String(a.id).slice(prefix.length), 10)).filter(n => !Number.isNaN(n));
  const nextNumber = (taken.length ? Math.max(...taken) : 0) + 1;

  const newAction = {
    id: `${prefix}${String(nextNumber).padStart(3, '0')}`,
    tenantId: tenant.id,
    quarter: actionData.quarter || getCalendarQuarterId(),
    dimension: actionData.dimension || 'operations',
    kpiId: actionData.kpiId || null,
    title: actionData.title,
    owner: actionData.owner || 'Unassigned',
    priority: actionData.priority || 'High',
    status: actionData.status || 'Draft',
    targetDate: actionData.targetDate || null,
    policyCitation: actionData.policyCitation || null,
    description: actionData.description || actionData.rationale || '',
    // Only a projection that was actually calculated is stored; nothing is assumed
    projectedImpact: actionData.projectedImpact || null,
    actualOutcome: actionData.actualOutcome || null,
    createdAt: new Date().toISOString()
  };

  actionsStore.unshift(newAction);
  saveStorage(STORAGE_KEYS.ACTIONS, actionsStore);
  logAuditActivity("ACTION_CREATION", `Created action ${newAction.id}: ${newAction.title}`, `Owner: ${newAction.owner}. Priority: ${newAction.priority}.`);
  return newAction;
}

/**
 * Updates action status (Draft -> Approved -> In Progress -> Completed)
 */
export function updateActionStatus(actionId, newStatus) {
  const tenant = getActiveTenant();
  const action = actionsStore.find(a => a.id === actionId && tenant && a.tenantId === tenant.id);
  if (action) {
    const oldStatus = action.status;
    action.status = newStatus;
    saveStorage(STORAGE_KEYS.ACTIONS, actionsStore);
    logAuditActivity("ACTION_STATUS_UPDATE", `Action ${action.id} status changed: ${oldStatus} to ${newStatus}`, action.title);
  }
  return action;
}

/** The next quarter after `quarterId` that the organisation has reported, or null */
export function getNextReportedQuarterId(quarterId) {
  const start = QUARTERS.findIndex(q => q.id === quarterId);
  if (start < 0) return null;
  for (let i = start + 1; i < QUARTERS.length; i++) {
    if (tenantHasData(QUARTERS[i].id)) return QUARTERS[i].id;
  }
  return null;
}

/**
 * Closed-loop check: compares a quarter with the next reported quarter, using only reported figures.
 * Measures targeted by that quarter's actions are listed first, then the measures that moved most.
 * Returns { available: false, reason } when either quarter has no data.
 */
export function measureGovernanceInterventionImpact(sourceQuarterId, targetQuarterId = null) {
  const tenant = getActiveTenant();
  const target = targetQuarterId || getNextReportedQuarterId(sourceQuarterId);
  const base = { sourceQuarterId, targetQuarterId: target, tenantName: tenant ? tenant.name : "Organisation" };

  if (!tenantHasData(sourceQuarterId)) {
    return { ...base, available: false, reason: `No figures have been reported for ${sourceQuarterId}.` };
  }
  if (!target || !tenantHasData(target)) {
    return { ...base, available: false, reason: `Results can be verified once the quarter after ${sourceQuarterId} has been uploaded.` };
  }

  const pre = analyzeQuarter(sourceQuarterId);
  const post = analyzeQuarter(target);
  const tenantActions = getAllActions().filter(a => a.quarter === sourceQuarterId);
  const startedActions = tenantActions.filter(a => a.status === 'Completed' || a.status === 'In Progress');
  const targeted = new Set(tenantActions.flatMap(a => [a.kpiId, ...Object.keys((a.projectedImpact && a.projectedImpact.kpiUpdates) || {})]).filter(Boolean));

  const fmt = (v, unit) => (unit === '%' || unit === 'x' || String(unit || '').startsWith('/')) ? `${v}${unit}` : `${v} ${unit || ''}`.trim();
  const comparisons = Object.values(pre.kpis)
    .filter(k => post.kpis[k.id])
    .map(k => {
      const after = post.kpis[k.id];
      const scoreDelta = Math.round((after.score - k.score) * 10) / 10;
      const delta = Math.round((after.rawVal - k.rawVal) * 10) / 10;
      const recovered = scoreDelta > 0;
      return {
        kpiId: k.id,
        name: k.name,
        unit: k.unit,
        beforeVal: k.rawVal,
        afterVal: after.rawVal,
        target: k.target,
        delta,
        scoreDelta,
        direction: k.direction,
        recovered,
        wasTargeted: targeted.has(k.id),
        summary: scoreDelta === 0
          ? `Unchanged at ${fmt(after.rawVal, k.unit)} (target ${fmt(k.target, k.unit)}).`
          : `${recovered ? 'Improved' : 'Worsened'} from ${fmt(k.rawVal, k.unit)} to ${fmt(after.rawVal, k.unit)} (target ${fmt(k.target, k.unit)}).`
      };
    })
    .sort((a, b) => (b.wasTargeted - a.wasTargeted) || (Math.abs(b.scoreDelta) - Math.abs(a.scoreDelta)));

  const ogpiRecoveryPoints = Math.round((post.ogpiScore - pre.ogpiScore) * 10) / 10;
  const dimensionChanges = GOVERNANCE_DIMENSIONS
    .filter(d => pre.dimensions[d.id].hasData && post.dimensions[d.id].hasData)
    .map(d => ({ id: d.id, name: d.name, before: pre.dimensions[d.id].score, after: post.dimensions[d.id].score, delta: Math.round((post.dimensions[d.id].score - pre.dimensions[d.id].score) * 10) / 10 }));

  return {
    ...base,
    available: true,
    preInterventionOgpi: pre.ogpiScore,
    postInterventionOgpi: post.ogpiScore,
    preStatus: pre.status,
    postStatus: post.status,
    ogpiRecoveryPoints,
    isImproved: ogpiRecoveryPoints > 0,
    interventionEfficacy: ogpiRecoveryPoints > 0 ? "IMPROVED" : ogpiRecoveryPoints < 0 ? "DECLINED" : "UNCHANGED",
    actionsTrackedCount: tenantActions.length,
    actionsCompletedCount: startedActions.length,
    keyMetricComparisons: comparisons.slice(0, 4),
    improvedCount: comparisons.filter(c => c.scoreDelta > 0).length,
    worsenedCount: comparisons.filter(c => c.scoreDelta < 0).length,
    dimensionChanges,
    governanceROI: null
  };
}
