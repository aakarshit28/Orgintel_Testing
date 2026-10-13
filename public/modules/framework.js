/**
 * ORGINTEL - Sector-Based Governance KPI Framework Recommender & Customizer
 * Automatically generates tailored governance KPI frameworks according to sector,
 * company size, and departments, and allows real-time interactive customization.
 */

import { BASE_KPI_CATALOG, GOVERNANCE_DIMENSIONS, SECTORS, getActiveTenant, updateTenantKPIFramework } from './data.js';

// Sector-specific Governance Profiles & Priorities
export const SECTOR_GOVERNANCE_PROFILES = {
  tech: {
    sectorId: "tech",
    sectorName: "Technology & SaaS",
    primaryFocus: "Velocity, Talent Retention & Cybersecurity",
    recommendedDimensionWeights: {
      hr: 0.25,
      operations: 0.25,
      customer: 0.20,
      compliance: 0.15,
      finance: 0.10,
      strategy: 0.05
    },
    keyPriorities: [
      "Mitigating engineering & key technical talent churn (<8% target)",
      "Continuous CI/CD deployment velocity and milestone delivery (>88%)",
      "Proactive cloud security vulnerability patch management",
      "Customer CSAT and Net Promoter Score for SaaS recurring revenue"
    ],
    kpiAdjustments: {
      hr_attrition: { weight: 0.35, target: 8.0 },
      op_milestone_on_time: { weight: 0.35, target: 90.0 },
      risk_sec_vuln: { weight: 0.35, target: 0 },
      cust_csat: { weight: 0.35, target: 90.0 }
    }
  },

  fintech: {
    sectorId: "fintech",
    sectorName: "Financial Services & Banking",
    primaryFocus: "Regulatory Compliance, Capital Efficiency & Operational Resilience",
    recommendedDimensionWeights: {
      compliance: 0.30,
      finance: 0.25,
      operations: 0.20,
      customer: 0.10,
      hr: 0.10,
      strategy: 0.05
    },
    keyPriorities: [
      "Rigorous statutory and internal compliance audits (>92 target)",
      "Zero tolerance for regulatory compliance breaches",
      "Strict operational budget variance control (<2.0%)",
      "High availability SLA compliance (>99.0%) for transaction systems"
    ],
    kpiAdjustments: {
      risk_audit_score: { weight: 0.40, target: 95.0 },
      risk_reg_incidents: { weight: 0.35, target: 0 },
      fin_budget_var: { weight: 0.35, target: 2.0 },
      op_sla_compliance: { weight: 0.35, target: 99.0 }
    }
  },

  healthcare: {
    sectorId: "healthcare",
    sectorName: "Healthcare & Life Sciences",
    primaryFocus: "Patient Safety, Clinical Compliance & Staff Wellbeing",
    recommendedDimensionWeights: {
      compliance: 0.25,
      operations: 0.25,
      customer: 0.20,
      hr: 0.20,
      finance: 0.05,
      strategy: 0.05
    },
    keyPriorities: [
      "Clinical compliance and healthcare data privacy standards",
      "Healthcare staff retention and continuous credentialing hours",
      "Minimizing critical patient/client escalations and resolution time",
      "Care delivery SLA compliance and throughput"
    ],
    kpiAdjustments: {
      risk_audit_score: { weight: 0.35, target: 92.0 },
      hr_retention: { weight: 0.35, target: 94.0 },
      cust_escalations: { weight: 0.30, target: 2 },
      op_sla_compliance: { weight: 0.30, target: 96.0 }
    }
  },

  manufacturing: {
    sectorId: "manufacturing",
    sectorName: "Manufacturing & Logistics",
    primaryFocus: "Operational Throughput, Safety Standards & Capital Efficiency",
    recommendedDimensionWeights: {
      operations: 0.30,
      finance: 0.25,
      compliance: 0.20,
      hr: 0.15,
      customer: 0.05,
      strategy: 0.05
    },
    keyPriorities: [
      "On-time supply chain milestone delivery and line velocity",
      "Minimizing capital expenditure variance and asset idle time",
      "Workplace safety compliance attestation and audit score",
      "Workforce operational training and retention"
    ],
    kpiAdjustments: {
      op_milestone_on_time: { weight: 0.35, target: 92.0 },
      fin_capex_eff: { weight: 0.35, target: 90.0 },
      risk_policy_ack: { weight: 0.30, target: 99.0 }
    }
  },

  education: {
    sectorId: "education",
    sectorName: "Higher Education & Public Sector",
    primaryFocus: "Strategic Alignment, Stakeholder Governance & Policy Transparency",
    recommendedDimensionWeights: {
      strategy: 0.25,
      customer: 0.20,
      hr: 0.20,
      compliance: 0.20,
      finance: 0.10,
      operations: 0.05
    },
    keyPriorities: [
      "Institutional OKR and public charter alignment score (>88%)",
      "Faculty and student stakeholder satisfaction metrics",
      "Transparency in board action items and policy attestation",
      "Fiscal grant and public budget allocation adherence"
    ],
    kpiAdjustments: {
      strat_goal_alignment: { weight: 0.40, target: 90.0 },
      cust_csat: { weight: 0.35, target: 90.0 },
      hr_diversity: { weight: 0.25, target: 50.0 }
    }
  }
};

