/**
 * ORGINTEL - UI Components & Custom Visual Workspace
 * Modern Executive Glassmorphism Interfaces, Chart.js Visualizations,
 * Multi-Tenant Organization Switcher, Sector KPI Framework Customizer,
 * Data Pipeline File Uploader, and Closed-Loop Impact Tracker.
 */

import { PROJECT_METADATA, GOVERNANCE_DIMENSIONS, BASE_KPI_CATALOG, QUARTERS, SECTORS, COMPANY_SIZES, AVAILABLE_DEPARTMENTS, USER_ROLES, getAllTenants, getVisibleTenants, tenantHasData, getReportedQuarterIds, isDemoTenant, getPolicyDocuments, addPolicyDocument, removePolicyDocument, removeQuarterlyData, getActiveTenant, setActiveTenant, getActiveRole, setActiveRole, createOrganizationAccount } from './data.js';
import { getComparativeAnalysis, getOgpiTrendSeries, analyzeQuarter } from './analytics.js';
import { detectAnomalies, explainScoreChange, forecastNextQuarter, simulateScenario, MIN_HISTORY_FOR_STATS } from './ml_engine.js';
import { shortDimension, formatValue, STATUS_WORD } from './shared.mjs';
import { generateAIExecutiveSummary, searchRAGDocuments, askAIGovernanceAssistant } from './ai_rag.js';
import { getAllActions, createAction, updateActionStatus, measureGovernanceInterventionImpact } from './action_tracker.js';
import { recommendFrameworkForSector, saveActiveTenantFramework } from './framework.js';
import { SAMPLE_Q2_SPREADSHEET_CSV, SAMPLE_Q2_PDF_TEXT_REPORT, getSampleSpreadsheetForQuarter, getSamplePDFTextForQuarter, parseCSVData, parsePDFText, runValidationPipeline, commitPipelineToTenant, generateDownloadableCSV } from './pipeline.js';
import { getAISettings, updateAISettings, getNotifications, markNotificationAsRead, markAllNotificationsAsRead, getUnreadNotificationCount, executeGovernanceAIQuery } from './live_ai.js';
import { DEFAULT_USERS, getCurrentUser, switchUser, getAuditLogs, logAuditActivity, RBAC, signIn, signUp, signOut, quickDemoLogin, isAuthenticated, getRegisteredUsers, grantTenantAccess } from './auth.js';
import { api } from './api.js';
import { SERVER_AVAILABLE, STORAGE_MODE, flushNow, refreshFromServer } from './storage.js';
import { generateBoardReportHTML, printExecutiveReport, exportQuarterlyMetricsCSV } from './exporter.js';
import { exportDatabaseBackup, importDatabaseBackup, resetDatabaseToDefaults } from './storage.js';
import { toast, toastSuccess, toastError } from './toast.js';

// Global chart references to allow clean destruction
/* ---------- Shared helpers ---------- */
/** The ORGINTEL mark: six governance dimensions closing into one loop */
export const LOGO_MARK = '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><defs><linearGradient id="og-app" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#2fbf8f"/><stop offset="1" stop-color="#4c8dff"/></linearGradient></defs><g fill="none" stroke-width="6.5" stroke-linecap="round"><path d="M37.44 11.72A21 21 0 0 1 46.85 17.15" stroke="#ffffff" stroke-opacity="0.26"/><path d="M52.28 26.56A21 21 0 0 1 52.28 37.44" stroke="#ffffff" stroke-opacity="0.38"/><path d="M46.85 46.85A21 21 0 0 1 37.44 52.28" stroke="#ffffff" stroke-opacity="0.52"/><path d="M26.56 52.28A21 21 0 0 1 17.15 46.85" stroke="#ffffff" stroke-opacity="0.66"/><path d="M11.72 37.44A21 21 0 0 1 11.72 26.56" stroke="#ffffff" stroke-opacity="0.82"/><path d="M17.15 17.15A21 21 0 0 1 26.56 11.72" stroke="url(#og-app)"/></g><circle cx="32" cy="32" r="6.5" fill="url(#og-app)"/></svg>';
const escapeHtml = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function userInitials(name) {
  const parts = String(name || '').replace(/^(dr|mr|mrs|ms)\.?\s+/i, '').trim().split(/\s+/).filter(Boolean);
  return ((parts[0] || '?')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}
/** Photo for demo profiles, initials for everyone else */
function avatarHtml(user, cls, size) {
  if (user && user.avatar) return `<img src="${user.avatar}" alt="${escapeHtml(user.name)}" class="${cls}" width="${size}" height="${size}" decoding="async">`;
  return `<span class="${cls} om-avatar" role="img" aria-label="${escapeHtml(user ? user.name : 'User')}" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.38)}px">${userInitials(user && user.name)}</span>`;
}
/**
 * Shown by every analytical tab when the organisation has not reported the selected quarter.
 * Returns true when it rendered, so the caller can stop.
 */
function renderNoDataState(container, quarterId, { title, body }) {
  if (tenantHasData(quarterId)) return false;
  const tenant = getActiveTenant();
  const quarter = QUARTERS.find(q => q.id === quarterId) || { label: quarterId };
  const reported = getReportedQuarterIds(tenant);
  const canUpload = RBAC.canUploadData(getActiveRole().id);
  container.innerHTML = `
    <section class="xd-empty glass-card">
      <span class="xd-empty-icon"><i class="fas fa-inbox"></i></span>
      <span class="xd-eyebrow">${escapeHtml(tenant.name)} &middot; ${quarter.label}</span>
      <h2>${title}</h2>
      <p>${body}</p>
      <div class="xd-empty-actions">
        <button class="btn-primary" id="btn-empty-upload"><i class="fas fa-cloud-arrow-up"></i> ${canUpload ? `Add ${quarter.label.split(' (')[0]} data` : 'Open the data pipeline'}</button>
        ${reported.length ? `<button class="btn-secondary" id="btn-empty-latest"><i class="fas fa-clock-rotate-left"></i> Go to ${reported[reported.length - 1]}</button>` : ''}
      </div>
      <ol class="xd-empty-steps">
        <li><strong>Review your measures.</strong> The Sector Framework tab lists what will be scored and the target for each.</li>
        <li><strong>Add the quarter's figures.</strong> Download the template, fill in your values and upload it, or type them in directly.</li>
        <li><strong>Read the result.</strong> Scores, risks and recommendations appear here as soon as the data is saved.</li>
      </ol>
      ${reported.length ? `<p class="xd-empty-note">Quarters with data: ${reported.join(', ')}.</p>` : `<p class="xd-empty-note">This organisation has no data yet. Nothing on this platform is pre-filled for it.</p>`}
    </section>
  `;
  document.getElementById('btn-empty-upload')?.addEventListener('click', () => document.getElementById('nav-pipeline')?.click());
  document.getElementById('btn-empty-latest')?.addEventListener('click', () => {
    const sel = document.getElementById('quarter-selector');
    if (sel) { sel.value = reported[reported.length - 1]; sel.dispatchEvent(new Event('change')); }
  });
  return true;
}

let radarChartInstance = null;
let trendChartInstance = null;

// Temporary pipeline state
let currentPipelineResults = null;

// ML Studio Active Sub-tab State

/**
 * Renders the top Executive Bar with Multi-Tenant Switcher, Role, Quarter Selectors, and SaaS Enterprise Controls
 */
export function renderHeaderBar(currentQuarterId, onQuarterChange, onTenantChange, onRoleChange, onOpenOnboarding, onOpenSettings, onOpenPlans, onOpenNotifications, onOpenAuth, onOpenGuide, onSignOut) {
  const container = document.getElementById('header-bar');
  if (!container) return;

  const currentQObj = QUARTERS.find(q => q.id === currentQuarterId) || QUARTERS[9];
  const activeTenant = getActiveTenant();
  const currentUser = getCurrentUser();
  const allTenants = getVisibleTenants(currentUser);
  if (!activeTenant) return;
  const unreadNotifs = getUnreadNotificationCount();

  container.innerHTML = `
    <div class="header-branding">
      <a class="brand-badge" href="landing.html" aria-label="ORGINTEL home" title="Back to the home page">${LOGO_MARK} ${PROJECT_METADATA.name}</a>
      <div class="brand-titles">
        <h1 class="app-title">ORGINTEL</h1>
        <p class="app-subtitle">${PROJECT_METADATA.tagline}</p>
      </div>
    </div>
    
    <div class="header-controls">
      <!-- Multi-Tenant Organization Switcher -->
      <div class="control-group tenant-control">
        <label for="tenant-selector"><i class="fas fa-building"></i> Org:</label>
        <select id="tenant-selector" class="header-dropdown">
          ${allTenants.map(t => `
            <option value="${t.id}" ${t.id === activeTenant.id ? 'selected' : ''}>
              ${escapeHtml(t.name)}${t.isDemo ? ' (demo)' : ''}
            </option>
          `).join('')}
          <option value="__create_new__">+ Create New Organization...</option>
        </select>
      </div>

      <!-- Quarter Selector -->
      <div class="control-group quarter-control">
        <label for="quarter-selector"><i class="fas fa-calendar-alt"></i> Quarter:</label>
        <select id="quarter-selector" class="header-dropdown">
          ${QUARTERS.map(q => `
            <option value="${q.id}" ${q.id === currentQuarterId ? 'selected' : ''}>
              ${q.label}${activeTenant.isDemo && q.event ? ` • ${q.event}` : ''}${tenantHasData(q.id, activeTenant) ? '' : ' — no data'}
            </option>
          `).join('')}
        </select>
      </div>

      <!-- Platform Guide Button -->
      <button id="btn-header-guide" class="btn-header-guide-trigger" title="Platform Guide & How OGPI Works">
        <i class="fas fa-circle-question text-teal"></i> <span>Platform Guide</span>
      </button>

      <!-- SaaS Plan Badge -->
      <button id="btn-saas-plans" class="plan-pill-header" title="View Subscription Tier">
        <i class="fas fa-crown text-amber"></i> <span>Enterprise Plan</span>
      </button>

      <!-- Notification Bell -->
      <button id="btn-header-notifs" class="header-icon-btn ${unreadNotifs > 0 ? 'has-unread' : ''}" title="View Anomaly & Governance Alerts">
        <i class="fas fa-bell"></i>
        ${unreadNotifs > 0 ? `<span class="notif-count-badge">${unreadNotifs}</span>` : ''}
      </button>

      <!-- Settings Button (AI Key & Database) -->
      <button id="btn-header-settings" class="header-icon-btn" title="Platform Settings & Live AI">
        <i class="fas fa-sliders"></i>
      </button>

      <!-- User Profile Menu or Sign In / Sign Up Trigger -->
      ${currentUser ? `
        <div class="user-profile-menu-container" id="user-profile-menu-container">
          <button id="btn-user-profile-pill" class="user-profile-pill" title="Active User: ${currentUser.name} (${currentUser.roleName})">
            ${avatarHtml(currentUser, 'header-user-avatar', 30)}
            <div class="header-user-meta">
              <span class="header-user-name">${currentUser.name}</span>
              <span class="header-user-role">${currentUser.roleName}</span>
            </div>
            <i class="fas fa-chevron-down user-chevron" id="user-profile-chevron"></i>
          </button>

          <div class="user-profile-dropdown hidden" id="user-profile-dropdown">
            <div class="profile-dropdown-user">
              ${avatarHtml(currentUser, 'dropdown-avatar-lg', 48)}
              <div class="dropdown-user-info">
                <h4>${currentUser.name}</h4>
                <p><a href="mailto:${escapeHtml(currentUser.email || '')}">${escapeHtml(currentUser.email || '')}</a></p>
                <span class="user-org-badge"><i class="fas fa-building"></i> ${activeTenant.name}</span>
              </div>
            </div>

            ${currentUser.isDemo ? `
            <div class="dropdown-section-heading">Demo: view as another role</div>
            <div class="quick-roles-grid">
              ${DEFAULT_USERS.map(u => `
                <button class="role-switch-btn ${u.id === currentUser.id ? 'active' : ''}" data-user-id="${u.id}">
                  <i class="fas fa-${u.role === 'cgo' ? 'shield-halved' : u.role === 'analyst' ? 'chart-pie' : u.role === 'hr_manager' ? 'users' : 'clipboard-check'}"></i>
                  <span>${u.name.split(' ')[0]} (${u.role.toUpperCase()})</span>
                </button>
              `).join('')}
            </div>

            ` : ''}
            <div class="profile-dropdown-actions">
              <button class="dropdown-action-row-btn" id="btn-dropdown-switch-account">
                <i class="fas fa-arrow-right-to-bracket text-teal"></i>
                <span>Sign In / Switch Account...</span>
              </button>
              <button class="dropdown-action-row-btn" id="btn-dropdown-new-account">
                <i class="fas fa-user-plus text-green"></i>
                <span>Create New Account (Sign Up)...</span>
              </button>
              <button class="dropdown-action-row-btn" id="btn-dropdown-new-org">
                <i class="fas fa-plus-circle text-amber"></i>
                <span>Register New Organization...</span>
              </button>
              <button class="dropdown-action-row-btn signout-btn" id="btn-dropdown-signout">
                <i class="fas fa-power-off"></i>
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      ` : `
        <div style="display:flex; align-items:center; gap:8px;">
          <button id="btn-header-signin" class="btn-header-auth-trigger" title="Sign In with your credentials">
            <i class="fas fa-sign-in-alt"></i> <span>Sign In</span>
          </button>
          <button id="btn-header-signup" class="btn-sm btn-outline" title="Register New Organization">
            <i class="fas fa-user-plus"></i> <span>Sign Up</span>
          </button>
        </div>
      `}
    </div>
  `;

  // Render Sidebar Tenant Box
  renderSidebarTenantBadge();

  // Event Listeners
  document.getElementById('quarter-selector').addEventListener('change', (e) => {
    onQuarterChange(e.target.value);
  });

  document.getElementById('tenant-selector').addEventListener('change', (e) => {
    if (e.target.value === '__create_new__') {
      e.target.value = activeTenant.id;
      onOpenOnboarding();
    } else {
      onTenantChange(e.target.value);
    }
  });

  document.getElementById('btn-header-guide')?.addEventListener('click', () => {
    if (onOpenGuide) onOpenGuide();
  });

  document.getElementById('btn-saas-plans').addEventListener('click', () => {
    onOpenPlans();
  });

  document.getElementById('btn-header-notifs').addEventListener('click', () => {
    onOpenNotifications();
  });

  document.getElementById('btn-header-settings').addEventListener('click', () => {
    onOpenSettings();
  });

  // User Profile Dropdown Toggle
  const profilePill = document.getElementById('btn-user-profile-pill');
  const profileDropdown = document.getElementById('user-profile-dropdown');
  if (profilePill && profileDropdown) {
    profilePill.addEventListener('click', (e) => {
      e.stopPropagation();
      profileDropdown.classList.toggle('hidden');
    });

    // Close when clicking outside
    document.addEventListener('click', (e) => {
      if (!profileDropdown.classList.contains('hidden') && !profileDropdown.contains(e.target) && e.target !== profilePill) {
        profileDropdown.classList.add('hidden');
      }
    });

    // Quick role switch inside dropdown
    profileDropdown.querySelectorAll('.role-switch-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const uId = btn.getAttribute('data-user-id');
        const newUser = switchUser(uId);
        profileDropdown.classList.add('hidden');
        onRoleChange(newUser.role);
      });
    });

    document.getElementById('btn-dropdown-switch-account')?.addEventListener('click', () => {
      profileDropdown.classList.add('hidden');
      if (onOpenAuth) onOpenAuth('signin');
    });

    document.getElementById('btn-dropdown-new-account')?.addEventListener('click', () => {
      profileDropdown.classList.add('hidden');
      if (onOpenAuth) onOpenAuth('signup');
    });

    document.getElementById('btn-dropdown-new-org')?.addEventListener('click', () => {
      profileDropdown.classList.add('hidden');
      onOpenOnboarding();
    });

    document.getElementById('btn-dropdown-signout')?.addEventListener('click', () => {
      profileDropdown.classList.add('hidden');
      if (onSignOut) onSignOut();
    });
  }

  // Header direct signin / signup triggers when unauthenticated
  document.getElementById('btn-header-signin')?.addEventListener('click', () => {
    if (onOpenAuth) onOpenAuth('signin');
  });

  document.getElementById('btn-header-signup')?.addEventListener('click', () => {
    if (onOpenAuth) onOpenAuth('signup');
  });
}

/**
 * Renders Organization Info Widget inside Sidebar
 */
export function renderSidebarTenantBadge() {
  const container = document.getElementById('sidebar-tenant-box');
  if (!container) return;

  const tenant = getActiveTenant();
  const role = getActiveRole();

  container.innerHTML = `
    <div class="tenant-badge-card">
      <div class="tenant-badge-top">
        <span class="tenant-icon"><i class="fas fa-city"></i></span>
        <div class="tenant-info">
          <div class="tenant-name">${tenant.name}</div>
          <div class="tenant-sector-tag"><i class="fas fa-tag"></i> ${tenant.sectorName}</div>
        </div>
      </div>
      <div class="tenant-details-grid">
        <div><small>Size:</small> <strong>${tenant.companySize ? tenant.companySize.split('(')[0] : 'Mid-Market'}</strong></div>
        <div><small>Role:</small> <strong>${(getCurrentUser() && getCurrentUser().roleName) || role.name}</strong></div>
      </div>
      <div class="tenant-depts-list" ${tenant.departments.length ? '' : 'hidden'}>
        <small>Active Depts (${tenant.departments.length}):</small>
        <div class="dept-chips">
          ${tenant.departments.slice(0, 3).map(d => `<span class="dept-chip">${d.split('&')[0]}</span>`).join('')}
          ${tenant.departments.length > 3 ? `<span class="dept-chip">+${tenant.departments.length - 3}</span>` : ''}
        </div>
      </div>
    </div>
  `;
}

/**
 * Renders Organization Onboarding / Registration Modal
 */
export function renderOrganizationOnboardingModal(onClose, onCreated) {
  const modalContainer = document.getElementById('global-modal-container');
  if (!modalContainer) return;

  modalContainer.classList.remove('hidden');
  modalContainer.innerHTML = `
    <div class="modal-dialog glass-card">
      <div class="modal-header">
        <div class="modal-title-wrap">
          <i class="fas fa-building-circle-check text-teal"></i>
          <div>
            <h3>Create Organization Account</h3>
            <p>Set up multi-tenant governance profile and generate tailored KPI framework</p>
          </div>
        </div>
        <button class="modal-close-btn" id="modal-close-x">&times;</button>
      </div>

      <form id="onboarding-form" class="modal-body">
        <div class="form-row">
          <div class="form-group flex-2">
            <label for="org-input-name"><i class="fas fa-signature"></i> Organization Name *</label>
            <input type="text" id="org-input-name" placeholder="e.g. Apex FinTech Corp or NovaHealth Systems" required class="form-input">
          </div>
          <div class="form-group flex-1">
            <label for="org-input-role"><i class="fas fa-user-tag"></i> Your Role *</label>
            <select id="org-input-role" class="form-input">
              <option value="HR Manager">HR Manager</option>
              <option value="Business Analyst" selected>Business Analyst</option>
              <option value="Chief Governance Officer">Chief Governance Officer</option>
              <option value="Compliance Auditor">Compliance Auditor</option>
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group flex-1">
            <label for="org-input-sector"><i class="fas fa-industry"></i> Industry Sector *</label>
            <select id="org-input-sector" class="form-input">
              ${SECTORS.map(s => `
                <option value="${s.id}">${s.name}</option>
              `).join('')}
            </select>
          </div>
          <div class="form-group flex-1">
            <label for="org-input-size"><i class="fas fa-users"></i> Company Size *</label>
            <select id="org-input-size" class="form-input">
              ${COMPANY_SIZES.map(sz => `
                <option value="${sz}">${sz}</option>
              `).join('')}
            </select>
          </div>
        </div>

        <div class="form-group">
          <label><i class="fas fa-sitemap"></i> Active Organizational Departments</label>
          <div class="dept-checkbox-grid">
            ${AVAILABLE_DEPARTMENTS.map((dept, i) => `
              <label class="checkbox-pill">
                <input type="checkbox" name="departments" value="${dept}" ${i < 5 ? 'checked' : ''}>
                <span>${dept}</span>
              </label>
            `).join('')}
          </div>
        </div>

        <!-- Automatic Recommendation Preview Notice -->
        <div class="recommendation-preview-box">
          <div class="preview-title"><i class="fas fa-wand-magic-sparkles text-teal"></i> AI Framework Auto-Recommendation</div>
          <p id="recommendation-preview-text">
            Selecting this sector automatically recommends targeted governance weights and thresholds (e.g. Talent Retention, Project Delivery Velocity & Compliance Audits).
          </p>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-secondary" id="btn-cancel-onboarding">Cancel</button>
          <button type="submit" class="btn-primary"><i class="fas fa-check"></i> Create Account & Recommend Framework</button>
        </div>
      </form>
    </div>
  `;

  // Dynamic preview text on sector change
  const sectorSelect = document.getElementById('org-input-sector');
  const previewText = document.getElementById('recommendation-preview-text');
  
  function updatePreview() {
    const sId = sectorSelect.value;
    const rec = recommendFrameworkForSector(sId);
    previewText.innerHTML = `
      <strong>Recommended Focus:</strong> ${rec.primaryFocus}. Top priorities include: ${rec.keyPriorities.slice(0, 2).join("; ")}.
    `;
  }
  sectorSelect.addEventListener('change', updatePreview);
  updatePreview();

  // Close handlers
  document.getElementById('modal-close-x').addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    onClose();
  });
  document.getElementById('btn-cancel-onboarding').addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    onClose();
  });

  // Submit Handler
  document.getElementById('onboarding-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('org-input-name').value.trim();
    if (!name) return;

    const sector = document.getElementById('org-input-sector').value;
    const companySize = document.getElementById('org-input-size').value;
    const creatorRole = document.getElementById('org-input-role').value;
    
    const selectedDepts = [];
    document.querySelectorAll('input[name="departments"]:checked').forEach(cb => {
      selectedDepts.push(cb.value);
    });

    const owner = getCurrentUser();
    const newTenant = createOrganizationAccount({
      name,
      sector,
      companySize,
      creatorRole,
      creatorName: owner ? owner.name : undefined,
      ownerUserId: owner ? owner.id : null,
      seedType: "clean",
      departments: selectedDepts.length > 0 ? selectedDepts : AVAILABLE_DEPARTMENTS.slice(0, 4)
    });

    // Automatically apply recommended framework for sector
    const recommended = recommendFrameworkForSector(sector, companySize, selectedDepts);
    saveActiveTenantFramework(recommended.kpis);
    grantTenantAccess(newTenant.id);

    modalContainer.classList.add('hidden');
    onCreated(newTenant);
  });
}

/**
 * Renders Modern Enterprise Authentication Modal (Sign In & Sign Up)
 */
