/**
 * ORGINTEL - Multi-Tenant AI Governance Data Foundation
 * Supports multi-tenant organization accounts, sector profiles,
 * quarterly operational datasets, and RAG policy documents.
 */

import { SECTORS, GOVERNANCE_DIMENSIONS, BASE_KPI_CATALOG } from './shared.mjs';
export { SECTORS, GOVERNANCE_DIMENSIONS, BASE_KPI_CATALOG };

export const PROJECT_METADATA = {
  id: "ORGINTEL",
  name: "ORGINTEL",
  tagline: "Multi-Tenant AI-Powered Organizational Governance Platform",
  assessment: "Quarterly Closed-Loop Governance Assessment",
  cadence: "Quarterly Assessment (Q1 - Q4 Cadence)",
  footer: "ORGINTEL • Multi-Tenant AI Governance Platform • Closed-Loop ML & GenAI Intelligence"
};

// Available Sectors
// SECTORS now lives in shared.mjs so the server scores with exactly the same definitions

// Available Company Sizes
export const COMPANY_SIZES = [
  "Growth (50 - 250 employees)",
  "Mid-Market (251 - 1,000 employees)",
  "Enterprise (1,001 - 5,000 employees)",
  "Global Enterprise (5,000+ employees)"
];

// Available Standard Departments
export const AVAILABLE_DEPARTMENTS = [
  "Engineering & Technology",
  "People & HR Operations",
  "Finance & Accounting",
  "Operations & Delivery",
  "Customer Success & Support",
  "Risk, Legal & Compliance",
  "Executive Leadership & Strategy"
];

// Available User Roles for pair workflow
export const USER_ROLES = [
  { id: "hr_manager", name: "HR Manager", icon: "user-tie" },
  { id: "analyst", name: "Business Analyst", icon: "chart-pie" },
  { id: "cgo", name: "Chief Governance Officer", icon: "shield-halved" },
  { id: "auditor", name: "Compliance Auditor", icon: "clipboard-check" }
];

// Standard Governance Dimensions
// GOVERNANCE_DIMENSIONS now lives in shared.mjs so the server scores with exactly the same definitions

// Quarters definitions (3-year timeline)
export const QUARTERS = [
  { id: "2024-Q1", label: "2024 Q1 (Jan-Mar)", year: 2024, q: 1, isBaseline: true },
  { id: "2024-Q2", label: "2024 Q2 (Apr-Jun)", year: 2024, q: 2 },
  { id: "2024-Q3", label: "2024 Q3 (Jul-Sep)", year: 2024, q: 3 },
  { id: "2024-Q4", label: "2024 Q4 (Oct-Dec)", year: 2024, q: 4 },
  { id: "2025-Q1", label: "2025 Q1 (Jan-Mar)", year: 2025, q: 1 },
  { id: "2025-Q2", label: "2025 Q2 (Apr-Jun)", year: 2025, q: 2 },
  { id: "2025-Q3", label: "2025 Q3 (Jul-Sep)", year: 2025, q: 3 },
  { id: "2025-Q4", label: "2025 Q4 (Oct-Dec)", year: 2025, q: 4 },
  { id: "2026-Q1", label: "2026 Q1 (Jan-Mar)", year: 2026, q: 1 },
  { id: "2026-Q2", label: "2026 Q2 (Apr-Jun)", year: 2026, q: 2, isCurrentDefault: true, event: "Attrition Spike & Project Risk" },
  { id: "2026-Q3", label: "2026 Q3 (Jul-Sep)", year: 2026, q: 3, isImpactTarget: true, event: "Post-Intervention Verification" },
  { id: "2026-Q4", label: "2026 Q4 (Oct-Dec)", year: 2026, q: 4 }
];

// Keep the calendar open-ended: add every quarter up to the end of next year
(function extendQuarters() {
  const MONTHS = ["Jan-Mar", "Apr-Jun", "Jul-Sep", "Oct-Dec"];
  const lastYear = new Date().getFullYear() + 1;
  for (let year = 2027; year <= lastYear; year++) {
    for (let q = 1; q <= 4; q++) {
      QUARTERS.push({ id: `${year}-Q${q}`, label: `${year} Q${q} (${MONTHS[q - 1]})`, year, q });
    }
  }
})();