/**
 * Recommends tailored Governance KPI Framework based on sector and parameters
 */
export function recommendFrameworkForSector(sectorId = "tech", companySize = "", departments = []) {
  const profile = SECTOR_GOVERNANCE_PROFILES[sectorId] || SECTOR_GOVERNANCE_PROFILES.tech;
  
  // Clone base KPI catalog
  const framework = JSON.parse(JSON.stringify(BASE_KPI_CATALOG));

  // Apply sector-specific KPI adjustments
  framework.forEach(kpi => {
    kpi.enabled = true;

    // Apply adjustments if present in sector profile
    if (profile.kpiAdjustments && profile.kpiAdjustments[kpi.id]) {
      const adj = profile.kpiAdjustments[kpi.id];
      if (adj.weight !== undefined) kpi.weight = adj.weight;
      if (adj.target !== undefined) kpi.target = adj.target;
      kpi.isSectorHighlighted = true;
    } else {
      kpi.isSectorHighlighted = false;
    }

    // Adapt to company size
    if (companySize && companySize.includes("Growth")) {
      // Faster velocity tolerance
      if (kpi.id === "hr_attrition") kpi.target = Math.min(kpi.target + 1.5, 12);
    } else if (companySize && companySize.includes("Global")) {
      // Stricter compliance
      if (kpi.id === "risk_audit_score") kpi.target = Math.max(kpi.target, 92);
    }
  });

  return {
    sectorId,
    sectorName: profile.sectorName,
    primaryFocus: profile.primaryFocus,
    keyPriorities: profile.keyPriorities,
    dimensionWeights: profile.recommendedDimensionWeights,
    kpis: framework
  };
}

/**
 * Normalizes dimension weights so they sum exactly to 1.0 (100%)
 */
export function normalizeDimensionWeights(dimWeights) {
  const sum = Object.values(dimWeights).reduce((a, b) => a + b, 0);
  if (sum === 0) return dimWeights;
  const normalized = {};
  Object.keys(dimWeights).forEach(k => {
    normalized[k] = Math.round((dimWeights[k] / sum) * 100) / 100;
  });
  return normalized;
}

/**
 * Returns current KPI framework for active tenant
 */
export function getActiveTenantFramework() {
  const tenant = getActiveTenant();
  if (tenant && tenant.kpiFramework) {
    return tenant.kpiFramework;
  }
  return BASE_KPI_CATALOG;
}

/**
 * Saves customized framework to active tenant
 */
export function saveActiveTenantFramework(updatedFramework) {
  const tenant = getActiveTenant();
  if (tenant) {
    updateTenantKPIFramework(tenant.id, updatedFramework);
    return true;
  }
  return false;
}