export function renderAuthModal(initialTab = 'signin', onAuthSuccess, onClose) {
  const modalContainer = document.getElementById('global-modal-container');
  if (!modalContainer) return;

  const activeUser = getCurrentUser();
  modalContainer.classList.remove('hidden');

  function renderForm(activeTab) {
    modalContainer.innerHTML = `
      <div class="modal-dialog glass-card auth-dialog">
        <div class="auth-header">
          ${activeUser ? `<button class="modal-close-btn" id="modal-close-auth" style="position:absolute; right:0; top:0;">&times;</button>` : ''}
          <div class="auth-logo-badge">${LOGO_MARK} ORGINTEL</div>
          <h2 class="auth-title">${activeTab === 'signin' ? 'Sign in' : 'Create your account'}</h2>
          <p class="auth-subtitle">
            ${activeTab === 'signin' 
              ? 'Sign in to your organisation\'s workspace, or explore the demo.'
              : 'Your organisation starts with an empty workspace. Nothing is pre-filled.'}
          </p>
        </div>

        <div class="auth-tabs">
          <button class="auth-tab-btn ${activeTab === 'signin' ? 'active' : ''}" id="tab-btn-signin">
            <i class="fas fa-sign-in-alt"></i> Sign In
          </button>
          <button class="auth-tab-btn ${activeTab === 'signup' ? 'active' : ''}" id="tab-btn-signup">
            <i class="fas fa-user-plus"></i> Create Account
          </button>
        </div>

        <div id="auth-alert-container"></div>

        ${activeTab === 'signin' ? `
          <!-- Quick 1-Click Executive Demo Profiles -->
          <div class="quick-demo-section">
            <div class="quick-demo-header">
              <span><i class="fas fa-flask text-amber"></i> Explore the demo</span>
              <small>A sample organisation with pre-filled data. Pick a role to look around.</small>
            </div>
            <div class="demo-users-grid">
              ${DEFAULT_USERS.map(u => `
                <div class="demo-user-card" data-user-id="${u.id}">
                  <img src="${u.avatar}" alt="${u.name}" width="40" height="40" loading="lazy" decoding="async">
                  <div class="demo-card-meta">
                    <span class="demo-card-name">${u.name}</span>
                    <span class="demo-card-role">${u.roleName}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="auth-divider">Or Sign In with Email</div>

          <form id="auth-signin-form">
            <div class="form-group" style="margin-bottom: 14px;">
              <label for="signin-email" style="font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px; display:block;">
                <i class="fas fa-envelope"></i> Work Email
              </label>
              <input type="email" id="signin-email" class="form-input" placeholder="you@company.com" autocomplete="username" required style="width:100%;">
            </div>

            <div class="form-group" style="margin-bottom: 18px;">
              <label for="signin-password" style="font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px; display:block;">
                <i class="fas fa-lock"></i> Password
              </label>
              <div class="password-input-group">
                <input type="password" id="signin-password" class="form-input" placeholder="Your password" autocomplete="current-password" required style="width:100%; padding-right:36px;">
                <button type="button" class="password-toggle-btn" id="btn-toggle-signin-pass" tabindex="-1">
                  <i class="fas fa-eye" id="signin-eye-icon"></i>
                </button>
              </div>
            </div>

            <button type="submit" class="btn-auth-primary" id="btn-submit-signin">
              <i class="fas fa-arrow-right-to-bracket"></i> Sign In to Governance Workspace
            </button>
          </form>

          <div class="auth-switch-prompt">
            Don't have an enterprise account? 
            <button class="auth-switch-link" id="link-goto-signup">Create one now</button>
          </div>
        ` : `
          <!-- Sign Up Form -->
          <form id="auth-signup-form">
            <div class="form-row" style="display:flex; gap:10px; margin-bottom:12px;">
              <div class="form-group" style="flex:1;">
                <label for="signup-name" style="font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px; display:block;">
                  <i class="fas fa-user"></i> Full Name *
                </label>
                <input type="text" id="signup-name" class="form-input" placeholder="e.g. Dr. Jordan Reed" required style="width:100%;">
              </div>
              <div class="form-group" style="flex:1;">
                <label for="signup-email" style="font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px; display:block;">
                  <i class="fas fa-envelope"></i> Work Email *
                </label>
                <input type="email" id="signup-email" class="form-input" placeholder="jordan@enterprise.com" required style="width:100%;">
              </div>
            </div>

            <div class="form-row" style="display:flex; gap:10px; margin-bottom:12px;">
              <div class="form-group" style="flex:1;">
                <label for="signup-role" style="font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px; display:block;">
                  <i class="fas fa-id-badge"></i> Platform Role *
                </label>
                <select id="signup-role" class="form-input" style="width:100%;">
                  <option value="cgo">Chief Governance Officer</option>
                  <option value="analyst">Business Analyst</option>
                  <option value="hr_manager">HR Manager</option>
                  <option value="auditor">Compliance Auditor</option>
                </select>
              </div>
              <div class="form-group" style="flex:1;">
                <label for="signup-title" style="font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px; display:block;">
                  <i class="fas fa-briefcase"></i> Job Title
                </label>
                <input type="text" id="signup-title" class="form-input" placeholder="e.g. VP of Governance" style="width:100%;">
              </div>
            </div>

            <div class="form-row" style="display:flex; gap:10px; margin-bottom:12px;">
              <div class="form-group" style="flex:1;">
                <label for="signup-org-name" style="font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px; display:block;">
                  <i class="fas fa-building"></i> Organization Name *
                </label>
                <input type="text" id="signup-org-name" class="form-input" placeholder="e.g. Vertex Technologies" required style="width:100%;">
              </div>
              <div class="form-group" style="flex:1;">
                <label for="signup-sector" style="font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px; display:block;">
                  <i class="fas fa-industry"></i> Industry Sector *
                </label>
                <select id="signup-sector" class="form-input" style="width:100%;">
                  ${SECTORS.map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
                </select>
              </div>
            </div>

            ${SERVER_AVAILABLE ? `
            <div class="form-group" style="margin-bottom:12px;">
              <label for="signup-invite" style="font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px; display:block;">
                <i class="fas fa-ticket"></i> Invite code (only if you are joining an existing organisation)
              </label>
              <input type="text" id="signup-invite" class="form-input" placeholder="e.g. V43MS2ZFQG" autocomplete="off" maxlength="16" style="width:100%; text-transform:uppercase;">
              <p id="signup-invite-note" hidden style="font-size:12px; color:var(--text-muted); margin-top:6px;">You are joining an existing organisation. Your role there was chosen by the person who invited you.</p>
            </div>` : ''}

            <div class="form-group" style="margin-bottom: 18px;">
              <label for="signup-password" style="font-size:11px; font-weight:600; color:var(--text-muted); margin-bottom:4px; display:block;">
                <i class="fas fa-lock"></i> Password *
              </label>
              <div class="password-input-group">
                <input type="password" id="signup-password" class="form-input" placeholder="At least 8 characters" autocomplete="new-password" minlength="8" required style="width:100%; padding-right:36px;">
                <button type="button" class="password-toggle-btn" id="btn-toggle-signup-pass" tabindex="-1">
                  <i class="fas fa-eye" id="signup-eye-icon"></i>
                </button>
              </div>
            </div>

            <button type="submit" class="btn-auth-primary" id="btn-submit-signup">
              <i class="fas fa-check-circle"></i> Create Account & Enter Platform
            </button>
          </form>

          <div class="auth-switch-prompt">
            Already have an account? 
            <button class="auth-switch-link" id="link-goto-signin">Sign in here</button>
          </div>
        `}
      </div>
    `;

    // Attach listeners
    document.getElementById('modal-close-auth')?.addEventListener('click', () => {
      modalContainer.classList.add('hidden');
      if (onClose) onClose();
    });

    document.getElementById('tab-btn-signin')?.addEventListener('click', () => renderForm('signin'));
    document.getElementById('tab-btn-signup')?.addEventListener('click', () => renderForm('signup'));
    document.getElementById('link-goto-signup')?.addEventListener('click', () => renderForm('signup'));
    document.getElementById('link-goto-signin')?.addEventListener('click', () => renderForm('signin'));

    // Quick demo cards
    modalContainer.querySelectorAll('.demo-user-card').forEach(card => {
      card.addEventListener('click', async () => {
        const uId = card.getAttribute('data-user-id');
        const { user, reload } = await quickDemoLogin(uId);
        showAuthAlert('success', `Opening the demo as ${user.name} (${user.roleName}).`);
        setTimeout(() => {
          if (reload) { window.location.href = 'index.html'; return; }
          modalContainer.classList.add('hidden');
          if (onAuthSuccess) onAuthSuccess(user);
        }, 350);
      });
    });

    // Password toggle
    const toggleSigninPass = document.getElementById('btn-toggle-signin-pass');
    if (toggleSigninPass) {
      toggleSigninPass.addEventListener('click', () => {
        const passInput = document.getElementById('signin-password');
        const eyeIcon = document.getElementById('signin-eye-icon');
        if (passInput.type === 'password') {
          passInput.type = 'text';
          eyeIcon.className = 'fas fa-eye-slash';
        } else {
          passInput.type = 'password';
          eyeIcon.className = 'fas fa-eye';
        }
      });
    }

    const toggleSignupPass = document.getElementById('btn-toggle-signup-pass');
    if (toggleSignupPass) {
      toggleSignupPass.addEventListener('click', () => {
        const passInput = document.getElementById('signup-password');
        const eyeIcon = document.getElementById('signup-eye-icon');
        if (passInput.type === 'password') {
          passInput.type = 'text';
          eyeIcon.className = 'fas fa-eye-slash';
        } else {
          passInput.type = 'password';
          eyeIcon.className = 'fas fa-eye';
        }
      });
    }

    // Submit Sign In
    const signinForm = document.getElementById('auth-signin-form');
    if (signinForm) {
      signinForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('signin-email').value;
        const pass = document.getElementById('signin-password').value;
        const submit = document.getElementById('btn-submit-signin');
        submit.disabled = true;
        const res = await signIn(email, pass);
        if (res.success) {
          showAuthAlert('success', 'Signed in. Opening your workspace.');
          setTimeout(() => {
            if (res.reload) { window.location.href = 'index.html'; return; }
            modalContainer.classList.add('hidden');
            if (onAuthSuccess) onAuthSuccess(res.user);
          }, 300);
        } else {
          submit.disabled = false;
          showAuthAlert('error', res.error);
        }
      });
    }

    // Submit Sign Up
    const signupForm = document.getElementById('auth-signup-form');
    if (signupForm) {
      const inviteInput = document.getElementById('signup-invite');
      const orgInput = document.getElementById('signup-org-name');
      const syncInvite = () => {
        const joining = !!(inviteInput && inviteInput.value.trim());
        if (orgInput) { orgInput.required = !joining; orgInput.disabled = joining; if (joining) orgInput.value = ''; }
        const sectorSel = document.getElementById('signup-sector'); if (sectorSel) sectorSel.disabled = joining;
        const roleSel = document.getElementById('signup-role'); if (roleSel) roleSel.disabled = joining;
        // On the server the person who creates an organisation administers it, and an invite fixes the role
        if (roleSel && SERVER_AVAILABLE) roleSel.closest('.form-group').hidden = true;
        if (orgInput) orgInput.closest('.form-row').hidden = joining;
        const note = document.getElementById('signup-invite-note'); if (note) note.hidden = !joining;
      };
      syncInvite();
      if (inviteInput) {
        const fromLink = new URLSearchParams(window.location.search).get('invite');
        if (fromLink) inviteInput.value = fromLink;
        inviteInput.addEventListener('input', syncInvite);
        syncInvite();
      }
      signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('signup-name').value;
        const email = document.getElementById('signup-email').value;
        const role = document.getElementById('signup-role').value;
        const title = document.getElementById('signup-title').value;
        const orgName = document.getElementById('signup-org-name').value;
        const sector = document.getElementById('signup-sector').value;
        const pass = document.getElementById('signup-password').value;

        const submit = document.getElementById('btn-submit-signup');
        submit.disabled = true;
        const res = await signUp({ name, email, password: pass, role, title, organizationName: orgName, sector, inviteCode: inviteInput ? inviteInput.value : '' });
        if (res.success) {
          showAuthAlert('success', 'Account created. Opening your workspace.');
          setTimeout(() => {
            if (res.reload) { window.location.href = 'index.html'; return; }
            modalContainer.classList.add('hidden');
            if (onAuthSuccess) onAuthSuccess(res.user);
          }, 350);
        } else {
          submit.disabled = false;
          showAuthAlert('error', res.error);
        }
      });
    }
  }

  function showAuthAlert(type, message) {
    const box = document.getElementById('auth-alert-container');
    if (!box) return;
    box.innerHTML = `
      <div class="auth-alert ${type}">
        <i class="fas fa-${type === 'error' ? 'circle-exclamation' : 'circle-check'}"></i>
        <span>${message}</span>
      </div>
    `;
  }

  renderForm(initialTab);
}

/**
 * Renders "How OGPI Works" Explainer Modal
 */
export function renderHowOGPIWorksModal(onClose, onStartTour) {
  const modalContainer = document.getElementById('global-modal-container');
  if (!modalContainer) return;

  modalContainer.classList.remove('hidden');
  modalContainer.innerHTML = `
    <div class="modal-dialog glass-card explainer-dialog">
      <div class="modal-header">
        <div class="modal-title-wrap">
          <i class="fas fa-shield-alt text-teal" style="font-size:24px"></i>
          <div>
            <h3>How ORGINTEL Computes OGPI</h3>
            <p>Organizational Governance Performance Index &bull; Mathematical Framework & Standards</p>
          </div>
        </div>
        <button class="modal-close-btn" id="modal-close-explainer">&times;</button>
      </div>

      <div class="modal-body">
        <div class="ogpi-formula-box">
          <div class="ogpi-formula-math">OGPI = &Sigma; ( Dimension_Score_i &times; Sector_Weight_i )</div>
          <p class="ogpi-formula-desc">
            OGPI synthesizes 24 multi-departmental metrics into a unified 0–100 executive score. Each dimension evaluates underlying operational KPIs against statistical tolerances, directionality, and rolling baseline averages.
          </p>
        </div>

        <h4 style="font-size: 13px; font-weight: 700; color: #FFFFFF; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 0.6px;">
          Governance Health Thresholds
        </h4>
        <div class="status-thresholds-grid">
          <div class="status-band-card green">
            <div class="status-band-score">80 &ndash; 100</div>
            <div class="status-band-label">Healthy & Resilient</div>
            <p class="status-band-desc">All dimensions within tolerance. Strong delivery cadence, healthy workforce stability, and fiscal control.</p>
          </div>
          <div class="status-band-card amber">
            <div class="status-band-score">70 &ndash; 79</div>
            <div class="status-band-label">Vulnerable / Attention Required</div>
            <p class="status-band-desc">Elevated risk in 1 or more dimensions (e.g. Q2 Attrition spike). Automated AI policy intervention recommended.</p>
          </div>
          <div class="status-band-card red">
            <div class="status-band-score">&lt; 70</div>
            <div class="status-band-label">Critical Governance Breach</div>
            <p class="status-band-desc">Severe operational exposure threatening delivery SLAs or regulatory posture. Emergency intervention mandated.</p>
          </div>
        </div>

        <h4 style="font-size: 13px; font-weight: 700; color: #FFFFFF; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 0.6px;">
          6 Balanced Governance Dimensions
        </h4>
        <div style="overflow-x: auto; margin-bottom: 20px;">
          <table class="drilldown-kpi-table">
            <thead>
              <tr>
                <th>Dimension</th>
                <th>Standard Weight</th>
                <th>Focus Areas</th>
                <th>Sample Key Metric</th>
              </tr>
            </thead>
            <tbody>
              ${GOVERNANCE_DIMENSIONS.map(d => `
                <tr>
                  <td><strong style="color:${d.color}"><i class="fas fa-${d.icon}"></i> ${d.name}</strong></td>
                  <td><strong>${Math.round(d.weight * 100)}%</strong></td>
                  <td><small style="color:var(--text-muted)">Talent stability, capacity, and operational resilience</small></td>
                  <td><code>${d.id === 'hr' ? 'Annualized Attrition (8.0% target)' : d.id === 'finance' ? 'Budget Variance (2.5% target)' : d.id === 'operations' ? 'Delayed Projects Count' : d.id === 'customer' ? 'CSAT Index (88%)' : d.id === 'compliance' ? 'Audit Readiness Score' : 'Goal Alignment Ratio'}</code></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="modal-footer" style="display:flex; justify-content:space-between; align-items:center;">
        <span style="font-size:12px; color:var(--text-muted)">Weights are dynamically tailored by industry sector profile.</span>
        <div style="display:flex; gap:10px;">
          <button class="btn-sm btn-outline" id="btn-explainer-tour"><i class="fas fa-route"></i> 4-Phase Governance Tour</button>
          <button class="btn-sm btn-primary" id="btn-explainer-done">Got It</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('modal-close-explainer')?.addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    if (onClose) onClose();
  });

  document.getElementById('btn-explainer-done')?.addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    if (onClose) onClose();
  });

  document.getElementById('btn-explainer-tour')?.addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    if (onStartTour) onStartTour();
  });
}

/**
 * Renders "4-Phase Closed-Loop Governance Cycle" Tour Modal
 */
export function renderGuidedTourModal(onNavigateTab, onClose) {
  const modalContainer = document.getElementById('global-modal-container');
  if (!modalContainer) return;

  modalContainer.classList.remove('hidden');
  modalContainer.innerHTML = `
    <div class="modal-dialog glass-card explainer-dialog">
      <div class="modal-header">
        <div class="modal-title-wrap">
          <i class="fas fa-route text-amber" style="font-size:24px"></i>
          <div>
            <h3>The 4-Phase Closed-Loop Governance Cycle</h3>
            <p>How data moves from quarterly ingestion to verified recovery</p>
          </div>
        </div>
        <button class="modal-close-btn" id="modal-close-tour">&times;</button>
      </div>

      <div class="modal-body">
        <div class="governance-cycle-steps">
          <div class="cycle-step-card">
            <div class="step-num-pill">1</div>
            <div class="cycle-step-title"><i class="fas fa-file-excel text-teal"></i> Quarterly Ingestion</div>
            <p class="cycle-step-desc">Upload Excel (.xlsx/.csv) or executive PDF reports. Automated schema validation extracts 24 metrics.</p>
            <button class="btn-step-action" data-nav="pipeline">Open Pipeline &rarr;</button>
          </div>

          <div class="cycle-step-card">
            <div class="step-num-pill">2</div>
            <div class="cycle-step-title"><i class="fas fa-microchip text-teal"></i> Risk &amp; Trends</div>
            <p class="cycle-step-desc">Flags measures that got unusually worse, explains why the score moved, and projects each trend one quarter ahead.</p>
            <button class="btn-step-action" data-nav="ml-risk">Open ML Studio &rarr;</button>
          </div>

          <div class="cycle-step-card">
            <div class="step-num-pill">3</div>
            <div class="cycle-step-title"><i class="fas fa-brain text-teal"></i> GenAI Policy Copilot</div>
            <p class="cycle-step-desc">Synthesizes evidence-grounded policy actions citing certified HR, finance, and operations SOPs.</p>
            <button class="btn-step-action" data-nav="ai-rag">Open Copilot &rarr;</button>
          </div>

          <div class="cycle-step-card">
            <div class="step-num-pill">4</div>
            <div class="cycle-step-title"><i class="fas fa-recycle text-teal"></i> Closed-Loop Impact</div>
            <p class="cycle-step-desc">Interventions are approved, assigned owners, and tested in subsequent quarters (the next quarter's figures show whether they worked).</p>
            <button class="btn-step-action" data-nav="action-board">Open Action Board &rarr;</button>
          </div>
        </div>

        <div style="background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.08); border-radius:10px; padding:16px;">
          <h4 style="font-size:12px; font-weight:700; color:#FFF; margin:0 0 6px 0; text-transform:uppercase;">
            <i class="fas fa-lightbulb text-amber"></i> The Q2 2026 Core Case Study:
          </h4>
          <p style="font-size:12px; color:var(--text-muted); margin:0; line-height:1.5;">
            Example from the demo organisation: in <strong>2026-Q2</strong> attrition rose to 13.4% and the overall score fell to 72.4. An action was approved, and the <strong>2026-Q3</strong> upload showed attrition back at 8.4% and the score at 86.0.
          </p>
        </div>
      </div>

      <div class="modal-footer" style="display:flex; justify-content:flex-end;">
        <button class="btn-sm btn-primary" id="btn-tour-close">Close Tour</button>
      </div>
    </div>
  `;

  document.getElementById('modal-close-tour')?.addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    if (onClose) onClose();
  });

  document.getElementById('btn-tour-close')?.addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    if (onClose) onClose();
  });

  modalContainer.querySelectorAll('.btn-step-action').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const targetTab = e.currentTarget.getAttribute('data-nav');
      modalContainer.classList.add('hidden');
      if (onNavigateTab) onNavigateTab(targetTab);
    });
  });
}

/**
 * Renders Dimension KPI Drilldown Modal
 */
export function renderDimensionDrilldownModal(dimensionId, quarterId, onNavigateTab) {
  const modalContainer = document.getElementById('global-modal-container');
  if (!modalContainer) return;

  const tenant = getActiveTenant();
  const dimension = GOVERNANCE_DIMENSIONS.find(d => d.id === dimensionId) || GOVERNANCE_DIMENSIONS[0];
  const analysis = getComparativeAnalysis(quarterId);
  const dimData = analysis.current.dimensions[dimensionId] || { score: 80, status: 'green', kpis: [] };
  const deltaObj = analysis.dimensionDeltas[dimensionId] || { delta: 0, direction: 'up' };

  // Get KPIs for this dimension
  const kpis = (tenant.kpiFramework || BASE_KPI_CATALOG).filter(k => k.dimension === dimensionId);
  const qData = tenant.quarterlyData[quarterId] || {};

  modalContainer.classList.remove('hidden');
  modalContainer.innerHTML = `
    <div class="modal-dialog glass-card drilldown-dialog">
      <div class="modal-header">
        <div class="modal-title-wrap">
          <span class="dim-icon-circle" style="background: ${dimension.color}22; color: ${dimension.color}; font-size: 20px; width: 42px; height: 42px; display: flex; align-items: center; justify-content: center; border-radius: 10px;">
            <i class="fas fa-${dimension.icon}"></i>
          </span>
          <div>
            <h3>${dimension.name} &bull; KPI Breakdown</h3>
            <p>Deep-dive telemetry for ${tenant.name} &bull; ${quarterId} Analysis</p>
          </div>
        </div>
        <button class="modal-close-btn" id="modal-close-drilldown">&times;</button>
      </div>

      <div class="modal-body">
        <div class="drilldown-meta-grid">
          <div class="drilldown-stat-box">
            <div class="drilldown-stat-label">Dimension Score</div>
            <div class="drilldown-stat-val" style="color: ${dimension.color}">${dimData.score}<small style="font-size:12px;color:var(--text-muted)">/100</small></div>
          </div>
          <div class="drilldown-stat-box">
            <div class="drilldown-stat-label">Quarterly Delta</div>
            <div class="drilldown-stat-val ${deltaObj.delta >= 0 ? 'text-green' : 'text-red'}">
              <i class="fas fa-arrow-${deltaObj.direction}"></i> ${deltaObj.delta > 0 ? '+' : ''}${deltaObj.delta}
            </div>
          </div>
          <div class="drilldown-stat-box">
            <div class="drilldown-stat-label">Framework Weight</div>
            <div class="drilldown-stat-val text-teal">${Math.round(dimension.weight * 100)}%</div>
          </div>
          <div class="drilldown-stat-box">
            <div class="drilldown-stat-label">Governance Status</div>
            <div class="drilldown-stat-val">
              <span class="badge ${dimData.status}">${dimData.status.toUpperCase()}</span>
            </div>
          </div>
        </div>

        <h4 style="font-size: 13px; font-weight: 700; color: #FFFFFF; margin: 0 0 10px 0; text-transform: uppercase; letter-spacing: 0.6px;">
          Tracked Metric Telemetry (${kpis.length} KPIs)
        </h4>

        <div style="overflow-x: auto;">
          <table class="drilldown-kpi-table">
            <thead>
              <tr>
                <th>KPI Metric Name</th>
                <th>Actual Value</th>
                <th>Target Benchmark</th>
                <th>Tolerance Direction</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${kpis.map(kpi => {
                const val = qData[kpi.id] !== undefined ? qData[kpi.id] : kpi.target;
                const isBreach = kpi.direction === 'lower_is_better' ? val > kpi.target * 1.25 : val < kpi.target * 0.75;
                const isWarning = kpi.direction === 'lower_is_better' ? val > kpi.target : val < kpi.target;
                const statusClass = isBreach ? 'critical' : isWarning ? 'warning' : 'healthy';
                const statusLabel = isBreach ? 'Breach' : isWarning ? 'Warning' : 'On Track';

                return `
                  <tr>
                    <td><strong>${kpi.name}</strong></td>
                    <td><strong style="color:#FFF; font-size:13px">${val} ${kpi.unit}</strong></td>
                    <td style="color:var(--text-muted)">${kpi.target} ${kpi.unit}</td>
                    <td><small style="color:var(--text-dim)">${kpi.direction === 'lower_is_better' ? 'Lower is Better' : 'Higher is Better'}</small></td>
                    <td><span class="kpi-status-tag ${statusClass}">${statusLabel}</span></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="modal-footer" style="display:flex; justify-content:space-between; align-items:center; margin-top:16px;">
        <span style="font-size:12px; color:var(--text-muted)">
          <i class="fas fa-info-circle text-teal"></i> Scores are normalized against sector bounds.
        </span>
        <div style="display:flex; gap:10px;">
          <button class="btn-sm btn-outline" id="btn-drilldown-framework">Adjust Weight</button>
          <button class="btn-sm btn-primary" id="btn-drilldown-copilot"><i class="fas fa-brain"></i> Ask Policy Copilot</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('modal-close-drilldown')?.addEventListener('click', () => {
    modalContainer.classList.add('hidden');
  });

  document.getElementById('btn-drilldown-framework')?.addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    document.getElementById('nav-framework')?.click();
  });

  document.getElementById('btn-drilldown-copilot')?.addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    document.getElementById('nav-ai-rag')?.click();
  });
}

function getRoleAdvisoryMessage(role, quarterId, analysis) {
  const cur = analysis.current;
  const dims = Object.values(cur.dimensions).filter(d => d.hasData).sort((a, b) => a.score - b.score);
  const weakest = dims[0];
  const short = d => d.name.replace(/\s*Governance$/i, '');
  const off = Object.values(cur.kpis).filter(k => k.status !== 'green').sort((a, b) => a.score - b.score);
  const val = k => `${k.rawVal}${(k.unit === '%' || k.unit === 'x' || String(k.unit).startsWith('/')) ? k.unit : ' ' + k.unit}`;
  const openActions = getAllActions().filter(a => a.status !== 'Completed').length;

  if (!off.length) {
    return `Every reported measure is in the healthy band in ${quarterId}. Keep the quarterly upload on schedule so a change shows up early.`;
  }
  switch (role) {
    case 'cgo':
      return `${off.length} measure${off.length === 1 ? ' needs' : 's need'} attention and ${short(weakest)} is the weakest area at ${weakest.score}. Review the recommended actions and approve the ones you want tracked${openActions ? ` (${openActions} already open)` : ''}.`;
    case 'analyst':
      return `The largest gap is ${off[0].name} at ${val(off[0])} against a target of ${off[0].target}. Check what is driving it in the risk models before the next upload.`;
    case 'hr_manager': {
      const people = cur.dimensions.hr;
      const peopleOff = people && people.hasData ? people.kpis.filter(k => k.status !== 'green').sort((a, b) => a.score - b.score) : [];
      return peopleOff.length
        ? `People & HR scored ${people.score}. ${peopleOff[0].name} is at ${val(peopleOff[0])} against a target of ${peopleOff[0].target}. Check the actions assigned to your team.`
        : `People & HR measures are on target this quarter${people && people.hasData ? ` (${people.score})` : ''}. ${openActions} action${openActions === 1 ? ' is' : 's are'} still open across the organisation.`;
    }
    case 'auditor':
      return `${cur.coverage.reported} of ${cur.coverage.expected} measures were reported for ${quarterId}${cur.missingKpis.length ? `; ${cur.missingKpis.length} were left blank and are excluded from the score` : ''}. Every upload and change is recorded in the audit trail.`;
    default:
      return `${off.length} of ${Object.keys(cur.kpis).length} reported measures are off target this quarter.`;
  }
}

function getRoleAdvisoryActionLabel(role) {
  switch (role) {
    case 'cgo': return 'Review Policy Copilot &rarr;';
    case 'analyst': return 'Explore ML Studio &rarr;';
    case 'hr_manager': return 'Inspect Action Board &rarr;';
    case 'auditor': return 'Open Audit Trail &rarr;';
    default: return 'Explore Insights &rarr;';
  }
}

/**
 * Renders TAB 1: Executive Dashboard (Overview & OGPI)
 */
export function renderExecutiveDashboard(quarterId) {
  const container = document.getElementById('tab-content');
  if (!container) return;

  if (renderNoDataState(container, quarterId, {
    title: 'No data for this quarter yet',
    body: 'The overview is calculated entirely from the figures your organisation reports. Once this quarter is added you will see the overall score, what changed, and what to do next.'
  })) return;

  const tenant = getActiveTenant();
  const analysis = getComparativeAnalysis(quarterId);
  const summary = generateAIExecutiveSummary(quarterId);
  const unusual = detectAnomalies(quarterId);
  const outlook = forecastNextQuarter(quarterId);
  const trendData = getOgpiTrendSeries();
  const currentUser = getCurrentUser();
  const currentQObj = QUARTERS.find(q => q.id === quarterId) || { label: quarterId };

  const ogpi = analysis.ogpi;
  const cur = analysis.current;
  const isQ2 = quarterId === '2026-Q2';

  /* ---------- Derived, plain-language facts for the overview ---------- */
  const BENCHMARK = 85;
  const DIM_TARGETS = { hr: 85, finance: 85, operations: 85, customer: 85, compliance: 90, strategy: 85 };
  const STATUS_WORD = { green: 'Healthy', amber: 'Needs attention', red: 'At risk' };
  const hasNum = n => typeof n === 'number' && !Number.isNaN(n);
  const one = n => hasNum(n) ? (Math.round(n * 10) / 10).toFixed(1).replace(/\.0$/, '') : '—';
  const signed = n => !hasNum(n) ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + one(Math.abs(n));
  const trendWord = n => !hasNum(n) ? 'flat' : n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
  const withUnit = (v, unit) => {
    if (!hasNum(v)) return '—';
    const u = unit || '';
    return (u === '%' || u === 'x' || u.startsWith('/')) ? `${v}${u}` : `${v} ${u}`.trim();
  };
  const shortName = name => name.replace(/\s*Governance$/i, '');

  const dims = GOVERNANCE_DIMENSIONS.map(dim => ({
    ...dim,
    short: shortName(dim.name),
    target: DIM_TARGETS[dim.id] || BENCHMARK,
    data: cur.dimensions[dim.id],
    delta: (analysis.dimensionDeltas[dim.id] || { delta: 0 }).delta,
    hasPrevious: !!(analysis.dimensionDeltas[dim.id] && analysis.dimensionDeltas[dim.id].hasPrevious)
  })).filter(d => d.data && d.data.hasData).sort((a, b) => a.data.score - b.data.score);
  const missingAreas = GOVERNANCE_DIMENSIONS.filter(dim => !cur.dimensions[dim.id] || !cur.dimensions[dim.id].hasData).map(dim => shortName(dim.name));
  const weakest = dims[0];
  const allKpis = dims.flatMap(d => (d.data.kpis || []).map(k => ({ ...k, dimId: d.id, dimShort: d.short })));
  const offTarget = allKpis.filter(k => k.status && k.status !== 'green');
  const gaps = [...allKpis].filter(k => hasNum(k.score)).sort((a, b) => a.score - b.score).slice(0, 5);

  const qoq = ogpi.qoqDelta;
  const benchGap = Math.round((ogpi.score - BENCHMARK) * 10) / 10;
  const headline = !hasNum(qoq)
    ? 'This is the first quarter on record.'
    : qoq <= -1 ? `Governance health fell ${one(Math.abs(qoq))} points this quarter.`
    : qoq >= 1 ? `Governance health improved ${one(qoq)} points this quarter.`
    : 'Governance health held steady this quarter.';
  const benchSentence = benchGap >= 0
    ? `${one(benchGap)} points above the ${BENCHMARK} benchmark`
    : `${one(Math.abs(benchGap))} points below the ${BENCHMARK} benchmark`;

  const trendIdx = trendData.findIndex(q => q.quarterId === quarterId);
  const nextQ = trendIdx >= 0 ? trendData[trendIdx + 1] : null;
  const nextDelta = nextQ ? Math.round((nextQ.ogpiScore - ogpi.score) * 10) / 10 : null;
  const actions = (typeof getAllActions === 'function' ? getAllActions() : []) || [];
  const actionsDone = actions.filter(a => String(a.status || '').toLowerCase().includes('complete')).length;
  const riskHigh = unusual.length > 0;
  const role = currentUser ? currentUser.role : 'cgo';

  // Half-circle gauge geometry (0 on the left, 100 on the right)
  const G = { cx: 120, cy: 120, r: 96 };
  const polar = (pct, r) => {
    const a = Math.PI * (1 - pct / 100);
    return [G.cx + r * Math.cos(a), G.cy - r * Math.sin(a)];
  };
  const [bx1, by1] = polar(BENCHMARK, G.r - 13);
  const [bx2, by2] = polar(BENCHMARK, G.r + 13);
  const [blx, bly] = polar(BENCHMARK, G.r + 26);
  const gaugeArc = `M ${G.cx - G.r} ${G.cy} A ${G.r} ${G.r} 0 0 1 ${G.cx + G.r} ${G.cy}`;
  const gaugeScore = Math.max(0, Math.min(100, ogpi.score));

  container.innerHTML = `
    <!-- Page header -->
    <div class="xd-head">
      <div>
        <div class="xd-crumb">
          <span>${escapeHtml(tenant.name)}${tenant.isDemo ? ' <em class="xd-demo-tag">Demo data</em>' : ''}</span><span>${tenant.sectorName}</span><span>${currentQObj.label}</span>
        </div>
        <h2 class="xd-title">Governance overview</h2>
        <p class="xd-sub">Where the organisation stands this quarter, what changed, and what to do next.</p>
      </div>
      <div class="xd-head-actions">
        <button class="btn-secondary" id="btn-dashboard-how-ogpi" title="How the score is calculated across the six areas"><i class="fas fa-circle-question"></i> How the score works</button>
        <button class="btn-secondary" id="btn-dashboard-tour" title="A step-by-step walkthrough of the quarterly cycle"><i class="fas fa-route"></i> Guided tour</button>
        <button class="btn-primary" id="btn-dashboard-board-brief" title="Open the printable board report"><i class="fas fa-file-lines"></i> Board report</button>
      </div>
    </div>

    <!-- Verdict: the one thing to read -->
    <section class="xd-verdict glass-card" data-status="${cur.status}" aria-label="Overall governance score">
      <div class="xd-gauge">
        <svg viewBox="0 0 240 150" role="img" aria-label="Overall score ${ogpi.score} out of 100. ${STATUS_WORD[cur.status] || ''}. Benchmark ${BENCHMARK}.">
          <path d="${gaugeArc}" pathLength="100" class="xd-g-band red" stroke-dasharray="64.4 100"></path>
          <path d="${gaugeArc}" pathLength="100" class="xd-g-band amber" stroke-dasharray="0 65.6 13.8 100"></path>
          <path d="${gaugeArc}" pathLength="100" class="xd-g-band green" stroke-dasharray="0 80.6 19.4 100"></path>
          <path d="${gaugeArc}" pathLength="100" class="xd-g-value" style="--v:${gaugeScore}" stroke-dasharray="${gaugeScore} 100"></path>
          <line x1="${bx1.toFixed(1)}" y1="${by1.toFixed(1)}" x2="${bx2.toFixed(1)}" y2="${by2.toFixed(1)}" class="xd-g-tick"></line>
          <text x="${blx.toFixed(1)}" y="${bly.toFixed(1)}" class="xd-g-ticklabel" text-anchor="middle">${BENCHMARK}</text>
          <text x="${G.cx - G.r}" y="${G.cy + 20}" class="xd-g-end" text-anchor="middle">0</text>
          <text x="${G.cx + G.r}" y="${G.cy + 20}" class="xd-g-end" text-anchor="middle">100</text>
        </svg>
        <div class="xd-gauge-center">
          <div class="xd-score"><span class="ogpi-number">${ogpi.score}</span><small>/ 100</small></div>
          <span class="xd-chip ${cur.status}"><i></i>${STATUS_WORD[cur.status] || cur.status}</span>
        </div>
        <ul class="xd-legend" aria-label="How to read the score">
          <li class="green"><i></i>80&ndash;100 Healthy</li>
          <li class="amber"><i></i>65&ndash;79 Needs attention</li>
          <li class="red"><i></i>Below 65 At risk</li>
        </ul>
      </div>

      <div class="xd-verdict-body">
        <span class="xd-eyebrow">Overall governance score (OGPI)</span>
        <h3 class="xd-headline">${headline}</h3>
        <p class="xd-lede">
          The score is <strong>${ogpi.score} out of 100</strong>, ${benchSentence}.
          The weakest area is <strong>${weakest.short}</strong> at ${weakest.data.score}.
        </p>
        ${summary && summary.keyConcern ? `
        <div class="xd-why">
          <span class="xd-why-label"><i class="fas fa-magnifying-glass-chart"></i> Why</span>
          <p><strong>${summary.keyConcern.title}.</strong> ${summary.keyConcern.details}</p>
        </div>` : ''}
        <dl class="xd-facts">
          <div class="${trendWord(qoq)}">
            <dt>Since last quarter</dt>
            <dd>${hasNum(qoq) ? `<i class="fas fa-arrow-${qoq >= 0 ? 'up' : 'down'}"></i> ${signed(qoq)} pts` : '—'}</dd>
            <small>${hasNum(ogpi.prevScore) ? `was ${ogpi.prevScore}` : 'no earlier quarter'}</small>
          </div>
          <div class="${trendWord(ogpi.yoyDelta)}">
            <dt>Since a year ago</dt>
            <dd>${hasNum(ogpi.yoyDelta) ? `<i class="fas fa-arrow-${ogpi.yoyDelta >= 0 ? 'up' : 'down'}"></i> ${signed(ogpi.yoyDelta)} pts` : '—'}</dd>
            <small>${hasNum(ogpi.yoyDelta) ? 'same quarter last year' : 'not enough history'}</small>
          </div>
          <div class="${benchGap >= 0 ? 'up' : 'down'}">
            <dt>Against benchmark</dt>
            <dd>${signed(benchGap)} pts</dd>
            <small>target is ${BENCHMARK}</small>
          </div>
        </dl>
      </div>
    </section>

    <!-- Recommended next step for the signed-in role -->
    <section class="xd-next role-advisory-strip role-${role}" aria-label="Recommended next step">
      <span class="xd-next-icon"><i class="fas fa-arrow-right"></i></span>
      <div class="xd-next-body">
        <span class="xd-eyebrow">Recommended next step &middot; ${currentUser ? currentUser.roleName : 'Executive'}</span>
        <p>${getRoleAdvisoryMessage(role, quarterId, analysis)}</p>
      </div>
      <button class="btn-primary" id="btn-role-advisory-action">${getRoleAdvisoryActionLabel(role).replace(/\s*(&rarr;|→)\s*$/, '')} <i class="fas fa-arrow-right"></i></button>
    </section>

    <!-- Four numbers that explain the quarter -->
    <div class="xd-tiles-grid">
      <article class="xd-tile glass-card">
        <header><span class="xd-tile-label">Unusual movements</span><span class="xd-chip ${riskHigh ? 'amber' : 'green'}"><i></i>${riskHigh ? 'Review' : 'None'}</span></header>
        <div class="xd-tile-value ${riskHigh ? 'bad' : 'good'}">${unusual.length}</div>
        <p>${riskHigh ? `Measures clearly worse than their own history or in the at-risk band, led by <strong>${escapeHtml(unusual[0].kpiName)}</strong>.` : 'No measure got unusually worse or fell into the at-risk band.'}</p>
        <button class="xd-link" id="btn-goto-ml">See risk &amp; trends <i class="fas fa-arrow-right"></i></button>
      </article>

      <article class="xd-tile glass-card">
        <header><span class="xd-tile-label">Measures needing attention</span><span class="xd-chip ${offTarget.length ? 'amber' : 'green'}"><i></i>${offTarget.length ? 'Review' : 'All clear'}</span></header>
        <div class="xd-tile-value">${offTarget.length}<small>of ${allKpis.length}</small></div>
        <p>Individual measures that scored below the healthy band this quarter.${cur.missingKpis.length ? ` ${cur.missingKpis.length} more were not reported.` : ''} Recommendations cover the most serious ones.</p>
        <button class="xd-link" id="btn-goto-ai-copilot">View recommendations <i class="fas fa-arrow-right"></i></button>
      </article>

      <article class="xd-tile glass-card">
        <header><span class="xd-tile-label">Next quarter if trends continue</span>${outlook.available ? '<span class="xd-chip blue"><i></i>Trend estimate</span>' : ''}</header>
        <div class="xd-tile-value">${outlook.available ? outlook.projectedScore : '&ndash;'}<small>${outlook.available ? '/ 100' : ''}</small></div>
        <p>${outlook.available ? `Each measure's trend over the last ${outlook.quartersUsed} quarters, carried one quarter forward.${outlook.watch.length ? ` ${outlook.watch.length} measure${outlook.watch.length === 1 ? ' is' : 's are'} heading into a worse band.` : ''}` : `A trend needs three quarters of figures; ${outlook.needMore} more to go.`}</p>
      </article>

      <article class="xd-tile glass-card">
        ${nextQ ? `
        <header><span class="xd-tile-label">What happened next</span><span class="xd-chip ${nextDelta >= 0 ? 'green' : 'red'}"><i></i>Verified</span></header>
        <div class="xd-tile-value ${nextDelta >= 0 ? 'good' : 'bad'}">${signed(nextDelta)}<small>pts</small></div>
        <p>The following quarter (${nextQ.quarterId}) closed at <strong>${nextQ.ogpiScore}</strong>. This is the measured result, not a forecast.</p>
        <div class="xd-tile-links">
          <button class="xd-link" id="btn-goto-action-board">See the evidence <i class="fas fa-arrow-right"></i></button>
          <button class="xd-link" id="btn-dashboard-q3-sim" data-target-quarter="${nextQ.quarterId}">Open ${nextQ.quarterId}</button>
        </div>` : `
        <header><span class="xd-tile-label">Actions in progress</span><span class="xd-chip blue"><i></i>Tracking</span></header>
        <div class="xd-tile-value">${actions.length - actionsDone}<small> open &middot; ${actionsDone} done</small></div>
        <p>Corrective actions are checked against next quarter's data once it is uploaded.</p>
        <button class="xd-link" id="btn-goto-action-board">Open action tracker <i class="fas fa-arrow-right"></i></button>`}
      </article>
    </div>

    <!-- Trend + where the score comes from -->
    <div class="xd-split-grid">
      <section class="xd-panel glass-card">
        <header class="xd-panel-head">
          <div>
            <h3>Score over time</h3>
            <p>${trendData.length < 2 ? 'Only one quarter has been reported so far. Add another quarter to see the trend.' : `Each point is one quarter you have reported. The dashed line is the ${BENCHMARK} benchmark; the highlighted point is the quarter you are viewing.`}</p>
          </div>
        </header>
        <div class="xd-chart"><canvas id="ogpiTrendCanvas" role="img" aria-label="Line chart of the overall score for each quarter"></canvas></div>
      </section>

      <section class="xd-panel glass-card">
        <header class="xd-panel-head">
          <div>
            <h3>Where the score comes from</h3>
            <p>${dims.length === 6 ? 'Six areas' : `${dims.length} of six areas reported`}, weakest first. The tick on each bar is that area's target. Select an area to see its measures.${missingAreas.length ? ` Not reported: ${missingAreas.join(', ')}.` : ''}</p>
          </div>
          <div class="dimension-filter-controls xd-filter" role="group" aria-label="Filter areas">
            <button class="dim-filter-btn active" data-filter="all">All</button>
            <button class="dim-filter-btn" data-filter="attention">Needs attention</button>
            <button class="dim-filter-btn" data-filter="healthy">Healthy</button>
          </div>
        </header>
        <div class="xd-dims" id="dimension-cards-container">
          ${dims.map(d => `
          <div class="dim-card xd-dim" data-dim-id="${d.id}" data-status="${d.data.status}" role="button" tabindex="0" title="See the measures behind ${d.short}">
            <span class="xd-dim-icon"><i class="fas fa-${d.icon}"></i></span>
            <div class="xd-dim-main">
              <div class="xd-dim-top">
                <span class="xd-dim-name">${d.short}</span>
                <span class="xd-dim-weight">${Math.round(d.weight * 100)}% of the score</span>
              </div>
              <div class="xd-bar" aria-hidden="true">
                <div class="xd-bar-fill ${d.data.status}" style="width:${Math.max(0, Math.min(100, d.data.score))}%"></div>
                <b style="left:${d.target}%" title="Target ${d.target}"></b>
              </div>
            </div>
            <div class="xd-dim-num">
              <strong>${d.data.score}</strong>
              <span class="xd-delta ${d.hasPrevious ? trendWord(d.delta) : 'flat'}">${!d.hasPrevious ? 'first quarter' : d.delta ? `<i class="fas fa-arrow-${d.delta > 0 ? 'up' : 'down'}"></i> ${one(Math.abs(d.delta))}` : 'no change'}</span>
            </div>
            <span class="xd-chip ${d.data.status}"><i></i>${STATUS_WORD[d.data.status] || d.data.status}</span>
            <i class="fas fa-chevron-right xd-chev" aria-hidden="true"></i>
          </div>`).join('')}
        </div>
      </section>
    </div>

    <!-- Biggest gaps, in plain numbers -->
    <section class="xd-panel glass-card">
      <header class="xd-panel-head">
        <div>
          <h3>Biggest gaps this quarter</h3>
          <p>The five measures furthest from their target. Select a row to open the area it belongs to.</p>
        </div>
      </header>
      <div class="table-responsive">
        <table class="xd-table">
          <thead>
            <tr><th>Measure</th><th>Area</th><th class="num">This quarter</th><th class="num">Target</th><th>Better when</th><th>Status</th></tr>
          </thead>
          <tbody>
            ${gaps.map(k => `
            <tr class="xd-gap-row" data-dim-id="${k.dimId}" tabindex="0" role="button" title="Open ${k.dimShort}">
              <td><strong>${k.name}</strong></td>
              <td>${k.dimShort}</td>
              <td class="num"><strong>${withUnit(k.rawVal, k.unit)}</strong></td>
              <td class="num">${withUnit(k.target, k.unit)}</td>
              <td>${k.direction === 'lower_is_better' ? '<i class="fas fa-arrow-down"></i> Lower' : '<i class="fas fa-arrow-up"></i> Higher'}</td>
              <td><span class="xd-chip ${k.status}"><i></i>${STATUS_WORD[k.status] || k.status}</span></td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>

    <details class="xd-help">
      <summary><i class="fas fa-circle-info"></i> How to read this page</summary>
      <div class="xd-help-grid">
        <div><strong>The score (OGPI)</strong><p>One number from 0 to 100 that summarises governance health. It is a weighted average of six areas, each built from the measures you upload every quarter.</p></div>
        <div><strong>The colours</strong><p>Green means 80 or above, amber means 65 to 79, and red means below 65. The same bands apply to the overall score, each area and each measure.</p></div>
        <div><strong>The benchmark</strong><p>${BENCHMARK} is the target the organisation is aiming for. Bars show a small tick where the target sits, so the gap is visible at a glance.</p></div>
        <div><strong>Forecast and verified</strong><p>A forecast is the model's estimate for next quarter. Verified means the next quarter's real data has been uploaded and compared.</p></div>
      </div>
    </details>
  `;

  // Initialize Radar Chart
  initRadarChart(cur.dimensions);

  // Initialize Trend Chart
  initTrendChart(trendData, quarterId);

  // Quick navigation button listeners
  document.getElementById('btn-goto-ai-copilot')?.addEventListener('click', () => {
    document.getElementById('nav-ai-rag')?.click();
  });
  document.getElementById('btn-goto-ml')?.addEventListener('click', () => {
    document.getElementById('nav-ml-risk')?.click();
  });
  document.getElementById('btn-goto-action-board')?.addEventListener('click', () => {
    document.getElementById('nav-action-board')?.click();
  });

  // Clarity banner button listeners
  document.getElementById('btn-dashboard-how-ogpi')?.addEventListener('click', () => {
    renderHowOGPIWorksModal(() => {}, () => {
      renderGuidedTourModal((targetTab) => {
        document.querySelector(`[data-tab="${targetTab}"]`)?.click();
      });
    });
  });

  document.getElementById('btn-dashboard-tour')?.addEventListener('click', () => {
    renderGuidedTourModal((targetTab) => {
      document.querySelector(`[data-tab="${targetTab}"]`)?.click();
    });
  });

  document.getElementById('btn-dashboard-q3-sim')?.addEventListener('click', () => {
    const qSelector = document.getElementById('quarter-selector');
    const targetQuarter = document.getElementById('btn-dashboard-q3-sim')?.getAttribute('data-target-quarter') || '2026-Q3';
    if (qSelector) {
      qSelector.value = targetQuarter;
      qSelector.dispatchEvent(new Event('change'));
    }
  });

  document.getElementById('btn-dashboard-board-brief')?.addEventListener('click', () => {
    document.getElementById('nav-board-report')?.click();
  });

  // Role advisory action button
  document.getElementById('btn-role-advisory-action')?.addEventListener('click', () => {
    const role = currentUser ? currentUser.role : 'cgo';
    if (role === 'cgo') document.getElementById('nav-ai-rag')?.click();
    else if (role === 'analyst') document.getElementById('nav-ml-risk')?.click();
    else if (role === 'hr_manager') document.getElementById('nav-action-board')?.click();
    else if (role === 'auditor') document.getElementById('nav-audit-trail')?.click();
  });

  // Dimension cards interactive click to drilldown
  document.querySelectorAll('.dim-card').forEach(card => {
    card.addEventListener('click', (e) => {
      const dimId = card.getAttribute('data-dim-id');
      renderDimensionDrilldownModal(dimId, quarterId);
    });
  });

  // Rows are keyboard-operable, and a gap row opens the area it belongs to
  document.querySelectorAll('.dim-card, .xd-gap-row').forEach(row => {
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); row.click(); }
    });
  });
  document.querySelectorAll('.xd-gap-row').forEach(row => {
    row.addEventListener('click', () => renderDimensionDrilldownModal(row.getAttribute('data-dim-id'), quarterId));
  });

  // Segmented dimension filter buttons
  document.querySelectorAll('.dim-filter-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.dim-filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const filter = btn.getAttribute('data-filter');

      document.querySelectorAll('.dim-card').forEach(card => {
        const status = card.getAttribute('data-status');
        if (filter === 'all') {
          card.style.display = 'flex';
        } else if (filter === 'attention') {
          card.style.display = (status === 'amber' || status === 'red') ? 'flex' : 'none';
        } else if (filter === 'healthy') {
          card.style.display = status === 'green' ? 'flex' : 'none';
        }
      });
    });
  });
}

/**
 * Initializes Chart.js Dimension Radar Chart
 */
function initRadarChart(dimensions) {
  const canvas = document.getElementById('dimensionRadarCanvas');
  if (!canvas) return;

  if (radarChartInstance) {
    radarChartInstance.destroy();
  }

  const labels = GOVERNANCE_DIMENSIONS.map(d => d.name.split('&')[0].trim());
  const scores = GOVERNANCE_DIMENSIONS.map(d => dimensions[d.id]?.score || 80);
  const targets = [85, 85, 85, 85, 90, 85]; // Benchmark targets

  radarChartInstance = new Chart(canvas, {
    type: 'radar',
    data: {
      labels,
      datasets: [
        {
          label: 'Current Quarter Score',
          data: scores,
          backgroundColor: 'rgba(76, 141, 255, 0.25)',
          borderColor: '#4c8dff',
          borderWidth: 2,
          pointBackgroundColor: '#4c8dff',
          pointHoverRadius: 6
        },
        {
          label: 'Target Benchmark',
          data: targets,
          backgroundColor: 'rgba(47, 191, 143, 0.08)',
          borderColor: '#2fbf8f',
          borderDash: [4, 4],
          borderWidth: 1.5,
          pointBackgroundColor: '#2fbf8f',
          pointRadius: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          min: 40,
          max: 100,
          ticks: {
            stepSize: 15,
            color: '#8D99AE',
            backdropColor: 'transparent'
          },
          grid: {
            color: 'rgba(255, 255, 255, 0.08)'
          },
          pointLabels: {
            color: '#F8F9FA',
            font: {
              family: 'Inter',
              size: 11
            }
          }
        }
      },
      plugins: {
        legend: {
          position: 'top',
          labels: {
            color: '#ADB5BD',
            font: { family: 'Inter', size: 11 }
          }
        }
      }
    }
  });
}

/**
 * Initializes Chart.js OGPI Historical Trend Chart
 */
function initTrendChart(trendData, currentQuarterId) {
  const canvas = document.getElementById('ogpiTrendCanvas');
  if (!canvas) return;

  if (trendChartInstance) {
    trendChartInstance.destroy();
  }

  const BENCHMARK = 85;
  const statusColor = v => v >= 80 ? '#2fbf8f' : v >= 65 ? '#f2b84b' : '#f0617a';
  const labels = trendData.map(d => d.quarterId.replace(/^20(\d\d)-/, "$1 "));
  const scores = trendData.map(d => d.ogpiScore);
  const isCurrent = trendData.map(d => d.quarterId === currentQuarterId);
  const yMin = Math.max(0, Math.floor((Math.min(...scores, 65) - 5) / 5) * 5);

  // Soft horizontal bands so the colour meaning is visible without a legend
  const bands = {
    id: 'ogpiBands',
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea: area, scales: { y } } = chart;
      if (!area) return;
      const paint = (from, to, color) => {
        const top = y.getPixelForValue(Math.min(to, y.max));
        const bottom = y.getPixelForValue(Math.max(from, y.min));
        if (bottom <= top) return;
        ctx.save();
        ctx.fillStyle = color;
        ctx.fillRect(area.left, top, area.right - area.left, bottom - top);
        ctx.restore();
      };
      paint(80, 100, 'rgba(47, 191, 143, 0.06)');
      paint(65, 80, 'rgba(242, 184, 75, 0.05)');
      paint(0, 65, 'rgba(240, 97, 122, 0.06)');
    }
  };

  trendChartInstance = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Overall score',
          data: scores,
          borderColor: '#4c8dff',
          backgroundColor: 'rgba(76, 141, 255, 0.08)',
          borderWidth: 2,
          fill: false,
          tension: 0.3,
          pointRadius: isCurrent.map(c => c ? 7 : 3),
          pointHoverRadius: 7,
          pointBackgroundColor: scores.map((v, i) => isCurrent[i] ? statusColor(v) : '#131822'),
          pointBorderColor: scores.map((v, i) => isCurrent[i] ? '#ffffff' : '#4c8dff'),
          pointBorderWidth: 2
        },
        {
          label: 'Benchmark',
          data: scores.map(() => BENCHMARK),
          borderColor: 'rgba(231, 235, 243, 0.55)',
          borderWidth: 1.25,
          borderDash: [5, 5],
          pointRadius: 0,
          pointHoverRadius: 0,
          fill: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { top: 8, right: 8 } },
      scales: {
        y: {
          min: yMin,
          max: 100,
          border: { display: false },
          grid: { color: 'rgba(255, 255, 255, 0.06)' },
          ticks: { color: '#a3adc0', stepSize: 10, font: { family: 'Arial', size: 12 } }
        },
        x: {
          border: { color: 'rgba(255, 255, 255, 0.14)' },
          grid: { display: false },
          ticks: { color: '#a3adc0', maxRotation: 0, autoSkip: true, font: { family: 'Arial', size: 12 } }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#171c27',
          borderColor: 'rgba(255, 255, 255, 0.14)',
          borderWidth: 1,
          titleColor: '#e7ebf3',
          bodyColor: '#e7ebf3',
          padding: 10,
          displayColors: false,
          filter: item => item.datasetIndex === 0,
          callbacks: {
            title: items => trendData[items[0].dataIndex].label,
            label: ctx => `Score ${ctx.parsed.y} / 100`,
            afterLabel: ctx => {
              const gap = Math.round((ctx.parsed.y - BENCHMARK) * 10) / 10;
              return gap >= 0 ? `${gap} above benchmark` : `${Math.abs(gap)} below benchmark`;
            }
          }
        }
      }
    },
    plugins: [bands]
  });
}