/** The quarter the calendar is in today, clamped to the quarters the app knows about */
export function getCalendarQuarterId() {
  const now = new Date();
  const id = `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
  return QUARTERS.some(q => q.id === id) ? id : QUARTERS[QUARTERS.length - 1].id;
}

// Base Master KPI catalog
// BASE_KPI_CATALOG now lives in shared.mjs so the server scores with exactly the same definitions

// Re-export KPI_MASTER as reference to BASE_KPI_CATALOG
export const KPI_MASTER = BASE_KPI_CATALOG;

// Multi-Tenant Store with realistic default organizations
export const INITIAL_TENANTS = [
  {
    id: "org-cloudscale",
    name: "CloudScale Technologies",
    sector: "tech",
    sectorName: "Technology & SaaS",
    companySize: "Mid-Market (251 - 1,000 employees)",
    creatorRole: "HR Manager",
    creatorName: "Sarah Jenkins, VP People & Talent",
    createdQuarter: "2024-Q1",
    departments: ["Engineering & Technology", "People & HR Operations", "Finance & Accounting", "Operations & Delivery", "Customer Success & Support"],
    kpiFramework: JSON.parse(JSON.stringify(BASE_KPI_CATALOG)),
    quarterlyData: {
      "2024-Q1": { hr_attrition: 7.5, hr_retention: 94.0, hr_training: 22.0, hr_satisfaction: 84.0, hr_diversity: 42.0, fin_budget_var: 1.8, fin_capex_eff: 89.0, fin_roi: 2.9, fin_cost_per_hire: 2.2, op_milestone_on_time: 90.0, op_project_delay_risk: 1, op_sla_compliance: 96.0, op_throughput: 88.0, cust_csat: 90.0, cust_nps: 58, cust_escalations: 2, cust_resolution_time: 10.5, risk_audit_score: 92.0, risk_sec_vuln: 1, risk_reg_incidents: 0, risk_policy_ack: 99.0, strat_goal_alignment: 88.0, strat_board_action_closure: 92.0, strat_innovation_index: 81.0 },
      "2024-Q2": { hr_attrition: 7.8, hr_retention: 93.5, hr_training: 23.5, hr_satisfaction: 83.5, hr_diversity: 43.0, fin_budget_var: 2.1, fin_capex_eff: 88.5, fin_roi: 2.85, fin_cost_per_hire: 2.4, op_milestone_on_time: 89.0, op_project_delay_risk: 2, op_sla_compliance: 95.5, op_throughput: 87.0, cust_csat: 89.0, cust_nps: 56, cust_escalations: 3, cust_resolution_time: 11.0, risk_audit_score: 91.5, risk_sec_vuln: 2, risk_reg_incidents: 0, risk_policy_ack: 98.5, strat_goal_alignment: 87.0, strat_board_action_closure: 91.0, strat_innovation_index: 82.0 },
      "2024-Q3": { hr_attrition: 8.0, hr_retention: 92.8, hr_training: 24.0, hr_satisfaction: 82.0, hr_diversity: 43.5, fin_budget_var: 2.3, fin_capex_eff: 87.0, fin_roi: 2.8, fin_cost_per_hire: 2.6, op_milestone_on_time: 88.0, op_project_delay_risk: 2, op_sla_compliance: 95.0, op_throughput: 86.0, cust_csat: 88.5, cust_nps: 55, cust_escalations: 3, cust_resolution_time: 11.8, risk_audit_score: 90.0, risk_sec_vuln: 1, risk_reg_incidents: 0, risk_policy_ack: 98.0, strat_goal_alignment: 86.0, strat_board_action_closure: 89.0, strat_innovation_index: 80.0 },
      "2024-Q4": { hr_attrition: 8.1, hr_retention: 92.0, hr_training: 25.0, hr_satisfaction: 83.0, hr_diversity: 44.0, fin_budget_var: 2.0, fin_capex_eff: 89.5, fin_roi: 2.95, fin_cost_per_hire: 2.5, op_milestone_on_time: 89.5, op_project_delay_risk: 1, op_sla_compliance: 96.2, op_throughput: 88.5, cust_csat: 90.5, cust_nps: 59, cust_escalations: 2, cust_resolution_time: 10.2, risk_audit_score: 93.0, risk_sec_vuln: 0, risk_reg_incidents: 0, risk_policy_ack: 99.2, strat_goal_alignment: 88.5, strat_board_action_closure: 93.0, strat_innovation_index: 83.0 },
      "2025-Q1": { hr_attrition: 7.9, hr_retention: 93.0, hr_training: 26.0, hr_satisfaction: 84.5, hr_diversity: 44.5, fin_budget_var: 1.9, fin_capex_eff: 89.0, fin_roi: 2.9, fin_cost_per_hire: 2.3, op_milestone_on_time: 89.0, op_project_delay_risk: 2, op_sla_compliance: 96.0, op_throughput: 87.5, cust_csat: 89.5, cust_nps: 57, cust_escalations: 2, cust_resolution_time: 10.5, risk_audit_score: 93.0, risk_sec_vuln: 1, risk_reg_incidents: 0, risk_policy_ack: 99.0, strat_goal_alignment: 88.0, strat_board_action_closure: 92.0, strat_innovation_index: 84.0 },
      "2025-Q2": { hr_attrition: 8.3, hr_retention: 91.5, hr_training: 24.5, hr_satisfaction: 81.5, hr_diversity: 45.0, fin_budget_var: 2.4, fin_capex_eff: 88.0, fin_roi: 2.8, fin_cost_per_hire: 2.8, op_milestone_on_time: 87.5, op_project_delay_risk: 3, op_sla_compliance: 94.0, op_throughput: 85.0, cust_csat: 87.5, cust_nps: 52, cust_escalations: 4, cust_resolution_time: 13.0, risk_audit_score: 89.0, risk_sec_vuln: 3, risk_reg_incidents: 0, risk_policy_ack: 97.5, strat_goal_alignment: 84.5, strat_board_action_closure: 88.0, strat_innovation_index: 79.0 },
      "2025-Q3": { hr_attrition: 8.5, hr_retention: 91.0, hr_training: 25.0, hr_satisfaction: 82.0, hr_diversity: 45.2, fin_budget_var: 2.2, fin_capex_eff: 88.5, fin_roi: 2.85, fin_cost_per_hire: 2.7, op_milestone_on_time: 88.0, op_project_delay_risk: 2, op_sla_compliance: 95.0, op_throughput: 86.5, cust_csat: 88.0, cust_nps: 54, cust_escalations: 3, cust_resolution_time: 12.0, risk_audit_score: 90.5, risk_sec_vuln: 2, risk_reg_incidents: 0, risk_policy_ack: 98.0, strat_goal_alignment: 86.0, strat_board_action_closure: 90.0, strat_innovation_index: 81.0 },
      "2025-Q4": { hr_attrition: 8.2, hr_retention: 92.5, hr_training: 27.0, hr_satisfaction: 84.0, hr_diversity: 45.8, fin_budget_var: 1.7, fin_capex_eff: 91.0, fin_roi: 3.1, fin_cost_per_hire: 2.0, op_milestone_on_time: 92.0, op_project_delay_risk: 1, op_sla_compliance: 97.5, op_throughput: 90.0, cust_csat: 92.0, cust_nps: 63, cust_escalations: 1, cust_resolution_time: 9.2, risk_audit_score: 95.0, risk_sec_vuln: 0, risk_reg_incidents: 0, risk_policy_ack: 99.8, strat_goal_alignment: 91.0, strat_board_action_closure: 95.0, strat_innovation_index: 86.0 },
      "2026-Q1": { hr_attrition: 8.2, hr_retention: 92.0, hr_training: 26.5, hr_satisfaction: 83.0, hr_diversity: 46.0, fin_budget_var: 1.9, fin_capex_eff: 89.5, fin_roi: 2.9, fin_cost_per_hire: 2.3, op_milestone_on_time: 89.0, op_project_delay_risk: 2, op_sla_compliance: 96.0, op_throughput: 87.5, cust_csat: 89.5, cust_nps: 57, cust_escalations: 2, cust_resolution_time: 10.5, risk_audit_score: 93.0, risk_sec_vuln: 1, risk_reg_incidents: 0, risk_policy_ack: 99.0, strat_goal_alignment: 88.0, strat_board_action_closure: 92.0, strat_innovation_index: 84.0 },
      // 2026-Q2 Operational crisis point (Slide 4 example match)
      "2026-Q2": { hr_attrition: 13.4, hr_retention: 78.5, hr_training: 14.0, hr_satisfaction: 66.0, hr_diversity: 46.2, fin_budget_var: 4.8, fin_capex_eff: 79.0, fin_roi: 2.1, fin_cost_per_hire: 6.5, op_milestone_on_time: 74.0, op_project_delay_risk: 7, op_sla_compliance: 88.0, op_throughput: 72.0, cust_csat: 81.0, cust_nps: 38, cust_escalations: 8, cust_resolution_time: 21.5, risk_audit_score: 83.0, risk_sec_vuln: 6, risk_reg_incidents: 1, risk_policy_ack: 94.0, strat_goal_alignment: 78.0, strat_board_action_closure: 81.0, strat_innovation_index: 73.0 },
      // 2026-Q3 Verification quarter (Post-Intervention Result)
      "2026-Q3": { hr_attrition: 8.4, hr_retention: 91.5, hr_training: 25.0, hr_satisfaction: 82.5, hr_diversity: 47.0, fin_budget_var: 2.1, fin_capex_eff: 88.5, fin_roi: 2.85, fin_cost_per_hire: 2.5, op_milestone_on_time: 88.5, op_project_delay_risk: 2, op_sla_compliance: 95.5, op_throughput: 86.0, cust_csat: 89.0, cust_nps: 56, cust_escalations: 2, cust_resolution_time: 11.0, risk_audit_score: 92.5, risk_sec_vuln: 1, risk_reg_incidents: 0, risk_policy_ack: 98.8, strat_goal_alignment: 87.0, strat_board_action_closure: 91.0, strat_innovation_index: 82.0 },
      "2026-Q4": { hr_attrition: 7.9, hr_retention: 93.0, hr_training: 26.0, hr_satisfaction: 84.0, hr_diversity: 47.5, fin_budget_var: 1.8, fin_capex_eff: 90.0, fin_roi: 3.0, fin_cost_per_hire: 2.1, op_milestone_on_time: 90.0, op_project_delay_risk: 1, op_sla_compliance: 96.8, op_throughput: 89.0, cust_csat: 91.0, cust_nps: 61, cust_escalations: 2, cust_resolution_time: 9.8, risk_audit_score: 94.0, risk_sec_vuln: 0, risk_reg_incidents: 0, risk_policy_ack: 99.5, strat_goal_alignment: 89.5, strat_board_action_closure: 94.0, strat_innovation_index: 85.0 }
    }
  },
  {
    id: "org-apex",
    name: "Apex Global FinTech Corp",
    sector: "fintech",
    sectorName: "Financial Services & Banking",
    companySize: "Enterprise (1,001 - 5,000 employees)",
    creatorRole: "Business Analyst",
    creatorName: "Marcus Vance, Lead Governance Analyst",
    createdQuarter: "2024-Q1",
    departments: ["Finance & Accounting", "Risk, Legal & Compliance", "Engineering & Technology", "People & HR Operations", "Executive Leadership & Strategy"],
    kpiFramework: JSON.parse(JSON.stringify(BASE_KPI_CATALOG)),
    quarterlyData: {
      "2026-Q1": { hr_attrition: 6.8, hr_retention: 94.2, hr_training: 30.0, hr_satisfaction: 86.0, hr_diversity: 44.0, fin_budget_var: 1.2, fin_capex_eff: 92.0, fin_roi: 3.4, fin_cost_per_hire: 1.8, op_milestone_on_time: 91.0, op_project_delay_risk: 1, op_sla_compliance: 98.2, op_throughput: 90.0, cust_csat: 92.5, cust_nps: 64, cust_escalations: 1, cust_resolution_time: 8.5, risk_audit_score: 96.0, risk_sec_vuln: 0, risk_reg_incidents: 0, risk_policy_ack: 99.8, strat_goal_alignment: 92.0, strat_board_action_closure: 95.0, strat_innovation_index: 85.0 },
      "2026-Q2": { hr_attrition: 11.8, hr_retention: 81.0, hr_training: 18.0, hr_satisfaction: 71.0, hr_diversity: 44.5, fin_budget_var: 3.8, fin_capex_eff: 82.0, fin_roi: 2.3, fin_cost_per_hire: 5.2, op_milestone_on_time: 78.0, op_project_delay_risk: 5, op_sla_compliance: 90.0, op_throughput: 76.0, cust_csat: 83.5, cust_nps: 42, cust_escalations: 6, cust_resolution_time: 18.0, risk_audit_score: 86.0, risk_sec_vuln: 4, risk_reg_incidents: 1, risk_policy_ack: 95.5, strat_goal_alignment: 80.0, strat_board_action_closure: 83.0, strat_innovation_index: 75.0 },
      "2026-Q3": { hr_attrition: 7.2, hr_retention: 93.0, hr_training: 28.0, hr_satisfaction: 84.0, hr_diversity: 45.0, fin_budget_var: 1.5, fin_capex_eff: 90.0, fin_roi: 3.1, fin_cost_per_hire: 2.2, op_milestone_on_time: 90.0, op_project_delay_risk: 2, op_sla_compliance: 97.0, op_throughput: 88.0, cust_csat: 91.0, cust_nps: 60, cust_escalations: 2, cust_resolution_time: 9.5, risk_audit_score: 94.5, risk_sec_vuln: 1, risk_reg_incidents: 0, risk_policy_ack: 99.2, strat_goal_alignment: 90.0, strat_board_action_closure: 93.0, strat_innovation_index: 83.0 }
    }
  },
  {
    id: "org-nova",
    name: "NovaHealth Systems",
    sector: "healthcare",
    sectorName: "Healthcare & Life Sciences",
    companySize: "Enterprise (1,001 - 5,000 employees)",
    creatorRole: "Chief Governance Officer",
    creatorName: "Dr. Elena Rostova, VP Clinical Governance",
    createdQuarter: "2024-Q1",
    departments: ["Operations & Delivery", "Risk, Legal & Compliance", "People & HR Operations", "Customer Success & Support", "Finance & Accounting"],
    kpiFramework: JSON.parse(JSON.stringify(BASE_KPI_CATALOG)),
    quarterlyData: {
      "2026-Q1": { hr_attrition: 9.0, hr_retention: 91.0, hr_training: 26.0, hr_satisfaction: 82.0, hr_diversity: 48.0, fin_budget_var: 2.0, fin_capex_eff: 88.0, fin_roi: 2.7, fin_cost_per_hire: 2.8, op_milestone_on_time: 89.0, op_project_delay_risk: 2, op_sla_compliance: 96.5, op_throughput: 86.0, cust_csat: 89.0, cust_nps: 54, cust_escalations: 3, cust_resolution_time: 11.0, risk_audit_score: 94.0, risk_sec_vuln: 1, risk_reg_incidents: 0, risk_policy_ack: 99.0, strat_goal_alignment: 87.0, strat_board_action_closure: 91.0, strat_innovation_index: 79.0 },
      "2026-Q2": { hr_attrition: 14.2, hr_retention: 76.0, hr_training: 15.0, hr_satisfaction: 64.0, hr_diversity: 48.2, fin_budget_var: 4.5, fin_capex_eff: 78.0, fin_roi: 2.0, fin_cost_per_hire: 6.8, op_milestone_on_time: 73.0, op_project_delay_risk: 8, op_sla_compliance: 86.0, op_throughput: 70.0, cust_csat: 79.0, cust_nps: 34, cust_escalations: 9, cust_resolution_time: 24.0, risk_audit_score: 81.0, risk_sec_vuln: 5, risk_reg_incidents: 2, risk_policy_ack: 93.0, strat_goal_alignment: 76.0, strat_board_action_closure: 79.0, strat_innovation_index: 71.0 },
      "2026-Q3": { hr_attrition: 8.8, hr_retention: 91.0, hr_training: 25.5, hr_satisfaction: 82.0, hr_diversity: 49.0, fin_budget_var: 2.3, fin_capex_eff: 87.5, fin_roi: 2.7, fin_cost_per_hire: 2.9, op_milestone_on_time: 88.0, op_project_delay_risk: 2, op_sla_compliance: 95.0, op_throughput: 85.0, cust_csat: 88.0, cust_nps: 53, cust_escalations: 3, cust_resolution_time: 12.0, risk_audit_score: 93.0, risk_sec_vuln: 1, risk_reg_incidents: 0, risk_policy_ack: 98.5, strat_goal_alignment: 86.5, strat_board_action_closure: 90.0, strat_innovation_index: 80.0 }
    }
  }
];

import { loadStorage, saveStorage, STORAGE_KEYS } from './storage.js';

// Demo organisations ship with sample history. Everything else starts empty and is filled by its own uploads.
INITIAL_TENANTS.forEach(t => { t.isDemo = true; });

// Active State Management
let tenantsState = loadStorage(STORAGE_KEYS.TENANTS, INITIAL_TENANTS);
let activeTenantId = loadStorage(STORAGE_KEYS.ACTIVE_TENANT, null);
let activeUserRoleId = "cgo";

export function getAllTenants() {
  return tenantsState;
}

/** Organisations a given account may open: its own, or the demo set for demo accounts */
export function getVisibleTenants(user) {
  if (!user) return [];
  const ids = new Set([user.tenantId, ...(user.tenantIds || [])].filter(Boolean));
  return tenantsState.filter(t =>
    ids.has(t.id) || t.ownerUserId === user.id || (user.isDemo && t.isDemo && !t.ownerUserId)
  );
}

export function getActiveTenant() {
  return tenantsState.find(t => t.id === activeTenantId) || null;
}

export function setActiveTenant(tenantId) {
  const found = tenantsState.find(t => t.id === tenantId);
  if (found) {
    activeTenantId = tenantId;
    saveStorage(STORAGE_KEYS.ACTIVE_TENANT, activeTenantId);
    return found;
  }
  return getActiveTenant();
}

export function clearActiveTenant() {
  activeTenantId = null;
  saveStorage(STORAGE_KEYS.ACTIVE_TENANT, null);
}

export function isDemoTenant(tenant = getActiveTenant()) {
  return !!(tenant && tenant.isDemo);
}

/** True when the organisation has uploaded at least one value for that quarter */
export function tenantHasData(quarterId, tenant = getActiveTenant()) {
  const row = tenant && tenant.quarterlyData && tenant.quarterlyData[quarterId];
  return !!row && Object.keys(row).length > 0;
}

/** Quarter ids with data for the organisation, oldest first */
export function getReportedQuarterIds(tenant = getActiveTenant()) {
  return QUARTERS.map(q => q.id).filter(id => tenantHasData(id, tenant));
}

/** Where to land when an organisation is opened: its latest reported quarter, else today's quarter */
export function getDefaultQuarterId(tenant = getActiveTenant()) {
  if (tenant && tenant.isDemo && tenantHasData("2026-Q2", tenant)) return "2026-Q2";
  const reported = getReportedQuarterIds(tenant);
  return reported.length ? reported[reported.length - 1] : getCalendarQuarterId();
}

export function getActiveRole() {
  return USER_ROLES.find(r => r.id === activeUserRoleId) || USER_ROLES[0];
}

export function setActiveRole(roleId) {
  const found = USER_ROLES.find(r => r.id === roleId);
  if (found) {
    activeUserRoleId = roleId;
    return found;
  }
  return getActiveRole();
}

export function createOrganizationAccount(orgData) {
  const sectorObj = SECTORS.find(s => s.id === orgData.sector) || SECTORS[0];
  const newTenantId = `org-${orgData.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Date.now().toString().slice(-4)}`;

  // Every organisation gets its own copy of the KPI catalogue to customise
  const kpiFramework = JSON.parse(JSON.stringify(BASE_KPI_CATALOG));

  // A new organisation has no figures until it uploads them.
  // "sample" is an explicit opt-in that creates a sandbox filled with the demo history.
  const isSample = orgData.seedType === "sample";
  const quarterlyData = isSample ? JSON.parse(JSON.stringify(INITIAL_TENANTS[0].quarterlyData)) : {};

  const newTenant = {
    id: newTenantId,
    name: orgData.name,
    sector: orgData.sector,
    sectorName: sectorObj.name,
    companySize: orgData.companySize,
    creatorRole: orgData.creatorRole || "Chief Governance Officer",
    creatorName: orgData.creatorName || "Platform User",
    ownerUserId: orgData.ownerUserId || null,
    isDemo: isSample,
    createdQuarter: getCalendarQuarterId(),
    createdAt: new Date().toISOString(),
    departments: orgData.departments || AVAILABLE_DEPARTMENTS.slice(0, 4),
    kpiFramework,
    quarterlyData,
    policyDocs: []
  };

  tenantsState.unshift(newTenant);
  activeTenantId = newTenantId;
  saveStorage(STORAGE_KEYS.TENANTS, tenantsState);
  saveStorage(STORAGE_KEYS.ACTIVE_TENANT, activeTenantId);
  return newTenant;
}

export function updateTenantKPIFramework(tenantId, updatedFramework) {
  const tenant = tenantsState.find(t => t.id === tenantId);
  if (tenant) {
    tenant.kpiFramework = updatedFramework;
    saveStorage(STORAGE_KEYS.TENANTS, tenantsState);
  }
}

export function ingestQuarterlyData(tenantId, quarterId, kpiDataMap) {
  const tenant = tenantsState.find(t => t.id === tenantId);
  if (tenant) {
    if (!tenant.quarterlyData) tenant.quarterlyData = {};
    tenant.quarterlyData[quarterId] = {
      ...(tenant.quarterlyData[quarterId] || {}),
      ...kpiDataMap
    };
    saveStorage(STORAGE_KEYS.TENANTS, tenantsState);
    return tenant.quarterlyData[quarterId];
  }
  return null;
}

/** Removes one quarter's figures from an organisation */
export function removeQuarterlyData(tenantId, quarterId) {
  const tenant = tenantsState.find(t => t.id === tenantId);
  if (tenant && tenant.quarterlyData && tenant.quarterlyData[quarterId]) {
    delete tenant.quarterlyData[quarterId];
    saveStorage(STORAGE_KEYS.TENANTS, tenantsState);
    return true;
  }
  return false;
}

// Quarterly KPI data for the active organisation only. A quarter with no upload is an empty object.
export const QUARTERLY_KPI_DATA = new Proxy({}, {
  get(target, prop) {
    const active = getActiveTenant();
    if (active && active.quarterlyData && active.quarterlyData[prop]) {
      return active.quarterlyData[prop];
    }
    return {};
  }
});

// Institutional Governance RAG Documents Knowledge Base
export const RAG_DOCUMENTS = [
  {
    id: "GOV-DOC-001",
    title: "Institutional Governance & Performance Charter v4.2",
    category: "Framework",
    sector: "All Sectors",
    snippet: "The Overall Governance Performance Index (OGPI) is evaluated quarterly across 6 core dimensions. Thresholds below 70 in any dimension require mandatory Executive Committee intervention within 14 business days.",
    fullText: "ORGINTEL Institutional Governance Charter mandating quarterly OGPI scoring, multi-tier RBAC, statistical checks for unusual movements, and mandatory closed-loop management action tracking. Any dimension dropping below 70 score triggers high workforce/operational risk alerts."
  },
  {
    id: "GOV-DOC-002",
    title: "HR & Talent Retention Mitigation Policy (SOP-HR-08)",
    category: "Policy",
    sector: "Technology & SaaS",
    snippet: "When employee attrition exceeds 10% in a single quarter, management must deploy retention bonuses, workload rebalancing, and skill alignment programs to safeguard project delivery timelines.",
    fullText: "Standard Operating Procedure HR-08: Addressing talent attrition spikes (>10%). Recommended remediation actions include market-rate compensation benchmarking, technical upskilling investment (>24 hrs/emp), and operational workload reassignment to prevent key project delays."
  },
  {
    id: "GOV-DOC-003",
    title: "Project Risk Management & Delay Escalation Protocol",
    category: "Operations",
    sector: "Technology & SaaS",
    snippet: "Projects more than two milestones behind plan must submit revised milestone burn-downs and reallocate senior engineering oversight within 7 days.",
    fullText: "Project Delivery Protocol: ML models evaluate on-time delivery rates, staffing adequacy, and dependency risk. High-risk project counts greater than 3 trigger mandatory board review and quarterly resource buffer allocation."
  },
  {
    id: "GOV-DOC-004",
    title: "Regulatory Compliance & Audit Threshold Policy",
    category: "Compliance",
    sector: "Financial Services & Banking",
    snippet: "Zero tolerance for unmitigated high-severity security vulnerabilities (>30 days). Compliance audit scores must maintain a minimum 90/100 threshold institutional target.",
    fullText: "Compliance Standard: Regulatory incidents must be reported immediately. Security vulnerabilities must be patched within 14 days. Policy attestation by employees must exceed 95% quarterly."
  },
  {
    id: "GOV-DOC-005",
    title: "Clinical & Operational Governance Quality Standard",
    category: "Healthcare",
    sector: "Healthcare & Life Sciences",
    snippet: "Clinical staffing retention and SLA response times directly correlate with patient safety ratings. Patient escalations exceeding 5 per quarter mandate a root-cause audit.",
    fullText: "Healthcare Governance Quality Standard: Mandates staffing adequacy, continuous training compliance (>30 hrs/quarter), and patient satisfaction indices exceeding 85%."
  }
];

// Initial Management Actions Repository
export const INITIAL_MANAGEMENT_ACTIONS = [
  {
    id: "ACT-2026-001",
    quarter: "2026-Q2",
    tenantId: "org-cloudscale",
    dimension: "hr",
    title: "Emergency Talent Retention & Compensation Benchmarking Plan",
    owner: "Sarah Jenkins, VP People & Talent",
    creatorRole: "HR Manager",
    priority: "High",
    status: "Completed",
    targetDate: "2026-07-15",
    description: "Address Q2 attrition surge (8.2% -> 13.4%) by conducting salary benchmarking, rebalancing workload on critical projects, and boosting retention packages.",
    projectedImpact: {
      targetQuarter: "2026-Q3",
      kpiUpdates: {
        hr_attrition: 8.4,
        hr_retention: 91.5,
        hr_satisfaction: 82.5,
        op_milestone_on_time: 88.5,
        op_project_delay_risk: 2
      },
      ogpiImpact: "+7.8 points recovery"
    },
    actualOutcome: {
      verifiedQuarter: "2026-Q3",
      baselineOgpi: 74.2,
      actualOgpi: 82.0,
      gain: "+7.8 pts",
      status: "Intervention Successful",
      evidence: "Attrition contained from 13.4% down to 8.4%. Key project delays reduced from 7 to 2."
    }
  },
  {
    id: "ACT-2026-002",
    quarter: "2026-Q2",
    tenantId: "org-cloudscale",
    dimension: "operations",
    title: "Senior Technical Oversight for High-Risk Delayed Projects",
    owner: "Marcus Vance, Lead Governance Analyst",
    creatorRole: "Business Analyst",
    priority: "Critical",
    status: "Completed",
    targetDate: "2026-07-30",
    description: "Reallocate senior architects and project leads to the 7 delayed projects identified as behind schedule to prevent SLA breaches.",
    projectedImpact: {
      targetQuarter: "2026-Q3",
      kpiUpdates: {
        op_milestone_on_time: 88.5,
        op_project_delay_risk: 2,
        cust_csat: 89.0
      },
      ogpiImpact: "+4.5 points recovery"
    },
    actualOutcome: {
      verifiedQuarter: "2026-Q3",
      baselineOgpi: 74.2,
      actualOgpi: 82.0,
      gain: "+4.5 pts",
      status: "Intervention Successful",
      evidence: "On-time milestone delivery rose from 74.0% to 88.5%. Major client escalations dropped to 2."
    }
  }
];


/**
 * Policy documents the assistant may cite for the active organisation.
 * Demo organisations use the bundled sample library; everyone else uses only what they have added.
 */
export function getPolicyDocuments(tenant = getActiveTenant()) {
  if (!tenant) return [];
  const own = tenant.policyDocs || [];
  return tenant.isDemo ? [...own, ...RAG_DOCUMENTS] : own;
}

export function addPolicyDocument(doc, tenant = getActiveTenant()) {
  if (!tenant) return null;
  if (!tenant.policyDocs) tenant.policyDocs = [];
  const text = String(doc.text || '').trim();
  const entry = {
    id: `DOC-${String(tenant.policyDocs.length + 1).padStart(3, '0')}`,
    title: String(doc.title || 'Untitled policy').trim(),
    category: doc.category || 'Policy',
    sector: tenant.sectorName,
    snippet: text.length > 220 ? `${text.slice(0, 220).trim()}…` : text,
    fullText: text,
    addedAt: new Date().toISOString()
  };
  tenant.policyDocs.unshift(entry);
  saveStorage(STORAGE_KEYS.TENANTS, tenantsState);
  return entry;
}

export function removePolicyDocument(docId, tenant = getActiveTenant()) {
  if (!tenant || !tenant.policyDocs) return false;
  const before = tenant.policyDocs.length;
  tenant.policyDocs = tenant.policyDocs.filter(d => d.id !== docId);
  saveStorage(STORAGE_KEYS.TENANTS, tenantsState);
  return tenant.policyDocs.length < before;
}