/**
 * Renders TAB 2: Sector Framework & KPIs (Recommendation & Customization)
 */
export function renderSectorFrameworkView(onFrameworkSave) {
  const container = document.getElementById('tab-content');
  if (!container) return;

  const tenant = getActiveTenant();
  const currentRole = getActiveRole();
  const canEdit = RBAC.canEditFramework(currentRole.id);
  const recommended = recommendFrameworkForSector(tenant.sector, tenant.companySize, tenant.departments);
  const currentKPIs = tenant.kpiFramework || recommended.kpis;

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Sector Governance KPI Framework</h2>
        <p>Recommended automatically based on sector <strong>${tenant.sectorName}</strong>. Organization can customize weights, targets, and KPI toggles.</p>
      </div>
      <div class="header-action-group">
        <button class="btn-secondary" id="btn-reset-recommended" ${!canEdit ? 'disabled title="Requires Chief Governance Officer or Business Analyst role"' : ''}><i class="fas fa-undo"></i> Reset to Recommended</button>
        <button class="btn-primary" id="btn-save-framework" ${!canEdit ? 'disabled title="Requires Chief Governance Officer or Business Analyst role"' : ''}><i class="fas fa-save"></i> Save Framework</button>
        ${!canEdit ? '<span class="rbac-lock-note"><i class="fas fa-lock text-amber"></i> View-only: Framework editing requires CGO or Analyst role</span>' : ''}
      </div>
    </div>

    <!-- Sector Focus Banner -->
    <div class="sector-focus-banner glass-card">
      <div class="focus-icon-box">
        <i class="fas fa-shield-halved"></i>
      </div>
      <div class="focus-text">
        <h3>Sector Priority: ${recommended.primaryFocus}</h3>
        <ul class="focus-priority-list">
          ${recommended.keyPriorities.map(p => `<li><i class="fas fa-check-circle text-teal"></i> ${p}</li>`).join('')}
        </ul>
      </div>
      <div class="focus-badge-meta">
        <div class="meta-label">Tenant Sector</div>
        <div class="meta-val">${tenant.sectorName}</div>
        <div class="meta-label">Company Size</div>
        <div class="meta-val">${tenant.companySize ? tenant.companySize.split('(')[0] : 'Mid-Market'}</div>
      </div>
    </div>

    <!-- Dimension Weight Allocation Bar -->
    <div class="framework-weights-card glass-card">
      <div class="weights-header">
        <h4><i class="fas fa-balance-scale text-teal"></i> Governance Dimension Weight Distribution</h4>
        <span class="badge green" id="weights-total-badge">Total: 100%</span>
      </div>
      <div class="dimension-weight-bars">
        ${GOVERNANCE_DIMENSIONS.map(dim => {
          const recWeight = recommended.dimensionWeights[dim.id] || dim.weight;
          return `
            <div class="weight-item">
              <div class="weight-label-row">
                <span><i class="fas fa-${dim.icon}" style="color: ${dim.color}"></i> ${dim.name.split('&')[0]}</span>
                <strong style="color: ${dim.color}">${Math.round(recWeight * 100)}%</strong>
              </div>
              <div class="weight-bar-bg">
                <div class="weight-bar-fill" style="width: ${recWeight * 100}%; background: ${dim.color};"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- KPI Framework Customization Table -->
    <div class="kpi-table-card glass-card">
      <div class="table-header-controls">
        <h3><i class="fas fa-sliders-h text-teal"></i> Customizable Governance KPI Master (~30 Indicators)</h3>
        <div class="table-filter-pills" id="kpi-dimension-filters">
          <button class="filter-pill active" data-dim="all">All Dimensions</button>
          ${GOVERNANCE_DIMENSIONS.map(d => `
            <button class="filter-pill" data-dim="${d.id}">${d.name.split('&')[0]}</button>
          `).join('')}
        </div>
      </div>

      <div class="table-responsive">
        <table class="kpi-custom-table" id="kpi-custom-table">
          <thead>
            <tr>
              <th>Status</th>
              <th>KPI Metric Name</th>
              <th>Dimension</th>
              <th>Direction</th>
              <th>Benchmark Target</th>
              <th>Unit</th>
              <th>Weight</th>
              <th>Tolerance Range</th>
              <th>Sector Focus</th>
            </tr>
          </thead>
          <tbody>
            ${currentKPIs.map((kpi, idx) => `
              <tr data-kpi-id="${kpi.id}" data-dimension="${kpi.dimension}" class="kpi-row">
                <td>
                  <input type="checkbox" class="kpi-toggle-cb" data-kpi-id="${kpi.id}" ${kpi.enabled !== false ? 'checked' : ''}>
                </td>
                <td>
                  <strong>${kpi.name}</strong>
                  <div class="kpi-id-sub">${kpi.id}</div>
                </td>
                <td>
                  <span class="dim-pill dim-pill-${kpi.dimension}">${kpi.dimension.toUpperCase()}</span>
                </td>
                <td>
                  <span class="badge ${kpi.direction === 'higher_is_better' ? 'blue' : 'amber'}">
                    ${kpi.direction === 'higher_is_better' ? 'Higher is better' : 'Lower is better'}
                  </span>
                </td>
                <td>
                  <input type="number" step="any" class="table-input kpi-target-input" data-kpi-id="${kpi.id}" value="${kpi.target}">
                </td>
                <td>${kpi.unit}</td>
                <td>
                  <input type="number" step="0.05" min="0.05" max="1.0" class="table-input kpi-weight-input" data-kpi-id="${kpi.id}" value="${kpi.weight}">
                </td>
                <td><small>${kpi.min || 0} &ndash; ${kpi.max || 100} ${kpi.unit}</small></td>
                <td>
                  ${kpi.isSectorHighlighted ? '<span class="badge green"><i class="fas fa-star"></i> Recommended</span>' : '<span class="text-dim">Standard</span>'}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Dimension filter listener
  const filterPills = document.querySelectorAll('.filter-pill');
  filterPills.forEach(pill => {
    pill.addEventListener('click', (e) => {
      filterPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      const selectedDim = pill.getAttribute('data-dim');
      const rows = document.querySelectorAll('.kpi-row');
      rows.forEach(row => {
        if (selectedDim === 'all' || row.getAttribute('data-dimension') === selectedDim) {
          row.style.display = '';
        } else {
          row.style.display = 'none';
        }
      });
    });
  });

  // Save Framework Handler
  document.getElementById('btn-save-framework').addEventListener('click', () => {
    if (!canEdit) return; // RBAC guard — button is disabled but double-check
    const updatedFramework = JSON.parse(JSON.stringify(currentKPIs));

    updatedFramework.forEach(kpi => {
      const toggle = document.querySelector(`.kpi-toggle-cb[data-kpi-id="${kpi.id}"]`);
      const targetInput = document.querySelector(`.kpi-target-input[data-kpi-id="${kpi.id}"]`);
      const weightInput = document.querySelector(`.kpi-weight-input[data-kpi-id="${kpi.id}"]`);

      if (toggle) kpi.enabled = toggle.checked;
      if (targetInput) kpi.target = parseFloat(targetInput.value) || kpi.target;
      if (weightInput) kpi.weight = parseFloat(weightInput.value) || kpi.weight;
    });

    saveActiveTenantFramework(updatedFramework);
    toastSuccess(`Framework saved for ${tenant.name}. Scores now use the updated measures.`);
    onFrameworkSave();
  });

  // Reset to Recommended Handler
  document.getElementById('btn-reset-recommended').addEventListener('click', () => {
    if (!canEdit) return; // RBAC guard
    if (confirm("Reset framework to system-recommended defaults for this sector?")) {
      saveActiveTenantFramework(recommended.kpis);
      renderSectorFrameworkView(onFrameworkSave);
    }
  });
}

/**
 * Renders TAB 3: Quarterly Data Pipeline (Upload Excel/PDF, Extract, Validate & Ingest)
 */
export function renderDataPipelineView(quarterId, onDataIngested) {
  const container = document.getElementById('tab-content');
  if (!container) return;

  const tenant = getActiveTenant();
  const currentRole = getActiveRole();
  const canUpload = RBAC.canUploadData(currentRole.id);
  const currentQuarter = QUARTERS.find(q => q.id === quarterId) || { label: quarterId };
  // A validation result belongs to one organisation and one quarter; never carry it across
  const pipelineScope = `${tenant.id}|${quarterId}`;
  if (currentPipelineResults && currentPipelineResults.scope !== pipelineScope) currentPipelineResults = null;
  const quarterHasData = tenantHasData(quarterId);
  const savedCount = quarterHasData ? Object.keys(tenant.quarterlyData[quarterId]).length : 0;

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Quarterly data</h2>
        <p>Add ${currentQuarter.label} figures for ${escapeHtml(tenant.name)}. Every value is checked against its allowed range before anything is saved.
          ${quarterHasData ? `<strong>${savedCount} measures are saved for this quarter.</strong> Uploading again updates them.` : '<strong>Nothing is saved for this quarter yet.</strong>'}</p>
      </div>
      <div class="header-action-group">
        <button class="btn-secondary" id="btn-download-template"><i class="fas fa-download"></i> Download template (.csv)</button>
        ${quarterHasData && canUpload && !tenant.isDemo ? `<button class="btn-secondary btn-danger-soft" id="btn-clear-quarter"><i class="fas fa-trash"></i> Clear this quarter</button>` : ''}
      </div>
    </div>

    <!-- 4-Stage Visual Pipeline Progress Indicator -->
    <div class="pipeline-stepper-card glass-card" id="pipeline-stepper-container">
      <div class="pipeline-step ${currentPipelineResults ? 'completed' : 'active'}" id="pstep-1">
        <div class="step-num"><i class="fas fa-cloud-arrow-up"></i></div>
        <div class="step-label">1. File Upload</div>
        <div class="step-sub">Excel (.xlsx/.csv) or PDF</div>
      </div>
      <div class="step-connector ${currentPipelineResults ? 'active' : ''}" id="pconn-1"></div>
      <div class="pipeline-step ${currentPipelineResults ? 'completed' : ''}" id="pstep-2">
        <div class="step-num"><i class="fas fa-barcode"></i></div>
        <div class="step-label">2. KPI Extraction</div>
        <div class="step-sub">Metric Key Matching</div>
      </div>
      <div class="step-connector ${currentPipelineResults ? 'active' : ''}" id="pconn-2"></div>
      <div class="pipeline-step ${currentPipelineResults ? (currentPipelineResults.isIngested ? 'completed' : 'active') : ''}" id="pstep-3">
        <div class="step-num"><i class="fas fa-clipboard-check"></i></div>
        <div class="step-label">3. Range Validation</div>
        <div class="step-sub">Tolerance & Bounds</div>
      </div>
      <div class="step-connector ${currentPipelineResults && currentPipelineResults.isIngested ? 'active' : ''}" id="pconn-3"></div>
      <div class="pipeline-step ${currentPipelineResults && currentPipelineResults.isIngested ? 'completed' : ''}" id="pstep-4">
        <div class="step-num"><i class="fas fa-chart-pie"></i></div>
        <div class="step-label">4. OGPI Ingestion</div>
        <div class="step-sub">Normalized Index</div>
      </div>
    </div>

    <!-- Upload & File Selection Grid -->
    <div class="pipeline-upload-grid">
      <!-- Drag & Drop Zone -->
      <div class="upload-dropzone glass-card ${!canUpload ? 'dropzone-disabled' : ''}" id="pipeline-dropzone">
        <input type="file" id="pipeline-file-input" accept=".xlsx,.xls,.csv,.pdf,.txt" class="file-hidden-input" aria-label="Upload a data file">
        <div class="dropzone-inner">
          <i class="fas fa-file-excel dropzone-icon text-teal"></i>
          <h3>Upload ${currentQuarter.label} Operational Data</h3>
          <p>Drag and drop your Quarterly Excel sheet (.xlsx, .csv) or Executive PDF filing here, or click to browse</p>
          <div class="supported-formats">
            <span><i class="fas fa-check text-green"></i> Excel Spreadsheets (.xlsx, .csv)</span>
            <span><i class="fas fa-check text-green"></i> Executive Audit Reports (.pdf)</span>
          </div>
          ${!canUpload ? `
            <div style="margin-top: 12px; font-size: 12px; color: var(--accent-amber); display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 6px; background: rgba(242, 184, 75, 0.1);">
              <i class="fas fa-lock"></i> Upload restricted for ${currentRole.name}. Switch to HR Manager, Analyst, or CGO.
            </div>
          ` : ''}
        </div>
      </div>

      ${tenant.isDemo ? `
      <!-- Quick Demo File Ingestion Controls -->
      <div class="sample-loader-card glass-card">
        <div class="sample-header">
          <i class="fas fa-bolt text-amber"></i>
          <div>
            <h4>Sample files (demo only)</h4>
            <p>Load the bundled sample data for <strong>${currentQuarter.label}</strong></p>
          </div>
        </div>
        <div class="sample-buttons-col">
          <button class="btn-sample" id="btn-load-sample-csv">
            <i class="fas fa-file-csv text-teal"></i>
            <div>
              <strong>Load ${currentQuarter.label} Operational Spreadsheet (.csv)</strong>
              <small>Auto-extracts verified operational metrics across all 6 dimensions</small>
            </div>
          </button>
          <button class="btn-sample" id="btn-load-sample-pdf">
            <i class="fas fa-file-pdf text-red"></i>
            <div>
              <strong>Load ${currentQuarter.label} Institutional Audit Report (.pdf)</strong>
              <small>Parses structured PDF operational tables across all 6 dimensions</small>
            </div>
          </button>
        </div>
      </div>
      ` : `
      <!-- Real organisations add their own figures: template or manual entry -->
      <div class="sample-loader-card glass-card">
        <div class="sample-header">
          <i class="fas fa-list-check text-teal"></i>
          <div>
            <h4>Two ways to add your figures</h4>
            <p>For <strong>${currentQuarter.label}</strong></p>
          </div>
        </div>
        <ol class="xd-how">
          <li><strong>Template.</strong> Download the template, type each value into the OPERATIONAL_VALUE column, and upload it here.</li>
          <li><strong>Manual entry.</strong> Type the figures straight into a form.</li>
        </ol>
        <div class="sample-buttons-col">
          <button class="btn-primary" id="btn-manual-entry" ${!canUpload ? 'disabled title="Your role cannot add data"' : ''}><i class="fas fa-keyboard"></i> Enter figures manually</button>
        </div>
      </div>
      `}
    </div>
    <!-- Extraction & Validation Audit Report Container -->
    <div id="pipeline-validation-container">
      <!-- Rendered upon file upload or sample load -->
    </div>
  `;

  // Render previous pipeline result if available
  if (currentPipelineResults) {
    renderValidationReport(quarterId, currentPipelineResults, onDataIngested);
  }

  // Setup Event Listeners
  const dropzone = document.getElementById('pipeline-dropzone');
  const fileInput = document.getElementById('pipeline-file-input');

  dropzone.addEventListener('click', (e) => {
    if (e.target !== fileInput) {
      if (!canUpload) {
        toastError(`Your role (${currentRole.name}) cannot upload data. An HR Manager, Business Analyst or Chief Governance Officer can.`);
        return;
      }
      fileInput.click();
    }
  });

  fileInput.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (canUpload) dropzone.classList.add('drag-over');
  });

  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    if (!canUpload) {
      toastError(`Your role (${currentRole.name}) cannot upload data.`);
      return;
    }
    if (e.dataTransfer.files.length > 0) {
      handleFileSelected(e.dataTransfer.files[0], quarterId, onDataIngested);
    }
  });

  fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFileSelected(e.target.files[0], quarterId, onDataIngested);
    }
  });

  // Download template
  document.getElementById('btn-download-template').addEventListener('click', () => {
    const csvContent = generateDownloadableCSV(tenant.kpiFramework);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `ORGINTEL_Quarterly_Template_${tenant.sector}.csv`);
    link.click();
  });

  // Load sample CSV
  document.getElementById('btn-manual-entry')?.addEventListener('click', () => {
    if (canUpload) renderManualEntryForm(quarterId, onDataIngested);
  });
  document.getElementById('btn-clear-quarter')?.addEventListener('click', () => {
    if (!canUpload) return;
    if (!window.confirm(`Remove all ${currentQuarter.label} figures for ${tenant.name}? Scores for this quarter will disappear until you add them again.`)) return;
    removeQuarterlyData(tenant.id, quarterId);
    currentPipelineResults = null;
    logAuditActivity("DATA_REMOVED", `Removed all figures for ${quarterId}`, "Cleared from the data pipeline.", "WARNING");
    if (onDataIngested) onDataIngested(null);
    renderDataPipelineView(quarterId, onDataIngested);
  });
  document.getElementById('btn-load-sample-csv')?.addEventListener('click', () => {
    const csvContent = getSampleSpreadsheetForQuarter(quarterId, tenant.kpiFramework);
    const parsed = parseCSVData(csvContent);
    processExtractedData(quarterId, parsed, `Operational_Report_${quarterId.replace('-', '_')}.csv`, onDataIngested);
  });

  // Load sample PDF
  document.getElementById('btn-load-sample-pdf')?.addEventListener('click', () => {
    const pdfContent = getSamplePDFTextForQuarter(quarterId, tenant.kpiFramework);
    const parsed = parsePDFText(pdfContent, tenant.kpiFramework);
    processExtractedData(quarterId, parsed, `Executive_Audit_Filing_${quarterId.replace('-', '_')}.pdf`, onDataIngested);
  });
}

/**
 * Updates visual stepper stage indicators
 */
function updatePipelineStepper(isIngested) {
  const s3 = document.getElementById('pstep-3');
  const s4 = document.getElementById('pstep-4');
  const c3 = document.getElementById('pconn-3');
  if (isIngested) {
    if (s3) { s3.classList.remove('active'); s3.classList.add('completed'); }
    if (c3) { c3.classList.add('active'); }
    if (s4) { s4.classList.add('completed'); }
  }
}

/**
 * Shows a problem with an uploaded file. Nothing is ever substituted for a file that could not be read.
 */
function showPipelineError(message) {
  const box = document.getElementById('pipeline-validation-container');
  if (!box) return;
  box.innerHTML = `
    <div class="glass-card xd-file-error" role="alert">
      <i class="fas fa-triangle-exclamation"></i>
      <div>
        <strong>That file could not be used</strong>
        <p>${escapeHtml(message)}</p>
      </div>
    </div>`;
}

/** Extracts the text of a PDF with pdf.js (loaded on demand). Scanned, image-only PDFs have no text. */
async function extractPdfText(arrayBuffer) {
  const base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.4.299/build/';
  const pdfjs = await import(/* webpackIgnore: true */ `${base}pdf.min.mjs`);
  pdfjs.GlobalWorkerOptions.workerSrc = `${base}pdf.worker.min.mjs`;
  const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    // Rebuild lines from text positions so "Name: value" pairs stay together
    let lastY = null;
    let line = '';
    const lines = [];
    content.items.forEach(item => {
      const y = Math.round(item.transform[5]);
      if (lastY !== null && Math.abs(y - lastY) > 2) { lines.push(line); line = ''; }
      line += (line && !line.endsWith(' ') ? ' ' : '') + item.str;
      lastY = y;
    });
    if (line) lines.push(line);
    pages.push(lines.join('\n'));
  }
  return pages.join('\n');
}

/**
 * Handles uploaded file reading (Excel, CSV, text, PDF)
 */
function handleFileSelected(file, quarterId, onDataIngested) {
  const tenant = getActiveTenant();
  const fileName = file.name.toLowerCase();
  const finish = (parsed) => {
    const sheet = parsed && parsed.__sheet;
    if (sheet && Object.keys(parsed).length === 0) {
      const label = getActiveTenant() && quarterId;
      showPipelineError(sheet.matched
        ? `"${file.name}" has a ${label} column, but it is empty. Fill it in, or pick the quarter whose figures you want to add (this file has ${sheet.quarters.join(', ')}).`
        : `"${file.name}" has columns for ${sheet.quarters.join(', ')}, but you are adding ${label}. Change the quarter at the top of the page to one of those and upload again.`);
      return;
    }
    if (!parsed || Object.keys(parsed).length === 0) {
      showPipelineError(`No values were found in "${file.name}". Use the template: one row per measure, with the value in the fourth column.`);
      return;
    }
    processExtractedData(quarterId, parsed, file.name, onDataIngested);
  };

  if (fileName.endsWith('.csv')) {
    const reader = new FileReader();
    reader.onload = (e) => finish(parseCSVData(e.target.result, quarterId));
    reader.onerror = () => showPipelineError(`"${file.name}" could not be read.`);
    reader.readAsText(file);
  } else if (fileName.endsWith('.txt')) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = String(e.target.result || '');
      const asCsv = parseCSVData(text, quarterId);
      finish(Object.keys(asCsv).length ? asCsv : parsePDFText(text, tenant.kpiFramework));
    };
    reader.onerror = () => showPipelineError(`"${file.name}" could not be read.`);
    reader.readAsText(file);
  } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (!window.XLSX) {
        showPipelineError('The Excel reader did not load (it needs an internet connection). Save the sheet as CSV and upload that instead.');
        return;
      }
      try {
        const workbook = window.XLSX.read(e.target.result, { type: 'array' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        finish(parseCSVData(window.XLSX.utils.sheet_to_csv(worksheet), quarterId));
      } catch (err) {
        showPipelineError(`"${file.name}" is not a readable Excel workbook. Save the sheet as CSV and upload that instead.`);
      }
    };
    reader.onerror = () => showPipelineError(`"${file.name}" could not be read.`);
    reader.readAsArrayBuffer(file);
  } else if (fileName.endsWith('.pdf')) {
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = await extractPdfText(e.target.result);
        if (text.replace(/\s/g, '').length < 20) {
          showPipelineError(`"${file.name}" has no selectable text (it looks like a scan). Upload the figures as CSV or Excel, or enter them manually.`);
          return;
        }
        finish(parsePDFText(text, tenant.kpiFramework));
      } catch (err) {
        showPipelineError(`"${file.name}" could not be read as a PDF. Upload the figures as CSV or Excel, or enter them manually.`);
      }
    };
    reader.onerror = () => showPipelineError(`"${file.name}" could not be read.`);
    reader.readAsArrayBuffer(file);
  } else {
    showPipelineError(`"${file.name}" is not a supported file type. Use .csv, .xlsx, .pdf or .txt.`);
  }
}

/**
 * Manual entry: one input per measure, pre-filled with whatever is already saved for the quarter
 */
function renderManualEntryForm(quarterId, onDataIngested) {
  const box = document.getElementById('pipeline-validation-container');
  if (!box) return;
  const tenant = getActiveTenant();
  const saved = (tenant.quarterlyData && tenant.quarterlyData[quarterId]) || {};
  const quarter = QUARTERS.find(q => q.id === quarterId) || { label: quarterId };
  const kpis = (tenant.kpiFramework || []).filter(k => k.enabled !== false);

  box.innerHTML = `
    <form class="glass-card xd-manual" id="manual-entry-form">
      <div class="xd-panel-head">
        <div>
          <h3>Enter ${quarter.label} figures</h3>
          <p>Fill in what you have. Blank measures are left out of the score, but each of the six areas needs at least one value.</p>
        </div>
        <div class="header-action-group">
          <button type="button" class="btn-secondary" id="btn-manual-cancel">Cancel</button>
          <button type="submit" class="btn-primary"><i class="fas fa-check"></i> Check values</button>
        </div>
      </div>
      ${GOVERNANCE_DIMENSIONS.map(dim => {
        const rows = kpis.filter(k => k.dimension === dim.id);
        if (!rows.length) return '';
        return `
        <fieldset class="xd-manual-group">
          <legend>${dim.name.replace(/\s*Governance$/i, '')}</legend>
          ${rows.map(k => `
          <label class="xd-manual-row">
            <span class="xd-manual-name">${escapeHtml(k.name)}<small>Target ${k.target}${k.unit === '%' || k.unit === 'x' || String(k.unit).startsWith('/') ? k.unit : ' ' + k.unit} &middot; ${k.direction === 'lower_is_better' ? 'lower is better' : 'higher is better'}</small></span>
            <span class="xd-manual-input">
              <input type="number" step="any" inputmode="decimal" class="form-input" name="${escapeHtml(k.id)}" value="${saved[k.id] !== undefined ? saved[k.id] : ''}" ${k.min !== undefined ? `min="${k.min}"` : ''} ${k.max !== undefined ? `max="${k.max}"` : ''} aria-label="${escapeHtml(k.name)}">
              <em>${escapeHtml(k.unit)}</em>
            </span>
          </label>`).join('')}
        </fieldset>`;
      }).join('')}
    </form>`;

  document.getElementById('btn-manual-cancel').addEventListener('click', () => { box.innerHTML = ''; });
  document.getElementById('manual-entry-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const map = {};
    new FormData(e.target).forEach((value, key) => {
      if (String(value).trim() !== '') map[key] = Number(value);
    });
    if (Object.keys(map).length === 0) {
      showPipelineError('Enter at least one value before checking.');
      return;
    }
    processExtractedData(quarterId, map, 'Manual entry', onDataIngested);
  });
  box.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * Runs validation pipeline on extracted metrics and renders audit report
 */
function processExtractedData(quarterId, extractedMap, sourceFileName, onDataIngested) {
  const tenant = getActiveTenant();
  const validationResults = runValidationPipeline(extractedMap, tenant.kpiFramework);
  currentPipelineResults = {
    ...validationResults,
    scope: `${tenant.id}|${quarterId}`,
    sourceFileName,
    isIngested: false
  };

  // Update Stepper to indicate stage 2 and 3 active
  const s1 = document.getElementById('pstep-1');
  const s2 = document.getElementById('pstep-2');
  const s3 = document.getElementById('pstep-3');
  const c1 = document.getElementById('pconn-1');
  const c2 = document.getElementById('pconn-2');
  if (s1) s1.classList.add('completed');
  if (c1) c1.classList.add('active');
  if (s2) s2.classList.add('completed');
  if (c2) c2.classList.add('active');
  if (s3) s3.classList.add('active');

  renderValidationReport(quarterId, currentPipelineResults, onDataIngested);
}

/**
 * Renders the Pipeline Extraction & Range Validation Audit Table
 */
function renderValidationReport(quarterId, pipelineResults, onDataIngested) {
  const container = document.getElementById('pipeline-validation-container');
  if (!container) return;

  const currentRole = getActiveRole();
  const canUpload = RBAC.canUploadData(currentRole.id);
  const currentQObj = QUARTERS.find(q => q.id === quarterId) || { label: quarterId };

  container.innerHTML = `
    ${pipelineResults.isIngested ? `
      <div class="glass-card success-banner-card" style="margin-bottom: 20px; padding: 18px 24px; border-left: 4px solid var(--accent-green); background: rgba(47, 191, 143, 0.08); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;">
        <div>
          <h4 style="color: var(--accent-green); margin: 0 0 6px 0; display: flex; align-items: center; gap: 8px; font-size: 16px;">
            <i class="fas fa-check-circle"></i> Quarterly Operational Data Successfully Ingested!
          </h4>
          <p style="margin: 0; color: var(--text-dim); font-size: 13px;">
            Ingested <strong>${pipelineResults.outcome?.verifiedMetricsCount || pipelineResults.validCount} verified metrics</strong> into <strong>${currentQObj.label}</strong>. Recalculated OGPI: <strong style="color: var(--accent-teal); font-size: 14px;">${pipelineResults.outcome?.newOgpiScore ?? 'Updated'}/100</strong>.
          </p>
        </div>
        <div style="display: flex; gap: 10px;">
          <button class="btn-primary" id="btn-jump-dashboard" style="font-size: 12px; padding: 8px 14px;">
            <i class="fas fa-chart-line"></i> View Executive Dashboard
          </button>
          <button class="btn-secondary" id="btn-jump-ml" style="font-size: 12px; padding: 8px 14px;">
            <i class="fas fa-microchip"></i> See risk &amp; trends
          </button>
        </div>
      </div>
    ` : ''}

    <div class="validation-report-card glass-card">
      <div class="report-header">
        <div>
          <h3><i class="fas fa-check-double text-teal"></i> Pipeline Extraction & Range Validation Audit</h3>
          <p>Source Document: <strong>${pipelineResults.sourceFileName}</strong> • Target Quarter: <strong>${currentQObj.label}</strong></p>
        </div>
        <div class="audit-summary-badges">
          <span class="badge green"><i class="fas fa-check"></i> ${pipelineResults.validCount} Valid</span>
          <span class="badge amber"><i class="fas fa-exclamation-triangle"></i> ${pipelineResults.warningCount} Warnings</span>
          <span class="badge ${pipelineResults.errorCount > 0 ? 'red' : 'blue'}">${pipelineResults.errorCount} Errors</span>
          <span class="badge blue">${pipelineResults.missingCount || 0} Not reported</span>
        </div>
      </div>

      <!-- Ingestion Action Bar -->
      <div class="ingestion-action-bar">
        <div class="ingestion-info">
          <i class="fas fa-info-circle text-teal"></i>
          <span>${pipelineResults.isIngested
            ? `Saved to ${currentQObj.label}. Every score and forecast now uses these figures.`
            : (pipelineResults.isReadyForIngestion
                ? `${pipelineResults.acceptedCount} values passed the checks and are ready to save.${pipelineResults.missingCount ? ` ${pipelineResults.missingCount} measures were not reported and will be left out of the score.` : ''}`
                : (pipelineResults.blockers || []).join(' '))}</span>
        </div>
        ${pipelineResults.isIngested ? `
          <button class="btn-primary" id="btn-commit-ingestion" style="background: rgba(47, 191, 143,0.18); border: 1px solid var(--accent-green); color: var(--accent-green); cursor: default;" disabled>
            <i class="fas fa-check-double"></i> Ingested into OGPI Engine (${currentQObj.label})
          </button>
        ` : `
          <button class="btn-primary" id="btn-commit-ingestion" ${!canUpload ? 'disabled title="Requires HR Manager, Business Analyst, or CGO role to save data"' : ''} ${!pipelineResults.isReadyForIngestion ? 'disabled title="Fix the issues listed before saving"' : ''}>
            <i class="fas fa-database"></i> Save ${pipelineResults.acceptedCount} values to ${currentQObj.label}
          </button>
          ${!canUpload ? '<span class="rbac-lock-note"><i class="fas fa-lock text-amber"></i> Data ingestion requires upload authorization</span>' : ''}
        `}
      </div>

      <!-- Verification Audit Table -->
      <div class="table-responsive">
        <table class="pipeline-audit-table">
          <thead>
            <tr>
              <th>Status</th>
              <th>KPI Metric</th>
              <th>Dimension</th>
              <th>Extracted Value</th>
              <th>Target Benchmark</th>
              <th>Normalized Score</th>
              <th>Validation Rule Check</th>
            </tr>
          </thead>
          <tbody>
            ${pipelineResults.auditRows.map(row => `
              <tr class="audit-row-${row.severity.toLowerCase()}">
                <td>
                  <span class="badge ${row.severity === 'VALID' ? 'green' : row.severity === 'WARNING' ? 'amber' : row.severity === 'MISSING' ? 'blue' : 'red'}">
                    ${row.severity === 'MISSING' ? 'NOT REPORTED' : row.severity}
                  </span>
                </td>
                <td>
                  <strong>${row.kpiName}</strong>
                  <div class="kpi-id-sub">${row.kpiId}</div>
                </td>
                <td><span class="dim-pill dim-pill-${row.dimension}">${row.dimension.toUpperCase()}</span></td>
                <td><strong class="extracted-val">${row.severity === 'MISSING' ? '—' : `${escapeHtml(row.extractedVal)} ${row.unit}`}</strong></td>
                <td>${row.target} ${row.unit}</td>
                <td>
                  <div class="score-pill-row">
                    ${row.normalizedScore === null ? '<span class="text-dim">—</span>' : `<span class="norm-score ${row.normalizedScore >= 80 ? 'green' : row.normalizedScore >= 65 ? 'amber' : 'red'}">
                      ${row.normalizedScore}/100
                    </span>`}
                  </div>
                </td>
                <td><small class="text-dim">${row.message}</small></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Commit Ingestion Handler
  const commitBtn = document.getElementById('btn-commit-ingestion');
  if (commitBtn && !pipelineResults.isIngested) {
    commitBtn.addEventListener('click', () => {
      if (!canUpload || !pipelineResults.isReadyForIngestion) return; // role and validation guard
      const outcome = commitPipelineToTenant(quarterId, pipelineResults.verifiedMap);
      if (outcome) {
        pipelineResults.isIngested = true;
        pipelineResults.outcome = outcome;
        updatePipelineStepper(true);
        renderValidationReport(quarterId, pipelineResults, onDataIngested);
        if (onDataIngested) {
          onDataIngested(outcome);
        }
      }
    });
  }

  // Navigation Jump Handlers
  document.getElementById('btn-jump-dashboard')?.addEventListener('click', () => {
    document.getElementById('nav-dashboard')?.click();
  });
  document.getElementById('btn-jump-ml')?.addEventListener('click', () => {
    document.getElementById('nav-ml-risk')?.click();
  });
}

/**
 * Renders TAB 4: Risk & trends (unusual movements, score change, trend outlook, what-if)
 */
export function renderMLRiskWorkspace(quarterId) {
  const container = document.getElementById('tab-content');
  if (!container) return;

  if (renderNoDataState(container, quarterId, {
    title: 'No risk analysis yet',
    body: 'Risk and trends are calculated from the figures you report. Add this quarter to see unusual movements and a what-if calculator; trends appear once three quarters are in.'
  })) return;

  const tenant = getActiveTenant();
  const nQuarters = getReportedQuarterIds().filter(id => id <= quarterId).length;
  const anomalies = detectAnomalies(quarterId);
  const change = explainScoreChange(quarterId);
  const outlook = forecastNextQuarter(quarterId);
  const dimName = id => shortDimension((GOVERNANCE_DIMENSIONS.find(d => d.id === id) || {}).name || id);
  const fv = (v, unit) => formatValue(v, unit);
  const signed = n => `${n > 0 ? '+' : ''}${n}`;
  const qLabel = id => (QUARTERS.find(q => q.id === id) || { label: id }).label.split(' (')[0];
  const sevChip = s => s === 'Critical' ? 'red' : s === 'High' ? 'amber' : 'blue';
  const r1 = n => Math.round(n * 10) / 10;
  const topDriver = change.available ? change.rows.find(r => r1(r.effect) !== 0) : null;

  /* ---- why the score moved: diverging bars ---- */
  const moved = change.available ? change.rows.filter(r => Math.round(r.effect * 10) !== 0) : [];
  const shown = moved.slice(0, 12);
  const maxEffect = Math.max(0.1, ...shown.map(r => Math.abs(r.effect)));
  const rest = change.available ? Math.round((change.rows.slice(shown.length).reduce((s, r) => s + r.effect, 0) + change.other) * 10) / 10 : 0;

  /* ---- what-if inputs grouped by area ---- */
  const current = (tenant.quarterlyData || {})[quarterId] || {};
  const fw = (tenant.kpiFramework || []).filter(k => k.enabled !== false && current[k.id] !== undefined);

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Risk &amp; trends</h2>
        <p>Calculated from the ${nQuarters} quarter${nQuarters === 1 ? '' : 's'} ${escapeHtml(tenant.name)} has reported up to ${qLabel(quarterId)}. Every number here can be traced back to those figures; where there is not enough history, the screen says so instead of guessing.</p>
      </div>
    </div>

    <div class="xd-tiles-grid xr-tiles">
      <article class="xd-tile glass-card">
        <header><span class="xd-tile-label">Unusual movements</span><span class="xd-chip ${anomalies.length ? 'amber' : 'green'}"><i></i>${anomalies.length ? 'Review' : 'None'}</span></header>
        <div class="xd-tile-value ${anomalies.length ? 'bad' : 'good'}">${anomalies.length}</div>
        <p>${anomalies.length ? 'Measures that got clearly worse than their own history, or fell into the at-risk band.' : nQuarters <= MIN_HISTORY_FOR_STATS ? `Nothing is in the at-risk band. Statistical checks start once ${MIN_HISTORY_FOR_STATS} earlier quarters exist.` : 'No measure moved unusually or fell into the at-risk band.'}</p>
      </article>
      <article class="xd-tile glass-card">
        <header><span class="xd-tile-label">Change since last quarter</span>${change.available ? `<span class="xd-chip ${change.change >= 0 ? 'green' : 'red'}"><i></i>${change.change >= 0 ? 'Up' : 'Down'}</span>` : ''}</header>
        <div class="xd-tile-value ${change.available ? (change.change >= 0 ? 'good' : 'bad') : ''}">${change.available ? signed(change.change) : '&ndash;'}<small>${change.available ? 'pts' : ''}</small></div>
        <p>${change.available ? (topDriver ? `Biggest single cause: <strong>${escapeHtml(topDriver.name)}</strong> (${signed(r1(topDriver.effect))} pts).` : 'No single measure moved the score noticeably.') : 'Appears once a second quarter is reported.'}</p>
      </article>
      <article class="xd-tile glass-card">
        <header><span class="xd-tile-label">${qLabel(outlook.targetQuarterId)} if trends continue</span>${outlook.available ? '<span class="xd-chip blue"><i></i>Trend estimate</span>' : ''}</header>
        <div class="xd-tile-value">${outlook.available ? outlook.projectedScore : '&ndash;'}<small>${outlook.available ? '/ 100' : ''}</small></div>
        <p>${outlook.available ? `From each measure's straight-line trend over the last ${outlook.quartersUsed} quarters. ${outlook.watch.length ? `<strong>${outlook.watch.length}</strong> measure${outlook.watch.length === 1 ? ' is' : 's are'} heading into a worse band.` : 'No measure is heading into a worse band.'}` : `Needs ${outlook.needMore} more quarter${outlook.needMore === 1 ? '' : 's'} of figures before a trend means anything.`}</p>
      </article>
    </div>

    <section class="glass-card xr-panel">
      <header class="xd-panel-head"><div>
        <h3>Why the score moved</h3>
        <p>${change.available ? `From ${change.before} in ${qLabel(change.previousId)} to ${change.after} in ${qLabel(quarterId)}. Each bar is one measure's exact share of that change, so the bars add up to the total.` : 'Shows which measures raised or lowered the overall score. Needs two reported quarters.'}</p>
      </div></header>
      ${change.available ? (shown.length ? `
      <div class="xr-bars" role="list">
        ${shown.map(r => `
        <div class="xr-bar-row" role="listitem">
          <div class="xr-bar-name">${escapeHtml(r.name)}<small>${escapeHtml(dimName(r.dimension))} &middot; ${escapeHtml(fv(r.before, r.unit))} &rarr; ${escapeHtml(fv(r.after, r.unit))}</small></div>
          <div class="xr-bar-track"><span class="xr-bar ${r.effect >= 0 ? 'up' : 'down'}" style="--w:${(Math.abs(r.effect) / maxEffect * 50).toFixed(1)}%"></span></div>
          <div class="xr-bar-val ${r.effect >= 0 ? 'good' : 'bad'}">${signed(Math.round(r.effect * 10) / 10)}</div>
        </div>`).join('')}
        ${Math.abs(rest) >= 0.1 ? `<div class="xr-bar-row xr-bar-rest"><div class="xr-bar-name">Everything else<small>${moved.length > shown.length ? `${moved.length - shown.length} smaller movement${moved.length - shown.length === 1 ? '' : 's'}` : 'Rounding'}${change.coverageChanged ? ', plus measures reported in only one of the two quarters' : ''}</small></div><div class="xr-bar-track"></div><div class="xr-bar-val">${signed(rest)}</div></div>` : ''}
      </div>` : '<p class="xd-empty-note">No measure changed enough to move the overall score.</p>') : ''}
    </section>

    <section class="glass-card xr-panel">
      <header class="xd-panel-head"><div>
        <h3>Unusual movements</h3>
        <p>A measure is listed when it is at least two standard deviations worse than its average over earlier quarters (checked once ${MIN_HISTORY_FOR_STATS} earlier quarters exist), or when it falls into the at-risk band. Improvements are never listed here.</p>
      </div></header>
      ${anomalies.length ? `
      <ul class="xa-list xr-anoms">
        ${anomalies.map(a => `
        <li>
          <div><strong>${escapeHtml(a.kpiName)}</strong> <span class="muted">${escapeHtml(dimName(a.dimension))}</span>
            <div class="muted">${escapeHtml(a.detail)} Now ${escapeHtml(fv(a.currentValue, a.unit))}.</div></div>
          <span class="xd-chip ${sevChip(a.severity)}"><i></i>${a.severity}</span>
        </li>`).join('')}
      </ul>` : '<p class="xd-empty-note">Nothing unusual this quarter.</p>'}
    </section>

    <section class="glass-card xr-panel">
      <header class="xd-panel-head"><div>
        <h3>Trend outlook for ${qLabel(outlook.targetQuarterId)}</h3>
        <p>${outlook.available ? `A straight line fitted to each measure's figures (least squares). The range is where the next figure should fall 8 times out of 10 if the trend holds; it is shown once a measure has four quarters, because with three it is too wide to mean anything. This is an extrapolation, not a promise.` : 'Each measure needs at least three quarters of figures before a trend can be drawn.'}</p>
      </div></header>
      ${outlook.available ? `
      ${outlook.watch.length ? `<p class="xr-watch"><strong>Watch:</strong> ${outlook.watch.map(m => `${escapeHtml(m.name)} (${STATUS_WORD[m.statusNow].toLowerCase()} &rarr; ${STATUS_WORD[m.statusNext].toLowerCase()})`).join('; ')}.</p>` : ''}
      <div class="table-responsive">
        <table class="actions-table xr-table">
          <thead><tr><th>Measure</th><th>Area</th><th class="num">Now</th><th class="num">Trend estimate</th><th class="num">Likely range</th><th>Band</th></tr></thead>
          <tbody>
            ${outlook.measures.slice().sort((a, b) => (b.worsening - a.worsening) || a.dimension.localeCompare(b.dimension)).map(m => `
            <tr>
              <td>${escapeHtml(m.name)}</td>
              <td>${escapeHtml(dimName(m.dimension))}</td>
              <td class="num">${escapeHtml(fv(m.last, m.unit))}</td>
              <td class="num ${m.worsening ? 'bad' : ''}">${escapeHtml(fv(m.forecast, m.unit))}</td>
              <td class="num muted">${m.low === null ? 'needs 4 quarters' : `${escapeHtml(fv(m.low, m.unit))} &ndash; ${escapeHtml(fv(m.high, m.unit))}`}</td>
              <td><span class="xd-chip ${m.statusNext}"><i></i>${STATUS_WORD[m.statusNext]}</span></td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>` : `<p class="xd-empty-note">${nQuarters} of 3 quarters reported so far.</p>`}
    </section>

    <section class="glass-card xr-panel" id="xr-whatif">
      <header class="xd-panel-head"><div>
        <h3>What if</h3>
        <p>Change any figure to see what ${qLabel(quarterId)}'s overall score would have been. Use it to judge how much an action has to achieve before it moves the score. Nothing you type here is saved.</p>
      </div>
      <div class="xr-whatif-result" aria-live="polite">
        <span class="muted">Overall</span> <strong id="xr-wi-before">${analyzeQuarter(quarterId).ogpiScore}</strong>
        <i class="fas fa-arrow-right text-dim"></i> <strong id="xr-wi-after">${analyzeQuarter(quarterId).ogpiScore}</strong>
        <span id="xr-wi-delta" class="muted">(no change)</span>
        <button class="btn-secondary btn-sm" id="xr-wi-reset" type="button">Reset</button>
      </div></header>
      <div class="xr-whatif-grid">
        ${GOVERNANCE_DIMENSIONS.filter(d => fw.some(k => k.dimension === d.id)).map(d => `
        <fieldset class="xr-wi-group">
          <legend>${escapeHtml(shortDimension(d.name))} <span class="muted" data-dim-score="${d.id}"></span></legend>
          ${fw.filter(k => k.dimension === d.id).map(k => `
          <label class="xr-wi-row" for="xr-wi-${escapeHtml(k.id)}">
            <span>${escapeHtml(k.name)}</span>
            <span class="xr-wi-input"><input type="number" step="any" class="form-input" id="xr-wi-${escapeHtml(k.id)}" data-kpi="${escapeHtml(k.id)}" data-base="${current[k.id]}" value="${current[k.id]}" ${k.min !== undefined ? `min="${k.min}"` : ''} ${k.max !== undefined ? `max="${k.max}"` : ''}><em>${escapeHtml(k.unit)}</em></span>
          </label>`).join('')}
        </fieldset>`).join('')}
      </div>
    </section>
  `;

  /* ---- what-if wiring ---- */
  const inputs = [...container.querySelectorAll('#xr-whatif input[data-kpi]')];
  const recalc = () => {
    const overrides = {};
    inputs.forEach(i => {
      const changed = i.value !== '' && Number(i.value) !== Number(i.dataset.base);
      i.classList.toggle('xr-changed', changed);
      if (changed && !Number.isNaN(Number(i.value))) overrides[i.dataset.kpi] = Number(i.value);
    });
    const sim = simulateScenario(quarterId, overrides);
    document.getElementById('xr-wi-after').textContent = sim.after.ogpiScore;
    const d = document.getElementById('xr-wi-delta');
    d.textContent = Object.keys(overrides).length ? `(${signed(sim.change)} pts, ${Object.keys(overrides).length} figure${Object.keys(overrides).length === 1 ? '' : 's'} changed)` : '(no change)';
    d.className = sim.change > 0 ? 'text-green' : sim.change < 0 ? 'text-red' : 'muted';
    GOVERNANCE_DIMENSIONS.forEach(dm => {
      const el = container.querySelector(`[data-dim-score="${dm.id}"]`);
      const a = sim.before.dimensions[dm.id], b = sim.after.dimensions[dm.id];
      if (el && a && a.hasData) el.textContent = a.score === b.score ? `${a.score}` : `${a.score} → ${b.score}`;
    });
  };
  inputs.forEach(i => i.addEventListener('input', recalc));
  document.getElementById('xr-wi-reset')?.addEventListener('click', () => { inputs.forEach(i => { i.value = i.dataset.base; }); recalc(); });
  recalc();
}

/**
 * Renders TAB 5: GenAI Policy Copilot & Evidence-Based Recommendations
 */
export function renderAIRAGWorkspace(quarterId, onConvertToAction) {
  const container = document.getElementById('tab-content');
  if (!container) return;

  const tenant = getActiveTenant();
  const currentRole = getActiveRole();
  const canConfigAI = RBAC.canConfigureAI(currentRole.id);
  if (renderNoDataState(container, quarterId, {
    title: 'No recommendations yet',
    body: 'Recommendations are written from the figures you report. Add this quarter\'s data and they will appear here, ranked by how much each would lift the overall score.'
  })) return;
  const summary = generateAIExecutiveSummary(quarterId);
  const ragDocs = searchRAGDocuments("");
  const copilotAnalysis = getComparativeAnalysis(quarterId).current;
  const weakestArea = Object.values(copilotAnalysis.dimensions).filter(d => d.hasData).sort((a, b) => a.score - b.score)[0];
  const weakestShort = weakestArea ? weakestArea.name.replace(/\s*Governance$/i, '') : 'our weakest area';

  // Policy preset templates (from intelligence.js concept — wired inline for direct access)
  const policyPresets = [
    {
      id: 'data',
      label: 'National Data Localization',
      icon: 'database',
      text: 'Draft National Data Localization Framework. Objective: Secure personal citizen records within regional storage hubs. Mandates: All personal identifiers, biometric records, and primary medical logs must reside on national soil. Cross-border transit of metadata requires explicit approval from the Governance Board.'
    },
    {
      id: 'health',
      label: 'AI in Public Health Systems',
      icon: 'hospital-user',
      text: 'Draft Framework for AI Deployment in Public Health Systems. Objective: Enable predictive diagnostic tools within regional clinics. Mandates: Clinical systems may process imagery and lab profiles using pre-cleared, unbiased convolutional neural networks. Patient opt-in is requested at check-in.'
    }
  ];

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>GenAI Policy Copilot &amp; Evidence-Based Recommendations</h2>
        <p>Recommendations and answers are built from ${escapeHtml(tenant.name)}'s reported figures for this quarter and the policy documents you have added.</p>
      </div>
      <div class="header-action-group">
        <span class="badge blue"><i class="fas fa-database"></i> Based on your reported data</span>
      </div>
    </div>

    <!-- Scripted sample: shown only inside the demo organisation -->
    <div class="policy-presets-card glass-card" ${tenant.isDemo ? '' : 'hidden style="display:none"'}>
      <div class="section-title-row">
        <h3><i class="fas fa-file-alt text-teal"></i> Policy Compliance Quick-Test <span class="badge amber">Demo sample</span></h3>
        <p>Load a sample policy draft to instantly run a governance gap analysis. <em>${canConfigAI ? '' : '<span class="rbac-lock-note"><i class="fas fa-lock text-amber"></i> AI configuration requires CGO or Analyst role</span>'}</em></p>
      </div>
      <div class="preset-chips-row">
        ${policyPresets.map(p => `
          <button class="btn-preset-policy" data-preset-id="${p.id}">
            <i class="fas fa-${p.icon} text-teal"></i> ${p.label}
          </button>
        `).join('')}
      </div>
      <div id="policy-analysis-output" class="policy-analysis-output"></div>
    </div>

    <!-- AI Executive Verdict Banner -->
    <div class="ai-verdict-banner glass-card">
      <div class="verdict-icon"><i class="fas fa-brain"></i></div>
      <div class="verdict-body">
        <h3>AI Executive Governance Briefing</h3>
        <p class="verdict-text">${summary.executiveVerdict}</p>
        <div class="verdict-meta">
          <span><i class="fas fa-book text-teal"></i> Policy documents on file: <strong>${ragDocs.length}</strong></span>
          <span><i class="fas fa-check text-green"></i> Measures reported: <strong>${copilotAnalysis.coverage.reported} of ${copilotAnalysis.coverage.expected}</strong></span>
        </div>
      </div>
    </div>

    <!-- Structured Recommendations Ready for 1-Click Action Conversion -->
    <div class="recommendations-section">
      <div class="section-title-row">
        <h3><i class="fas fa-lightbulb text-amber"></i> Evidence-Based Governance Recommendations</h3>
        <p>Convert recommendations into tracked closed-loop management actions with 1 click</p>
      </div>

      ${summary.structuredRecommendations.length === 0 ? `
        <div class="glass-card xd-inline-empty"><i class="fas fa-circle-check text-green"></i> Every reported measure is in the healthy band this quarter, so there is nothing to recommend.</div>` : ''}
      <div class="rec-cards-grid">
        ${summary.structuredRecommendations.map(rec => `
          <div class="rec-card glass-card">
            <div class="rec-card-header">
              <span class="badge ${rec.priority === 'Critical' ? 'red' : 'amber'}">${rec.priority.toUpperCase()}</span>
              <span class="dim-pill dim-pill-${rec.dimension}">${rec.dimension.toUpperCase()}</span>
            </div>
            <h4 class="rec-title">${rec.title}</h4>
            <p class="rec-rationale">${rec.rationale}</p>
            <div class="rec-policy-box">
              <i class="fas fa-book-bookmark text-teal"></i>
              <span>Policy Citation: <strong>${rec.policyCitation}</strong></span>
            </div>
            <div class="rec-impact-row">
              <span class="impact-pill"><i class="fas fa-chart-line text-green"></i> Impact: <strong>${rec.projectedImpact.ogpiImpact}</strong></span>
              <span>Owner: <strong>${rec.owner}</strong></span>
            </div>
            <button class="btn-primary btn-convert-action" data-rec-id="${rec.id}">
              <i class="fas fa-plus-circle"></i> Convert to Action Item
            </button>
          </div>
        `).join('')}
      </div>
    </div>

    <!-- GenAI Interactive Assistant Chat + RAG Documents Explorer -->
    <div class="copilot-rag-split-grid">
      <!-- Interactive Chat Copilot -->
      <div class="copilot-chat-card glass-card">
        <div class="chat-header">
          <i class="fas fa-robot text-teal"></i>
          <div>
            <h4>Interactive Governance Copilot</h4>
            <p>Ask policy and KPI diagnosis questions grounded in institutional documentation</p>
          </div>
        </div>

        <div class="chat-preset-prompts">
          <button class="prompt-chip" data-q="Explain our overall score this quarter.">Explain this quarter</button>
          <button class="prompt-chip" data-q="What should we prioritise next?">What to prioritise</button>
          <button class="prompt-chip" data-q="How is ${escapeHtml(weakestShort)} doing?">${escapeHtml(weakestShort)}</button>
        </div>

        <div class="chat-messages-container" id="chat-messages">
          <div class="chat-bubble ai">
            <div class="chat-sender">ORGINTEL Copilot</div>
            <p>Hello! I am your institutional governance assistant for <strong>${tenant.name}</strong>. I answer from the figures you have reported for this quarter and any policies you have added. How can I help you today?</p>
          </div>
        </div>

        <form id="copilot-input-form" class="chat-input-bar">
          <input type="text" id="copilot-input" placeholder="Ask a governance policy or metric inquiry..." class="chat-text-input">
          <button type="submit" class="btn-primary"><i class="fas fa-paper-plane"></i></button>
        </form>
      </div>

      <!-- Policy knowledge base: the organisation's own documents -->
      <div class="rag-docs-card glass-card">
        <div class="rag-header">
          <i class="fas fa-folder-tree text-teal"></i>
          <div>
            <h4>Policy knowledge base</h4>
            <p>${tenant.isDemo ? 'Sample policies bundled with the demo organisation.' : 'Your policies. The assistant quotes these when they match a question or a recommendation.'}</p>
          </div>
        </div>
        ${canConfigAI ? `
        <form id="policy-doc-form" class="xd-doc-form">
          <input type="text" id="policy-doc-title" class="form-input" placeholder="Policy title, e.g. Staff Retention Policy" maxlength="120" required>
          <textarea id="policy-doc-text" class="form-input" rows="3" placeholder="Paste the policy text or its key rules" required></textarea>
          <button type="submit" class="btn-secondary btn-sm"><i class="fas fa-plus"></i> Add policy</button>
        </form>` : ''}
        <div class="rag-docs-list">
          ${ragDocs.length === 0 ? `<p class="xd-empty-note">No policy documents yet.${canConfigAI ? ' Add one above to have it cited.' : ''}</p>` : ''}
          ${ragDocs.map(doc => `
            <div class="rag-doc-item">
              <div class="doc-item-top">
                <span class="badge blue">${escapeHtml(doc.category)}</span>
                <span class="doc-id">${escapeHtml(doc.id)}</span>
                ${canConfigAI && String(doc.id).startsWith('DOC-') ? `<button class="xd-link xd-doc-remove" data-doc-id="${escapeHtml(doc.id)}" title="Remove this policy">Remove</button>` : ''}
              </div>
              <h5 class="doc-title">${escapeHtml(doc.title)}</h5>
              <p class="doc-snippet">${escapeHtml(doc.snippet)}</p>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  // Policy knowledge base: add and remove the organisation's own documents
  document.getElementById('policy-doc-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = document.getElementById('policy-doc-title').value.trim();
    const text = document.getElementById('policy-doc-text').value.trim();
    if (!title || !text) return;
    const doc = addPolicyDocument({ title, text });
    logAuditActivity("POLICY_DOCUMENT_ADDED", `Added policy document: ${doc.title}`, `${text.length} characters.`);
    renderAIRAGWorkspace(quarterId, onConvertToAction);
  });
  document.querySelectorAll('.xd-doc-remove').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-doc-id');
      if (removePolicyDocument(id)) {
        logAuditActivity("POLICY_DOCUMENT_REMOVED", `Removed policy document ${id}`, "");
        renderAIRAGWorkspace(quarterId, onConvertToAction);
      }
    });
  });

  // Action Conversion Event Listeners
  document.querySelectorAll('.btn-convert-action').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const recId = e.currentTarget.getAttribute('data-rec-id');
      const rec = summary.structuredRecommendations.find(r => r.id === recId);
      if (rec) {
        const action = createAction({
          quarter: quarterId,
          dimension: rec.dimension,
          kpiId: rec.kpiId,
          title: rec.title,
          owner: rec.owner,
          targetDate: rec.targetDate,
          status: 'Approved',
          priority: rec.priority,
          policyCitation: rec.policyCitation,
          description: rec.rationale,
          projectedImpact: rec.projectedImpact
        });
        e.currentTarget.disabled = true;
        e.currentTarget.innerHTML = `<i class="fas fa-check"></i> Converted to Action (${action.id})`;
        e.currentTarget.classList.add('btn-converted');
        onConvertToAction(action);
      }
    });
  });

  // Copilot Chat Listeners
  const chatForm = document.getElementById('copilot-input-form');
  const chatInput = document.getElementById('copilot-input');
  const chatMessages = document.getElementById('chat-messages');

  function handleUserQuestion(qText) {
    if (!qText.trim()) return;

    // Append User message
    const userMsg = document.createElement('div');
    userMsg.className = 'chat-bubble user';
    userMsg.innerHTML = `<div class="chat-sender">You</div><p>${escapeHtml(qText)}</p>`;
    chatMessages.appendChild(userMsg);

    // Generate AI Answer
    const response = askAIGovernanceAssistant(qText, quarterId);

    const aiMsg = document.createElement('div');
    aiMsg.className = 'chat-bubble ai';
    aiMsg.innerHTML = `
      <div class="chat-sender">ORGINTEL Copilot <small>${response.timestamp}</small></div>
      <p>${escapeHtml(response.answer).replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</p>
      ${response.citedDocument ? `<div class="chat-citation-tag">
        <i class="fas fa-bookmark text-teal"></i> Policy cited: <strong>${escapeHtml(response.citedDocument.title)}</strong>
      </div>` : ''}
    `;
    chatMessages.appendChild(aiMsg);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = chatInput.value.trim();
    if (q) {
      handleUserQuestion(q);
      chatInput.value = '';
    }
  });

  document.querySelectorAll('.prompt-chip').forEach(chip => {
    chip.addEventListener('click', (e) => {
      const q = e.target.getAttribute('data-q');
      handleUserQuestion(q);
    });
  });

  // Policy Preset Quick-Test (intelligence.js presets)
  const policyAnalysisResults = {
    data: {
      score: 68, statusText: 'Moderate Compliance Risk',
      risks: [
        { severity: 'danger', param: 'Cross-Border Transfer Audit', desc: 'Double-key cryptographic clearance creates severe operational overhead.' },
        { severity: 'warning', param: 'Consent Revocation', desc: 'No clear mechanism for citizens to request local data purge.' },
        { severity: 'success', param: 'Data Portability', desc: 'Strict regional storage guarantees sovereign jurisdiction over biometric files.' }
      ],
      recs: [
        { title: 'Harmonize Transfer Auditing', desc: 'Replace dual-key approval with risk-based bilateral transfer framework.' },
        { title: 'Incorporate Purge Provisions', desc: 'Add explicit right-to-be-forgotten steps and standard JSON data exports.' }
      ]
    },
    health: {
      score: 85, statusText: 'Strong Alignment & Low Risk',
      risks: [
        { severity: 'success', param: 'AI Risk-Categorization', desc: 'CNN models strictly pre-cleared for structural bias before deployment.' },
        { severity: 'warning', param: 'Consent Revocation', desc: 'No clear pathway for digital opt-out after diagnostic simulation.' },
        { severity: 'warning', param: 'Audit Frequency', desc: 'Voluntary audits every two years may lead to compliance gaps.' }
      ],
      recs: [
        { title: 'Digital Consent Portal', desc: 'Enable online portal for retrospective revocation of diagnostic data sharing.' },
        { title: 'Mandate Annual Audits', desc: 'Standardize audit frequencies to annually for safety-critical medical models.' }
      ]
    }
  };

  document.querySelectorAll('.btn-preset-policy').forEach(btn => {
    btn.addEventListener('click', () => {
      const presetId = btn.getAttribute('data-preset-id');
      const result = policyAnalysisResults[presetId];
      if (!result) return;
      const outputEl = document.getElementById('policy-analysis-output');
      if (!outputEl) return;
      const severityClass = { danger: 'red', warning: 'amber', success: 'green' };
      outputEl.innerHTML = `
        <div class="policy-result-card">
          <div class="policy-result-header">
            <span class="policy-score-badge ${result.score >= 80 ? 'green' : result.score >= 65 ? 'amber' : 'red'}">
              Compliance Score: ${result.score}/100
            </span>
            <span>${result.statusText}</span>
          </div>
          <div class="policy-risks-grid">
            ${result.risks.map(r => `
              <div class="policy-risk-item policy-risk-${severityClass[r.severity] || 'amber'}">
                <strong>${r.param}</strong>
                <p>${r.desc}</p>
              </div>
            `).join('')}
          </div>
          <div class="policy-recs-list">
            <h5>Recommendations:</h5>
            ${result.recs.map(r => `<div class="policy-rec-item"><strong>${r.title}:</strong> ${r.desc}</div>`).join('')}
          </div>
        </div>
      `;
    });
  });
}

/**
 * Renders TAB 6: Closed-Loop Action & Impact Board
 * Includes Next-Quarter Intervention Measurement comparing Q2 Baseline vs Q3 Verified Actuals!
 */
export function renderActionBoardView(quarterId) {
  const container = document.getElementById('tab-content');
  if (!container) return;

  const tenant = getActiveTenant();
  const currentRole = getActiveRole();
  const canApprove = RBAC.canApproveActions(currentRole.id);
  const actions = getAllActions();
  const hasQuarterData = tenantHasData(quarterId);
  const closedLoop = measureGovernanceInterventionImpact(quarterId);
  const quarter = QUARTERS.find(q => q.id === quarterId) || { label: quarterId };
  const unitVal = (v, unit) => (unit === '%' || unit === 'x' || String(unit || '').startsWith('/')) ? `${v}${unit}` : `${v} ${unit || ''}`.trim();
  const statusWord = { green: 'Healthy', amber: 'Needs attention', red: 'At risk' };

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Actions and impact</h2>
        <p>Track corrective actions, then check against the next quarter's figures whether they worked.</p>
      </div>
    </div>

    <!-- Closed loop: this quarter against the next reported quarter -->
    <div class="intervention-measurement-banner glass-card">
      ${closedLoop.available ? `
      <div class="measurement-header-row">
        <div class="meas-badge-wrap">
          <span class="badge ${closedLoop.ogpiRecoveryPoints > 0 ? 'green' : closedLoop.ogpiRecoveryPoints < 0 ? 'red' : 'blue'}"><i class="fas fa-chart-line"></i> Measured result</span>
          <h3>${closedLoop.sourceQuarterId} compared with ${closedLoop.targetQuarterId}</h3>
        </div>
        <div class="meas-roi-badge">${closedLoop.improvedCount} measures improved &middot; ${closedLoop.worsenedCount} worsened</div>
      </div>

      <div class="measurement-comparison-grid">
        <div class="meas-box pre-intervention">
          <div class="box-title">${closedLoop.sourceQuarterId}</div>
          <div class="meas-score text-${closedLoop.preStatus === 'green' ? 'green' : closedLoop.preStatus === 'amber' ? 'amber' : 'red'}">${closedLoop.preInterventionOgpi}</div>
          <p>${statusWord[closedLoop.preStatus] || ''}. ${closedLoop.actionsTrackedCount} action${closedLoop.actionsTrackedCount === 1 ? '' : 's'} recorded for this quarter, ${closedLoop.actionsCompletedCount} in progress or completed.</p>
        </div>

        <div class="meas-delta-arrow">
          <div class="delta-circle text-${closedLoop.ogpiRecoveryPoints >= 0 ? 'green' : 'red'}">
            <i class="fas fa-arrow-${closedLoop.ogpiRecoveryPoints >= 0 ? 'up' : 'down'}"></i>
            <span>${closedLoop.ogpiRecoveryPoints > 0 ? '+' : ''}${closedLoop.ogpiRecoveryPoints}</span>
          </div>
          <small>points</small>
        </div>

        <div class="meas-box post-intervention">
          <div class="box-title">${closedLoop.targetQuarterId}</div>
          <div class="meas-score text-${closedLoop.postStatus === 'green' ? 'green' : closedLoop.postStatus === 'amber' ? 'amber' : 'red'}">${closedLoop.postInterventionOgpi}</div>
          <p>${statusWord[closedLoop.postStatus] || ''}. These are the figures reported for the following quarter.</p>
        </div>
      </div>

      <div class="kpi-variance-recovery-section">
        <h4><i class="fas fa-list-check text-teal"></i> What changed most${closedLoop.keyMetricComparisons.some(m => m.wasTargeted) ? ' (measures targeted by an action are listed first)' : ''}</h4>
        <div class="recovery-metrics-grid">
          ${closedLoop.keyMetricComparisons.map(m => `
            <div class="metric-recovery-card">
              <div class="rec-metric-name">${escapeHtml(m.name)}${m.wasTargeted ? ' <span class="badge blue">Targeted</span>' : ''}</div>
              <div class="rec-vals-row">
                <span>${closedLoop.sourceQuarterId}: ${unitVal(m.beforeVal, m.unit)}</span>
                <i class="fas fa-arrow-right text-dim"></i>
                <span class="text-${m.scoreDelta > 0 ? 'green' : m.scoreDelta < 0 ? 'red' : 'muted'}">${closedLoop.targetQuarterId}: ${unitVal(m.afterVal, m.unit)}</span>
              </div>
              <p class="rec-summary"><i class="fas fa-${m.scoreDelta > 0 ? 'check text-green' : m.scoreDelta < 0 ? 'xmark text-red' : 'minus text-dim'}"></i> ${escapeHtml(m.summary)}</p>
            </div>
          `).join('')}
        </div>
        <p class="xd-empty-note">A change between two quarters shows what happened, not why. Compare it with the actions below before crediting or blaming them.</p>
      </div>` : `
      <div class="xd-pending">
        <span class="xd-empty-icon"><i class="fas fa-hourglass-half"></i></span>
        <div>
          <h3>${getAllActions().some(x => x.actualOutcome && x.actualOutcome.verifiedIn === quarterId) ? `Earlier actions were checked against ${quarter.label.split(' (')[0]}` : 'Not verified yet'}</h3>
          <p>${getAllActions().some(x => x.actualOutcome && x.actualOutcome.verifiedIn === quarterId) ? `Their results are in the Result column below. Actions raised in ${quarter.label.split(' (')[0]} will be checked when the following quarter is reported.` : escapeHtml(closedLoop.reason)}</p>
          ${!hasQuarterData ? `<button class="btn-primary btn-sm" id="btn-actions-upload"><i class="fas fa-cloud-arrow-up"></i> Add ${quarter.label.split(' (')[0]} data</button>` : ''}
        </div>
      </div>`}
    </div>

    <!-- Action register -->
    <div class="actions-list-section glass-card">
      <div class="actions-list-header">
        <h3><i class="fas fa-tasks text-teal"></i> Action register (${actions.length})</h3>
        ${!canApprove ? '<span class="rbac-lock-note"><i class="fas fa-lock text-amber"></i> Only a Chief Governance Officer or HR Manager can add or update actions</span>' : ''}
      </div>

      ${canApprove ? `
      <form id="new-action-form" class="xd-action-form">
        <input type="text" id="new-action-title" class="form-input" placeholder="What needs to happen?" maxlength="140" required>
        <select id="new-action-dim" class="form-input" aria-label="Area">
          ${GOVERNANCE_DIMENSIONS.map(d => `<option value="${d.id}">${d.name.replace(/\s*Governance$/i, '')}</option>`).join('')}
        </select>
        <input type="text" id="new-action-owner" class="form-input" placeholder="Owner" maxlength="80" required>
        <select id="new-action-priority" class="form-input" aria-label="Priority">
          <option>High</option><option>Critical</option><option>Medium</option>
        </select>
        <input type="date" id="new-action-date" class="form-input" aria-label="Target date">
        <button type="submit" class="btn-primary"><i class="fas fa-plus"></i> Add action</button>
      </form>` : ''}

      ${actions.length === 0 ? `
      <p class="xd-empty-note">No actions yet. Add one above, or open the Policy Copilot and convert a recommendation into an action.</p>` : `
      <div class="table-responsive">
        <table class="actions-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Status</th>
              <th>Action</th>
              <th>Area</th>
              <th>Priority</th>
              <th>Owner</th>
              <th>Raised in</th>
              <th>Projected effect</th>
              <th>Result</th>
              <th>Update</th>
            </tr>
          </thead>
          <tbody>
            ${actions.map(act => `
              <tr data-action-id="${escapeHtml(act.id)}">
                <td><strong>${escapeHtml(act.id)}</strong></td>
                <td>
                  <span class="badge ${act.status === 'Completed' ? 'green' : act.status === 'In Progress' ? 'amber' : 'blue'}">${escapeHtml(act.status)}</span>
                </td>
                <td>
                  <strong>${escapeHtml(act.title)}</strong>
                  <p class="act-desc-sub">${escapeHtml(act.description || '')}</p>
                  ${act.policyCitation && act.policyCitation !== 'No policy document on file' ? `<small class="text-dim"><i class="fas fa-book"></i> ${escapeHtml(act.policyCitation)}</small>` : ''}
                </td>
                <td><span class="dim-pill dim-pill-${escapeHtml(act.dimension)}">${escapeHtml(String(act.dimension).toUpperCase())}</span></td>
                <td><span class="badge ${act.priority === 'Critical' ? 'red' : act.priority === 'High' ? 'amber' : 'blue'}">${escapeHtml(act.priority)}</span></td>
                <td><small>${escapeHtml(act.owner)}</small>${act.targetDate ? `<br><small class="text-dim">due ${escapeHtml(act.targetDate)}</small>` : ''}</td>
                <td><small>${escapeHtml(act.quarter)}</small></td>
                <td>${act.projectedImpact && act.projectedImpact.ogpiImpact ? `<strong class="text-green">${escapeHtml(act.projectedImpact.ogpiImpact)}</strong>` : '<small class="text-dim">Not estimated</small>'}</td>
                <td>${act.actualOutcome && act.actualOutcome.verdict
                  ? `<span class="xd-chip ${act.actualOutcome.verdict === 'improved' ? 'green' : act.actualOutcome.verdict === 'worsened' ? 'red' : 'blue'}"><i></i>${escapeHtml(act.actualOutcome.verdict)}</span><br><small class="text-dim">${escapeHtml(act.actualOutcome.measure || '')}: ${escapeHtml(act.actualOutcome.before)} to ${escapeHtml(act.actualOutcome.after)} (${escapeHtml(act.actualOutcome.verifiedIn)})</small>`
                  : (act.actualOutcome && act.actualOutcome.gain ? `<small>${escapeHtml(act.actualOutcome.gain)}</small>` : '<small class="text-dim">Checked when the next quarter is reported</small>')}</td>
                <td>
                  <select class="action-status-dropdown" data-action-id="${escapeHtml(act.id)}" aria-label="Status of ${escapeHtml(act.id)}">
                    <option value="Draft" ${act.status === 'Draft' ? 'selected' : ''}>Draft</option>
                    <option value="Approved" ${act.status === 'Approved' ? 'selected' : ''}>Approved</option>
                    <option value="In Progress" ${act.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                    <option value="Completed" ${act.status === 'Completed' ? 'selected' : ''}>Completed</option>
                  </select>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>`}
    </div>
  `;

  document.getElementById('btn-actions-upload')?.addEventListener('click', () => document.getElementById('nav-pipeline')?.click());

  // Status changes, gated by role
  document.querySelectorAll('.action-status-dropdown').forEach(sel => {
    if (!canApprove) {
      sel.disabled = true;
      sel.title = "Only a Chief Governance Officer or HR Manager can update actions";
      return;
    }
    sel.addEventListener('change', (e) => {
      updateActionStatus(e.target.getAttribute('data-action-id'), e.target.value);
      renderActionBoardView(quarterId);
    });
  });

  // New action
  document.getElementById('new-action-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!canApprove) return;
    const title = document.getElementById('new-action-title').value.trim();
    const owner = document.getElementById('new-action-owner').value.trim();
    if (!title || !owner) return;
    createAction({
      quarter: quarterId,
      dimension: document.getElementById('new-action-dim').value,
      title,
      owner,
      priority: document.getElementById('new-action-priority').value,
      targetDate: document.getElementById('new-action-date').value || null,
      status: 'Approved'
    });
    renderActionBoardView(quarterId);
  });
}

/**
 * Renders Notification Tray Drawer
 */
export function renderNotificationDrawer(onClose, onNavigateTab) {
  const container = document.getElementById('notification-tray');
  if (!container) return;

  const notifs = getNotifications();

  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="drawer-header">
      <div class="drawer-title">
        <i class="fas fa-bell text-teal"></i>
        <h4>Governance Alerts & Notifications</h4>
      </div>
      <div class="drawer-actions">
        <button class="btn-xs btn-outline" id="btn-mark-all-read">Mark all as read</button>
        <button class="modal-close-btn" id="drawer-close-x">&times;</button>
      </div>
    </div>

    <div class="drawer-body">
      ${notifs.length === 0 ? '<p class="text-muted p-4">No active notifications.</p>' : ''}
      ${notifs.map(n => `
        <div class="notif-item ${n.isRead ? 'read' : 'unread'} notif-border-${n.severity.toLowerCase()}" data-tab="${n.linkTab}" data-notif-id="${n.id}">
          <div class="notif-top-row">
            <span class="badge ${n.severity === 'CRITICAL' ? 'red' : n.severity === 'WARNING' ? 'amber' : n.severity === 'SUCCESS' ? 'green' : 'blue'}">
              ${n.severity}
            </span>
            <small class="notif-time">${n.timestamp}</small>
          </div>
          <div class="notif-item-title">${n.title}</div>
          <p class="notif-item-msg">${n.message}</p>
        </div>
      `).join('')}
    </div>
  `;

  document.getElementById('drawer-close-x').addEventListener('click', () => {
    container.classList.add('hidden');
    onClose();
  });

  document.getElementById('btn-mark-all-read').addEventListener('click', () => {
    markAllNotificationsAsRead();
    renderNotificationDrawer(onClose, onNavigateTab);
  });

  document.querySelectorAll('.notif-item').forEach(item => {
    item.addEventListener('click', (e) => {
      const notifId = e.currentTarget.getAttribute('data-notif-id');
      const tab = e.currentTarget.getAttribute('data-tab');
      markNotificationAsRead(notifId);
      container.classList.add('hidden');
      onNavigateTab(tab);
    });
  });
}

/**
 * Renders Live AI Settings & Database Backup Modal
 */
export function renderAISettingsModal(onClose, onSaved) {
  const modalContainer = document.getElementById('global-modal-container');
  if (!modalContainer) return;

  const currentSettings = getAISettings();

  modalContainer.classList.remove('hidden');
  modalContainer.innerHTML = `
    <div class="modal-dialog glass-card">
      <div class="modal-header">
        <div class="modal-title-wrap">
          <i class="fas fa-sliders text-teal"></i>
          <div>
            <h3>Platform Settings & Live GenAI Configuration</h3>
            <p>Configure Bring-Your-Own-Key (BYOK) AI models and manage enterprise database persistence</p>
          </div>
        </div>
        <button class="modal-close-btn" id="modal-settings-close-x">&times;</button>
      </div>

      <form id="ai-settings-form" class="modal-body">
        <div class="form-group">
          <label><i class="fas fa-brain"></i> Active AI Generation Provider</label>
          <div class="provider-radio-group">
            <label class="radio-pill ${currentSettings.provider === 'deterministic' ? 'active' : ''}">
              <input type="radio" name="aiProvider" value="deterministic" ${currentSettings.provider === 'deterministic' ? 'checked' : ''}>
              <span><strong>ORGINTEL RAG Engine</strong> (Built-in Zero-Hallucination)</span>
            </label>
            <label class="radio-pill ${currentSettings.provider === 'gemini' ? 'active' : ''}">
              <input type="radio" name="aiProvider" value="gemini" ${currentSettings.provider === 'gemini' ? 'checked' : ''}>
              <span><strong>Google Gemini API</strong> (Live Reasoning)</span>
            </label>
            <label class="radio-pill ${currentSettings.provider === 'openai' ? 'active' : ''}">
              <input type="radio" name="aiProvider" value="openai" ${currentSettings.provider === 'openai' ? 'checked' : ''}>
              <span><strong>OpenAI GPT-4o API</strong> (Live Reasoning)</span>
            </label>
          </div>
        </div>

        <div id="gemini-config-box" class="form-section ${currentSettings.provider === 'gemini' ? '' : 'hidden'}">
          <div class="form-row">
            <div class="form-group flex-2">
              <label for="input-gemini-key">Google Gemini API Key</label>
              <input type="password" id="input-gemini-key" class="form-input" placeholder="AIzaSy..." value="${currentSettings.geminiApiKey || ''}">
            </div>
            <div class="form-group flex-1">
              <label for="select-gemini-model">Model</label>
              <select id="select-gemini-model" class="form-input">
                <option value="gemini-1.5-flash" ${currentSettings.geminiModel === 'gemini-1.5-flash' ? 'selected' : ''}>gemini-1.5-flash</option>
                <option value="gemini-1.5-pro" ${currentSettings.geminiModel === 'gemini-1.5-pro' ? 'selected' : ''}>gemini-1.5-pro</option>
              </select>
            </div>
          </div>
        </div>

        <div id="openai-config-box" class="form-section ${currentSettings.provider === 'openai' ? '' : 'hidden'}">
          <div class="form-row">
            <div class="form-group flex-2">
              <label for="input-openai-key">OpenAI API Key</label>
              <input type="password" id="input-openai-key" class="form-input" placeholder="sk-..." value="${currentSettings.openaiApiKey || ''}">
            </div>
            <div class="form-group flex-1">
              <label for="select-openai-model">Model</label>
              <select id="select-openai-model" class="form-input">
                <option value="gpt-4o" ${currentSettings.openaiModel === 'gpt-4o' ? 'selected' : ''}>gpt-4o</option>
                <option value="gpt-4o-mini" ${currentSettings.openaiModel === 'gpt-4o-mini' ? 'selected' : ''}>gpt-4o-mini</option>
              </select>
            </div>
          </div>
        </div>

        <div class="database-tools-box">
          <div class="tools-title"><i class="fas fa-database text-teal"></i> Enterprise Database Persistence</div>
          <div class="tools-buttons-row">
            <button type="button" class="btn-secondary btn-xs" id="btn-export-db">
              <i class="fas fa-file-export"></i> Backup Database (.json)
            </button>
            <label class="btn-secondary btn-xs file-btn-label">
              <i class="fas fa-file-import"></i> Restore Backup
              <input type="file" id="input-restore-db" accept=".json" class="file-hidden-input">
            </label>
            <button type="button" class="btn-secondary btn-xs btn-danger-soft" id="btn-reset-db">
              <i class="fas fa-trash-can"></i> Reset Database
            </button>
          </div>
        </div>

        <div class="modal-footer">
          <button type="button" class="btn-secondary" id="modal-settings-cancel">Cancel</button>
          <button type="submit" class="btn-primary"><i class="fas fa-check"></i> Save Settings</button>
        </div>
      </form>
    </div>
  `;

  // Toggle API boxes on radio change
  document.querySelectorAll('input[name="aiProvider"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      document.querySelectorAll('.radio-pill').forEach(p => p.classList.remove('active'));
      e.target.closest('.radio-pill').classList.add('active');

      const val = e.target.value;
      document.getElementById('gemini-config-box').classList.toggle('hidden', val !== 'gemini');
      document.getElementById('openai-config-box').classList.toggle('hidden', val !== 'openai');
    });
  });

  // Backup handlers
  document.getElementById('btn-export-db').addEventListener('click', () => {
    exportDatabaseBackup();
  });

  document.getElementById('input-restore-db').addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const res = importDatabaseBackup(evt.target.result);
        if (res.success) { toastSuccess(res.message); setTimeout(() => location.reload(), 1200); }
        else toastError(res.message);
      };
      reader.readAsText(e.target.files[0]);
    }
  });

  document.getElementById('btn-reset-db').addEventListener('click', () => {
    if (STORAGE_MODE === 'server') {
      toast("Your organisation's data is kept on the server and cannot be reset from here. To remove a quarter, use \"Clear this quarter\" on the Quarterly Data tab.", 'warn', { duration: 9000 });
      return;
    }
    if (confirm("Reset the demo data in this browser to its starting state?")) {
      resetDatabaseToDefaults();
      location.reload();
    }
  });

  document.getElementById('modal-settings-close-x').addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    onClose();
  });

  document.getElementById('modal-settings-cancel').addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    onClose();
  });

  document.getElementById('ai-settings-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const provider = document.querySelector('input[name="aiProvider"]:checked').value;
    const geminiApiKey = document.getElementById('input-gemini-key')?.value.trim() || '';
    const geminiModel = document.getElementById('select-gemini-model')?.value || 'gemini-1.5-flash';
    const openaiApiKey = document.getElementById('input-openai-key')?.value.trim() || '';
    const openaiModel = document.getElementById('select-openai-model')?.value || 'gpt-4o';

    updateAISettings({
      provider,
      geminiApiKey,
      geminiModel,
      openaiApiKey,
      openaiModel
    });

    logAuditActivity("SETTINGS_UPDATE", `Updated AI generation provider to ${provider.toUpperCase()}`, "Provider credentials updated.");
    modalContainer.classList.add('hidden');
    onSaved();
  });
}

/**
 * Renders SaaS Subscription Plan Tier Modal
 */
export function renderSaaSPlansModal(onClose) {
  const modalContainer = document.getElementById('global-modal-container');
  if (!modalContainer) return;

  modalContainer.classList.remove('hidden');
  modalContainer.innerHTML = `
    <div class="modal-dialog glass-card max-w-plans">
      <div class="modal-header">
        <div class="modal-title-wrap">
          <i class="fas fa-crown text-amber"></i>
          <div>
            <h3>ORGINTEL Enterprise SaaS Subscription</h3>
            <p>Institutional tiering, dedicated models, and regulatory compliance SLAs</p>
          </div>
        </div>
        <button class="modal-close-btn" id="modal-plans-close-x">&times;</button>
      </div>

      <div class="plans-grid">
        <!-- Starter Plan -->
        <div class="plan-card">
          <div class="plan-name">Starter Pilot</div>
          <div class="plan-price">₹0 <span>/ month</span></div>
          <p class="plan-desc">For small teams evaluating institutional governance frameworks</p>
          <ul class="plan-features">
            <li><i class="fas fa-check text-green"></i> 1 Organization Tenant</li>
            <li><i class="fas fa-check text-green"></i> Standard Sector Frameworks</li>
            <li><i class="fas fa-check text-green"></i> Excel/CSV Data Ingestion</li>
            <li><i class="fas fa-check text-green"></i> Unusual-movement alerts</li>
            <li class="disabled"><i class="fas fa-times text-muted"></i> Live LLM Reasoning</li>
            <li class="disabled"><i class="fas fa-times text-muted"></i> Executive Board PDF Filings</li>
          </ul>
          <button class="btn-secondary btn-plan" disabled>Active Pilot</button>
        </div>

        <!-- Pro Plan -->
        <div class="plan-card">
          <div class="plan-name">Professional</div>
          <div class="plan-price">₹499 <span>/ month</span></div>
          <p class="plan-desc">For mid-market enterprises requiring quarterly predictive modeling</p>
          <ul class="plan-features">
            <li><i class="fas fa-check text-green"></i> Up to 5 Organizations</li>
            <li><i class="fas fa-check text-green"></i> Fully Customizable KPI Master</li>
            <li><i class="fas fa-check text-green"></i> Excel & PDF Ingestion Pipeline</li>
            <li><i class="fas fa-check text-green"></i> Trend outlook and what-if calculator</li>
            <li><i class="fas fa-check text-green"></i> GenAI Evidence Recommendations</li>
            <li class="disabled"><i class="fas fa-times text-muted"></i> Multi-tier RBAC & Audit Trails</li>
          </ul>
          <button class="btn-secondary btn-plan">Select Plan</button>
        </div>

        <!-- Enterprise Cloud (Current) -->
        <div class="plan-card active-tier">
          <div class="tier-pill">CURRENT ACTIVE PLAN</div>
          <div class="plan-name">Enterprise Cloud</div>
          <div class="plan-price">₹1,499 <span>/ month</span></div>
          <p class="plan-desc">Complete institutional governance, BYOK live AI, and compliance</p>
          <ul class="plan-features">
            <li><i class="fas fa-check text-green"></i> Unlimited Organizations & Departments</li>
            <li><i class="fas fa-check text-green"></i> Sector-Tailored Recommendation Engine</li>
            <li><i class="fas fa-check text-green"></i> Real-Time Range Validation Audit</li>
            <li><i class="fas fa-check text-green"></i> Bring-Your-Own-Key Gemini / OpenAI</li>
            <li><i class="fas fa-check text-green"></i> Closed-Loop Intervention ROI Tracker</li>
            <li><i class="fas fa-check text-green"></i> Immutable Audit Trail & Board PDF Exports</li>
          </ul>
          <button class="btn-primary btn-plan"><i class="fas fa-check"></i> Active Subscription</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('modal-plans-close-x').addEventListener('click', () => {
    modalContainer.classList.add('hidden');
    onClose();
  });
}

/**
 * Renders the Automation tab: how figures arrive, what happens when they do, who is told, and who has access.
 */
export async function renderAutomationView(quarterId) {
  const container = document.getElementById('tab-content');
  if (!container) return;
  const tenant = getActiveTenant();
  const role = getActiveRole().id;

  if (STORAGE_MODE !== 'server') {
    container.innerHTML = `
      <div class="view-header"><div>
        <h2>Automation</h2>
        <p>Connect a data source once. After that, figures arrive, are assessed and are reported without anyone opening the app.</p>
      </div></div>
      <section class="xd-empty glass-card">
        <span class="xd-empty-icon"><i class="fas fa-plug"></i></span>
        <h2>${tenant.isDemo ? 'Automation is switched off in the demo' : 'Automation needs the ORGINTEL server'}</h2>
        <p>${tenant.isDemo
          ? 'The demo organisation uses fixed sample data, so there is nothing to connect. Create an account to link your own sheet, invite your team and receive briefings.'
          : 'This copy is running without the server, so it cannot fetch a sheet on a schedule or send email. Start it with "npm start" and sign in.'}</p>
        <ol class="xd-empty-steps">
          <li><strong>Collect.</strong> A linked spreadsheet is read on a schedule, or other systems push figures through the data API.</li>
          <li><strong>Assess.</strong> Every new figure is validated and scored the moment it arrives, and alerts are raised for anything that slipped.</li>
          <li><strong>Verify.</strong> Earlier actions are checked against the new quarter and marked improved, unchanged or worsened.</li>
          <li><strong>Brief.</strong> An executive briefing is written and emailed when a quarter is complete.</li>
        </ol>
      </section>`;
    return;
  }

  container.innerHTML = `<div class="view-header"><div><h2>Automation</h2><p>Loading&hellip;</p></div></div>`;
  let auto, team;
  try {
    [auto, team] = await Promise.all([api('GET', `/api/orgs/${tenant.id}/automation`), api('GET', `/api/orgs/${tenant.id}/team`), refreshFromServer()]);
  } catch (err) {
    container.innerHTML = `<div class="glass-card xd-file-error" role="alert"><i class="fas fa-triangle-exclamation"></i><div><strong>Automation settings could not be loaded</strong><p>${escapeHtml(err.message)}</p></div></div>`;
    return;
  }
  if (document.querySelector('.nav-btn.active')?.dataset.tab !== 'automation') return;   // the user moved on while loading

  const canSource = ['cgo', 'analyst'].includes(role);
  const canSync = ['cgo', 'analyst', 'hr_manager'].includes(role);
  const isAdmin = role === 'cgo';
  const when = iso => iso ? new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never';
  const last = auto.source.lastResult;
  const verifiedActions = getAllActions().filter(a => a.actualOutcome && a.actualOutcome.automatic);
  const lastBrief = auto.briefings[0];
  const origin = window.location.origin;
  const dot = state => `<span class="xa-dot ${state}"></span>`;

  const steps = [
    { n: 1, title: 'Collect', state: auto.source.enabled ? (last && !last.ok ? 'bad' : 'on') : (auto.apiKey.exists ? 'on' : 'off'),
      text: auto.source.enabled ? `Linked sheet checked every ${auto.source.intervalHours === 168 ? 'week' : auto.source.intervalHours === 24 ? 'day' : auto.source.intervalHours + ' hours'}. Last check ${when(auto.source.lastSyncAt)}.` : auto.apiKey.exists ? 'Figures arrive through the data API.' : 'No source connected yet. Figures are added by hand.' },
    { n: 2, title: 'Assess', state: auto.reportedQuarters.length ? 'on' : 'off',
      text: auto.reportedQuarters.length ? `${auto.reportedQuarters.length} quarter${auto.reportedQuarters.length === 1 ? '' : 's'} scored. New figures are validated and scored as they arrive.` : 'Runs automatically as soon as the first figures arrive.' },
    { n: 3, title: 'Verify', state: verifiedActions.length ? 'on' : 'off',
      text: verifiedActions.length ? `${verifiedActions.length} action${verifiedActions.length === 1 ? '' : 's'} checked against the following quarter.` : 'Each action is checked when the next quarter is reported.' },
    { n: 4, title: 'Brief', state: (auto.delivery.recipients.length && auto.email.configured) || auto.delivery.webhookSet ? 'on' : (lastBrief ? 'warn' : 'off'),
      text: lastBrief ? `Last briefing ${when(lastBrief.createdAt)} for ${lastBrief.quarterId}.${!auto.delivery.recipients.length && !auto.delivery.webhookSet ? ' No recipients are set, so it is kept here only.' : !auto.email.configured && auto.delivery.recipients.length ? ' Email is not set up on the server, so it was not emailed.' : ''}` : 'Written and sent when a quarter is complete.' }
  ];

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Automation</h2>
        <p>Connect a data source once. After that, figures for ${escapeHtml(tenant.name)} arrive, are assessed and are reported without anyone opening the app.</p>
      </div>
    </div>

    <div class="xa-flow-grid">
      ${steps.map(s => `
      <div class="xa-step glass-card ${s.state}">
        <div class="xa-step-top"><span class="xa-step-n">${s.n}</span><strong>${s.title}</strong>${dot(s.state)}</div>
        <p>${escapeHtml(s.text)}</p>
      </div>`).join('')}
    </div>

    <div class="xa-cols-grid">
      <!-- Linked sheet -->
      <section class="glass-card xa-card">
        <header class="xd-panel-head"><div>
          <h3><i class="fas fa-table"></i> Linked spreadsheet</h3>
          <p>Keep your figures in a Google Sheet or an Excel Online workbook: one row per measure, one column per quarter. ORGINTEL reads it on a schedule.</p>
        </div></header>
        <form id="xa-source-form" class="xa-form">
          <label for="xa-source-url">Sheet link</label>
          <input type="url" id="xa-source-url" class="form-input" placeholder="https://docs.google.com/spreadsheets/d/..." value="${escapeHtml(auto.source.url)}" ${canSource ? '' : 'disabled'}>
          <div class="xa-row">
            <label for="xa-source-interval">Check</label>
            <select id="xa-source-interval" class="form-input" ${canSource ? '' : 'disabled'}>
              ${[[1, 'every hour'], [6, 'every 6 hours'], [24, 'every day'], [168, 'every week']].map(([v, t]) => `<option value="${v}" ${auto.source.intervalHours === v ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
            <button type="submit" class="btn-primary" ${canSource ? '' : 'disabled title="Only a Chief Governance Officer or Business Analyst can change the source"'}><i class="fas fa-link"></i> Save link</button>
            <button type="button" class="btn-secondary" id="xa-sync-now" ${canSync && auto.source.url ? '' : 'disabled'}><i class="fas fa-rotate"></i> Sync now</button>
          </div>
        </form>
        <div id="xa-source-result" class="xa-result">
          ${last ? (last.ok
            ? `<p class="ok"><i class="fas fa-circle-check"></i> Last check ${when(last.at)}: ${last.acceptedCount} values read across ${(last.quartersFound || []).join(', ') || 'no quarters'}, ${last.changedCount} changed.</p>
               ${last.errorCount ? `<p class="warn"><i class="fas fa-triangle-exclamation"></i> ${last.errorCount} value${last.errorCount === 1 ? ' was' : 's were'} rejected and not saved:</p><ul>${(last.errors || []).slice(0, 6).map(e => `<li>${escapeHtml(e.measure)} (${escapeHtml(e.quarter)}, row ${e.row}): ${escapeHtml(e.reason)}</li>`).join('')}</ul>` : ''}
               ${(last.unmatched || []).length ? `<p class="muted">Rows that did not match a measure were ignored: ${last.unmatched.slice(0, 6).map(escapeHtml).join(', ')}.</p>` : ''}
               ${last.message ? `<p class="warn">${escapeHtml(last.message)}</p>` : ''}`
            : `<p class="bad"><i class="fas fa-circle-xmark"></i> Last check ${when(last.at)} failed: ${escapeHtml(last.error)}</p>`) : '<p class="muted">Not checked yet.</p>'}
        </div>
        <details class="xa-how">
          <summary>How to set this up</summary>
          <ol>
            <li><a href="/api/orgs/${encodeURIComponent(tenant.id)}/automation/template" class="xd-link" download>Download the sheet template</a> and import it into Google Sheets (File &gt; Import), or open it in Excel Online.</li>
            <li>Type each quarter's figures into its column. Add a new column, headed like <code>2027-Q1</code>, when a new quarter starts.</li>
            <li>Share the sheet as <strong>Anyone with the link can view</strong>, then paste its link above. Only use this for figures you are comfortable keeping behind an unlisted link.</li>
          </ol>
        </details>
      </section>

      <!-- Data API -->
      <section class="glass-card xa-card">
        <header class="xd-panel-head"><div>
          <h3><i class="fas fa-code"></i> Data API</h3>
          <p>For HR, finance or project systems that can send figures themselves. Each request is validated exactly like an upload.</p>
        </div></header>
        <div class="xa-result">
          ${auto.apiKey.exists
            ? `<p class="ok"><i class="fas fa-key"></i> A key beginning <code>${escapeHtml(auto.apiKey.prefix)}</code> was created ${when(auto.apiKey.createdAt)}. Last used: ${when(auto.apiKey.lastUsedAt)}.</p>`
            : '<p class="muted">No key yet.</p>'}
          <div id="xa-key-reveal"></div>
        </div>
        <div class="xa-row">
          <button class="btn-secondary" id="xa-key-create" ${isAdmin ? '' : 'disabled title="Only the Chief Governance Officer can manage keys"'}><i class="fas fa-key"></i> ${auto.apiKey.exists ? 'Replace key' : 'Create key'}</button>
          ${auto.apiKey.exists ? `<button class="btn-secondary btn-danger-soft" id="xa-key-revoke" ${isAdmin ? '' : 'disabled'}><i class="fas fa-ban"></i> Revoke</button>` : ''}
        </div>
        <details class="xa-how" ${auto.apiKey.exists ? 'open' : ''}>
          <summary>Example request</summary>
          <pre class="xa-code">curl -X POST ${escapeHtml(origin)}/api/ingest \\
  -H "Authorization: Bearer YOUR_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"quarter": "${escapeHtml(quarterId)}", "values": {"hr_attrition": 9.1, "cust_csat": 88}}'</pre>
          <p class="muted">Measure ids are listed in the Sector Framework tab and in the sheet template.</p>
        </details>
      </section>

      <!-- Executive briefing -->
      <section class="glass-card xa-card">
        <header class="xd-panel-head"><div>
          <h3><i class="fas fa-envelope-open-text"></i> Executive briefing</h3>
          <p>When a quarter is complete, a briefing is written from its figures and sent. No one has to open the app to produce it.</p>
        </div></header>
        <form id="xa-delivery-form" class="xa-form">
          <label for="xa-recipients">Send to (email addresses, separated by commas)</label>
          <input type="text" id="xa-recipients" class="form-input" placeholder="ceo@company.com, board@company.com" value="${escapeHtml(auto.delivery.recipients.join(', '))}" ${isAdmin ? '' : 'disabled'}>
          <label for="xa-webhook">Chat webhook (optional: Slack or Teams incoming webhook)</label>
          <input type="url" id="xa-webhook" class="form-input" placeholder="${auto.delivery.webhookSet ? 'A webhook is saved. Paste a new one to replace it.' : 'https://hooks.slack.com/services/...'}" ${isAdmin ? '' : 'disabled'}>
          <label class="xa-check"><input type="checkbox" id="xa-autosend" ${auto.delivery.autoSend ? 'checked' : ''} ${isAdmin ? '' : 'disabled'}> Send automatically when a quarter's figures are complete</label>
          <label class="xa-check"><input type="checkbox" id="xa-ai" ${auto.delivery.aiNarrative ? 'checked' : ''} ${isAdmin ? '' : 'disabled'}> Have an AI model write the summary paragraph ${auto.ai.configured ? `(${escapeHtml(auto.ai.provider)})` : ''}</label>
          <div class="xa-row">
            <button type="submit" class="btn-primary" ${isAdmin ? '' : 'disabled title="Only the Chief Governance Officer can change delivery"'}><i class="fas fa-floppy-disk"></i> Save delivery</button>
            <button type="button" class="btn-secondary" id="xa-brief-now" ${canSource && auto.reportedQuarters.length ? '' : 'disabled'}><i class="fas fa-wand-magic-sparkles"></i> Generate now</button>
            <button type="button" class="btn-secondary" id="xa-brief-send" ${isAdmin && auto.reportedQuarters.length ? '' : 'disabled'}><i class="fas fa-paper-plane"></i> Generate and send</button>
          </div>
        </form>
        <div class="xa-result">
          ${auto.email.configured ? `<p class="ok"><i class="fas fa-circle-check"></i> Email is set up on the server (from ${escapeHtml(auto.email.from)}).</p>` : `<p class="warn"><i class="fas fa-triangle-exclamation"></i> Email is not set up on the server, so briefings are kept here but not emailed. ${escapeHtml(auto.email.reason)}</p>`}
          ${auto.ai.configured ? '' : `<p class="muted">${escapeHtml(auto.ai.reason)} Until then the summary is generated by rule from the same figures.</p>`}
        </div>
        <h4 class="xa-sub">Briefings</h4>
        ${auto.briefings.length === 0 ? '<p class="xd-empty-note">None yet. The first one is created when a full quarter of figures arrives.</p>' : `
        <ul class="xa-list">
          ${auto.briefings.map(b => `
          <li>
            <div>
              <strong>${escapeHtml(b.quarterId)}</strong> <span class="xd-chip ${b.status}"><i></i>${b.score}</span>
              <span class="muted">${when(b.createdAt)} &middot; ${b.trigger === 'automatic' ? 'automatic' : 'on request'} &middot; ${b.summarySource === 'ai' ? 'AI summary' : 'rule-based summary'}</span>
              <div class="muted">${b.deliveries.length ? b.deliveries.map(d => `${d.channel}: ${d.ok ? 'sent' : 'not sent'}`).join(' &middot; ') : 'not sent'}</div>
            </div>
            <button class="btn-secondary btn-sm xa-brief-view" data-id="${escapeHtml(b.id)}">View</button>
          </li>`).join('')}
        </ul>`}
      </section>

      <!-- Team -->
      <section class="glass-card xa-card">
        <header class="xd-panel-head"><div>
          <h3><i class="fas fa-users"></i> Team</h3>
          <p>Everyone here works on the same organisation data. A role decides what each person can change.</p>
        </div></header>
        <ul class="xa-list">
          ${team.members.map(m => `
          <li>
            <div>
              <strong>${escapeHtml(m.name || 'Unknown')}</strong>${m.userId === team.you ? ' <span class="muted">(you)</span>' : ''}${m.isOwner ? ' <span class="badge blue">Owner</span>' : ''}
              <div class="muted">${m.email ? `<a href="mailto:${escapeHtml(m.email)}">${escapeHtml(m.email)}</a>` : ''}</div>
            </div>
            ${team.canManage && !m.isOwner ? `
            <div class="xa-row">
              <select class="form-input xa-role" data-user="${escapeHtml(m.userId)}" aria-label="Role of ${escapeHtml(m.name || '')}">
                ${USER_ROLES.map(r => `<option value="${r.id}" ${r.id === m.role ? 'selected' : ''}>${r.name}</option>`).join('')}
              </select>
              <button class="btn-secondary btn-sm btn-danger-soft xa-remove" data-user="${escapeHtml(m.userId)}" data-name="${escapeHtml(m.name || '')}">Remove</button>
            </div>` : `<span class="muted">${escapeHtml(m.roleName)}</span>`}
          </li>`).join('')}
        </ul>
        ${team.canManage ? `
        <h4 class="xa-sub">Invite a colleague</h4>
        <form id="xa-invite-form" class="xa-row">
          <select id="xa-invite-role" class="form-input" aria-label="Role for the invite">
            ${USER_ROLES.map(r => `<option value="${r.id}">${r.name}</option>`).join('')}
          </select>
          <button type="submit" class="btn-primary"><i class="fas fa-user-plus"></i> Create invite</button>
        </form>
        <p class="muted">Each invite works once and expires after 14 days. The person signs up with the link and joins this organisation in the role you chose.</p>
        ${team.invites.length ? `<ul class="xa-list">${team.invites.map(i => `
          <li>
            <div><strong>${escapeHtml(i.roleName)}</strong> <span class="muted">expires ${new Date(i.expiresAt).toLocaleDateString()}</span>
              <div><code class="xa-invite-link">${escapeHtml(`${origin}/index.html?auth=signup&invite=${i.code}`)}</code></div></div>
            <div class="xa-row"><button class="btn-secondary btn-sm xa-copy" data-text="${escapeHtml(`${origin}/index.html?auth=signup&invite=${i.code}`)}">Copy link</button>
              <button class="btn-secondary btn-sm btn-danger-soft xa-revoke" data-code="${escapeHtml(i.code)}">Revoke</button></div>
          </li>`).join('')}</ul>` : ''}` : '<p class="muted">Only the Chief Governance Officer can invite or remove people.</p>'}
      </section>
    </div>

    <p class="xd-empty-note xa-audit"><i class="fas fa-link"></i> Audit trail: ${auto.audit.intact ? `${auto.audit.entries} entries, chain intact.` : `<strong class="text-red">chain broken at entry ${escapeHtml(auto.audit.brokenAt)}.</strong>`} Every automated step above is recorded there.</p>
  `;

  const rerender = () => renderAutomationView(quarterId);
  const resultBox = document.getElementById('xa-source-result');
  const busy = (btn, on) => { if (btn) { btn.disabled = on; btn.classList.toggle('is-busy', on); } };
  const showError = (box, err) => { if (box) box.insertAdjacentHTML('afterbegin', `<p class="bad" role="alert"><i class="fas fa-circle-xmark"></i> ${escapeHtml(err.message)}</p>`); };
  /** Data changed on the server: load it rather than keep working on a stale copy */
  const reloadForNewData = async () => { await flushNow(); window.location.reload(); };

  document.getElementById('xa-source-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]'); busy(btn, true);
    try {
      await api('PUT', `/api/orgs/${tenant.id}/automation/source`, { url: document.getElementById('xa-source-url').value.trim(), intervalHours: Number(document.getElementById('xa-source-interval').value) });
      rerender();
    } catch (err) { busy(btn, false); showError(resultBox, err); }
  });
  document.getElementById('xa-sync-now')?.addEventListener('click', async (e) => {
    busy(e.currentTarget, true);
    try {
      const { result } = await api('POST', `/api/orgs/${tenant.id}/automation/sync`, {});
      if (result.ok && result.changedCount) { await reloadForNewData(); return; }
      rerender();
    } catch (err) { busy(e.currentTarget, false); showError(resultBox, err); }
  });

  document.getElementById('xa-key-create')?.addEventListener('click', async (e) => {
    if (auto.apiKey.exists && !window.confirm('Replace the existing key? Anything using the old key will stop working.')) return;
    busy(e.currentTarget, true);
    try {
      const { key } = await api('POST', `/api/orgs/${tenant.id}/automation/api-key`, {});
      document.getElementById('xa-key-reveal').innerHTML = `<p class="warn"><i class="fas fa-eye"></i> Copy this key now. It is shown only once and only its fingerprint is stored.</p><pre class="xa-code" id="xa-key-value">${escapeHtml(key)}</pre><button class="btn-secondary btn-sm xa-copy" data-text="${escapeHtml(key)}">Copy key</button>`;
      bindCopy();
    } catch (err) { showError(document.getElementById('xa-key-reveal'), err); }
    busy(e.currentTarget, false);
  });
  document.getElementById('xa-key-revoke')?.addEventListener('click', async () => {
    if (!window.confirm('Revoke the data API key? Systems using it will be refused.')) return;
    try { await api('DELETE', `/api/orgs/${tenant.id}/automation/api-key`); rerender(); } catch (err) { showError(document.getElementById('xa-key-reveal'), err); }
  });

  document.getElementById('xa-delivery-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type=submit]'); busy(btn, true);
    const hook = document.getElementById('xa-webhook').value.trim();
    try {
      await api('PUT', `/api/orgs/${tenant.id}/automation/delivery`, { recipients: document.getElementById('xa-recipients').value, autoSend: document.getElementById('xa-autosend').checked, aiNarrative: document.getElementById('xa-ai').checked, ...(hook ? { webhookUrl: hook } : {}) });
      rerender();
    } catch (err) { busy(btn, false); showError(e.target.nextElementSibling, err); }
  });
  const makeBrief = deliver => async (e) => {
    busy(e.currentTarget, true);
    try { const out = await api('POST', `/api/orgs/${tenant.id}/briefings`, { deliver }); await rerender(); openBriefing(out.id); }
    catch (err) { busy(e.currentTarget, false); showError(document.querySelector('#xa-delivery-form + .xa-result'), err); }
  };
  document.getElementById('xa-brief-now')?.addEventListener('click', makeBrief(false));
  document.getElementById('xa-brief-send')?.addEventListener('click', makeBrief(true));

  async function openBriefing(id) {
    const modal = document.getElementById('global-modal-container');
    try {
      const b = await api('GET', `/api/orgs/${tenant.id}/briefings/${id}`);
      modal.classList.remove('hidden');
      modal.innerHTML = `
        <div class="modal-dialog xa-brief-modal" role="dialog" aria-label="Briefing">
          <div class="modal-header">
            <div class="modal-title-wrap"><i class="fas fa-envelope-open-text text-teal"></i><div><h3>${escapeHtml(b.subject)}</h3><p>Created ${when(b.createdAt)} &middot; ${b.deliveries.length ? b.deliveries.map(d => `${d.channel}: ${d.ok ? 'sent' : escapeHtml(d.detail || 'not sent')}`).join(' &middot; ') : 'not sent'}</p></div></div>
            <button class="modal-close-btn" id="xa-brief-close" aria-label="Close">&times;</button>
          </div>
          <iframe class="xa-brief-frame" sandbox="" title="Briefing as it is emailed"></iframe>
        </div>`;
      modal.querySelector('iframe').srcdoc = b.html;
      document.getElementById('xa-brief-close').addEventListener('click', () => modal.classList.add('hidden'));
    } catch (err) { toastError(err.message); }
  }
  document.querySelectorAll('.xa-brief-view').forEach(btn => btn.addEventListener('click', () => openBriefing(btn.dataset.id)));

  document.getElementById('xa-invite-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await api('POST', `/api/orgs/${tenant.id}/invites`, { role: document.getElementById('xa-invite-role').value }); rerender(); toastSuccess('Invite created. Share the code with your colleague.'); }
    catch (err) { toastError(err.message); }
  });
  document.querySelectorAll('.xa-revoke').forEach(btn => btn.addEventListener('click', async () => {
    try { await api('DELETE', `/api/orgs/${tenant.id}/invites/${btn.dataset.code}`); rerender(); toastSuccess('Invite revoked.'); } catch (err) { toastError(err.message); }
  }));
  document.querySelectorAll('.xa-role').forEach(sel => sel.addEventListener('change', async () => {
    try { await api('PUT', `/api/orgs/${tenant.id}/members/${sel.dataset.user}`, { role: sel.value }); rerender(); toastSuccess('Role updated.'); } catch (err) { toastError(err.message); rerender(); }
  }));
  document.querySelectorAll('.xa-remove').forEach(btn => btn.addEventListener('click', async () => {
    if (!window.confirm(`Remove ${btn.dataset.name} from ${tenant.name}? They will lose access immediately.`)) return;
    try { await api('DELETE', `/api/orgs/${tenant.id}/members/${btn.dataset.user}`); rerender(); toastSuccess(`${btn.dataset.name} was removed.`); } catch (err) { toastError(err.message); }
  }));
  function bindCopy() {
    document.querySelectorAll('.xa-copy').forEach(btn => {
      if (btn.dataset.bound) return; btn.dataset.bound = '1';
      btn.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(btn.dataset.text); const t = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = t; }, 1500); }
        catch (e) { window.prompt('Copy this:', btn.dataset.text); }
      });
    });
  }
  bindCopy();
}

/**
 * Renders TAB 7: Compliance Audit Trail View
 */
export function renderAuditTrailView() {
  const container = document.getElementById('tab-content');
  if (!container) return;

  const tenant = getActiveTenant();
  const logs = getAuditLogs("ALL");

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Audit trail</h2>
        <p>Every upload, sync, change and decision for <strong>${escapeHtml(tenant.name)}</strong>, with who did it and when.${STORAGE_MODE === 'server' ? ' Entries are sealed on the server: each one carries the fingerprint of the entry before it, so an edit or deletion breaks the chain.' : ''}</p>
      </div>
      <div class="header-action-group">
        <button class="btn-secondary" id="btn-export-audit-csv"><i class="fas fa-download"></i> Export Audit Log</button>
      </div>
    </div>

    <div class="audit-log-card glass-card">
      <div class="audit-filter-bar">
        <div class="filter-group">
          <label><i class="fas fa-filter text-teal"></i> Filter Event Type:</label>
          <select id="select-audit-filter" class="table-input w-auto">
            <option value="ALL">All Events (${logs.length})</option>
            <option value="DATA_PIPELINE_INGESTION">Data Pipeline Ingestion</option>
            <option value="ANOMALY_DETECTION">Anomaly Detections</option>
            <option value="ACTION_CREATION">Action Creations</option>
            <option value="FRAMEWORK_CUSTOMIZATION">Framework Updates</option>
            <option value="SETTINGS_UPDATE">Settings Changes</option>
          </select>
        </div>
        <span class="badge blue" id="audit-integrity">${STORAGE_MODE === 'server' ? 'Checking integrity…' : 'Stored in this browser'}</span>
      </div>

      <div class="table-responsive">
        <table class="actions-table">
          <thead>
            <tr>
              <th>Log Ref</th>
              <th>Timestamp</th>
              <th>User & Role</th>
              <th>Action Category</th>
              <th>Event Summary</th>
              <th>Technical Details</th>
              <th>Severity</th>
            </tr>
          </thead>
          <tbody id="audit-table-body">
            ${logs.map(l => `
              <tr>
                <td><strong>${l.id}</strong></td>
                <td><small>${new Date(l.timestamp).toLocaleString()}</small></td>
                <td>
                  <strong>${l.userName}</strong>
                  <div class="text-muted"><small>${l.userRole}</small></div>
                </td>
                <td><span class="badge blue">${l.actionType}</span></td>
                <td><strong>${l.summary}</strong></td>
                <td><small class="text-dim">${l.details || ''}</small></td>
                <td>
                  <span class="badge ${l.severity === 'CRITICAL' ? 'red' : l.severity === 'WARNING' ? 'amber' : 'green'}">
                    ${l.severity}
                  </span>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Filter change handler
  if (STORAGE_MODE === 'server') {
    // The server also writes entries (syncs, briefings, invites): show the current list
    refreshFromServer().then(changed => { if (changed && document.getElementById('audit-integrity')) renderAuditTrailView(); });
    api('GET', `/api/orgs/${tenant.id}/audit/verify`).then(v => {
      const el = document.getElementById('audit-integrity');
      if (!el) return;
      el.className = `badge ${v.intact ? 'green' : 'red'}`;
      el.innerHTML = v.intact ? `<i class="fas fa-link"></i> Chain intact &middot; ${v.entries} sealed entries` : `<i class="fas fa-link-slash"></i> Chain broken at ${escapeHtml(v.brokenAt)}`;
    }).catch(() => {});
  }

  document.getElementById('select-audit-filter').addEventListener('change', (e) => {
    const val = e.target.value;
    const filtered = getAuditLogs(val);
    const tbody = document.getElementById('audit-table-body');
    tbody.innerHTML = filtered.map(l => `
      <tr>
        <td><strong>${l.id}</strong></td>
        <td><small>${new Date(l.timestamp).toLocaleString()}</small></td>
        <td>
          <strong>${l.userName}</strong>
          <div class="text-muted"><small>${l.userRole}</small></div>
        </td>
        <td><span class="badge blue">${l.actionType}</span></td>
        <td><strong>${l.summary}</strong></td>
        <td><small class="text-dim">${l.details || ''}</small></td>
        <td>
          <span class="badge ${l.severity === 'CRITICAL' ? 'red' : l.severity === 'WARNING' ? 'amber' : 'green'}">
            ${l.severity}
          </span>
        </td>
      </tr>
    `).join('');
  });

  // Export Audit CSV
  document.getElementById('btn-export-audit-csv').addEventListener('click', () => {
    const headers = "LOG_ID,TIMESTAMP,USER_NAME,USER_ROLE,ACTION_TYPE,SUMMARY,DETAILS,SEVERITY";
    const rows = logs.map(l => `"${l.id}","${l.timestamp}","${l.userName}","${l.userRole}","${l.actionType}","${l.summary}","${l.details}","${l.severity}"`);
    const csvContent = [headers, ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ORGINTEL_Audit_Log_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

/**
 * Renders TAB 8: Executive Board Report View (Print / PDF)
 */
export function renderExecutiveBoardReportView(quarterId) {
  const container = document.getElementById('tab-content');
  if (!container) return;

  if (renderNoDataState(container, quarterId, {
    title: 'No report for this quarter yet',
    body: 'The board report is assembled from this quarter\'s reported figures. Add the data and a print-ready report is generated automatically.'
  })) return;

  const tenant = getActiveTenant();
  const boardHTML = generateBoardReportHTML(quarterId);

  container.innerHTML = `
    <div class="view-header">
      <div>
        <h2>Executive Board Governance Report</h2>
        <p>Formal filing summary for executive leadership and institutional board reviews. Formatted for print or PDF export.</p>
      </div>
      <div class="header-action-group">
        <button class="btn-secondary" id="btn-export-metrics-csv"><i class="fas fa-file-csv"></i> Export Metrics CSV</button>
        <button class="btn-primary" id="btn-print-board-report"><i class="fas fa-print"></i> Print / Save as PDF</button>
      </div>
    </div>

    <div class="board-report-container glass-card">
      ${boardHTML}
    </div>
  `;

  document.getElementById('btn-print-board-report').addEventListener('click', () => {
    printExecutiveReport();
  });

  document.getElementById('btn-export-metrics-csv').addEventListener('click', () => {
    exportQuarterlyMetricsCSV(quarterId);
  });
}

