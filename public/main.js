/**
 * ORGINTEL - Enterprise SaaS Application Controller & Orchestrator
 * Connects multi-tenant organization state, quarter selection, tab routing,
 * pipeline file uploads, live AI configuration, audit trails, and board reporting.
 */

import { getUnreadNotificationCount } from './modules/live_ai.js';
import {
  setActiveTenant,
  setActiveRole,
  getActiveTenant,
  getDefaultQuarterId,
  QUARTERS
} from './modules/data.js';

import {
  renderHeaderBar,
  renderExecutiveDashboard,
  renderSectorFrameworkView,
  renderDataPipelineView,
  renderMLRiskWorkspace,
  renderAIRAGWorkspace,
  renderActionBoardView,
  renderOrganizationOnboardingModal,
  renderNotificationDrawer,
  renderAISettingsModal,
  renderSaaSPlansModal,
  renderAuditTrailView,
  renderExecutiveBoardReportView,
  renderAuthModal,
  renderHowOGPIWorksModal,
  renderGuidedTourModal,
  renderAutomationView,
  LOGO_MARK
} from './modules/ui_components.js';

import {
  isAuthenticated,
  getCurrentUser,
  signOut,
  syncRoleToActiveTenant
} from './modules/auth.js';

import { STORAGE_MODE, flushNow, isDemoSession } from './modules/storage.js';

// Application State
const state = {
  currentQuarterId: null, // Set when an organisation is opened: its latest reported quarter, else today's quarter
  activeTab: 'dashboard'
};

/**
 * Starts (or restarts) the workspace for the signed-in account
 */
function startSession() {
  let user = getCurrentUser();
  if (!user || !getActiveTenant()) return false;
  user = syncRoleToActiveTenant() || user;
  setActiveRole(user.role);
  state.currentQuarterId = getDefaultQuarterId();
  document.body.classList.remove('signed-out');
  refreshHeader();
  updateNavButtons();
  renderActiveView();
  return true;
}

/**
 * Nobody signed in: hide the workspace and show the sign-in form (it cannot be dismissed)
 */
function showSignInGate(initialTab = 'signin') {
  document.body.classList.add('signed-out');
  const header = document.getElementById('header-bar');
  const content = document.getElementById('tab-content');
  if (header) header.innerHTML = `<div class="header-branding"><a class="brand-badge" href="landing.html" aria-label="ORGINTEL home">${LOGO_MARK} ORGINTEL</a></div><a class="btn-secondary" href="landing.html"><i class="fas fa-arrow-left"></i> Back to home</a>`;
  if (content) content.innerHTML = '';
  document.title = 'Sign in · ORGINTEL';
  onOpenAuth(initialTab);
}

/**
 * Re-renders the header bar with current state callbacks
 */
function refreshHeader() {
  renderHeaderBar(
    state.currentQuarterId,
    onQuarterChange,
    onTenantChange,
    onRoleChange,
    onOpenOnboarding,
    onOpenSettings,
    onOpenPlans,
    onOpenNotifications,
    onOpenAuth,
    onOpenGuide,
    onSignOut
  );
}

/**
 * Renders active view based on tab state
 */
function renderActiveView() {
  if (!isAuthenticated() || !getActiveTenant()) return;
  if (!state.currentQuarterId || !QUARTERS.some(q => q.id === state.currentQuarterId)) {
    state.currentQuarterId = getDefaultQuarterId();
  }
  const { activeTab, currentQuarterId } = state;

  switch (activeTab) {
    case 'dashboard':
      renderExecutiveDashboard(currentQuarterId);
      break;

    case 'framework':
      renderSectorFrameworkView(() => {
        refreshHeader();
      });
      break;

    case 'pipeline':
      renderDataPipelineView(currentQuarterId, () => {
        refreshHeader();
      });
      break;

    case 'ml-risk':
      renderMLRiskWorkspace(currentQuarterId);
      break;

    case 'ai-rag':
      renderAIRAGWorkspace(currentQuarterId, () => {
        refreshHeader();
      });
      break;

    case 'action-board':
      renderActionBoardView(currentQuarterId);
      break;

    case 'board-report':
      renderExecutiveBoardReportView(currentQuarterId);
      break;

    case 'audit-trail':
      renderAuditTrailView();
      break;

    case 'automation':
      renderAutomationView(currentQuarterId);
      break;

    default:
      renderExecutiveDashboard(currentQuarterId);
  }
}

/**
 * Handles quarter change event
 */
function onQuarterChange(newQuarterId) {
  state.currentQuarterId = newQuarterId;
  refreshHeader();
  renderActiveView();
}

/**
 * Handles tenant organization switch
 */
function onTenantChange(newTenantId) {
  setActiveTenant(newTenantId);
  // A person can hold a different role in each organisation
  const user = syncRoleToActiveTenant();
  if (user) setActiveRole(user.role);
  // Each organisation opens on its own latest reported quarter
  state.currentQuarterId = getDefaultQuarterId();
  refreshHeader();
  renderActiveView();
}

/**
 * Handles user role change
 */
function onRoleChange(newRoleId) {
  setActiveRole(newRoleId);
  refreshHeader();
  renderActiveView();
}

/**
 * Opens Sign In / Sign Up Authentication Modal
 */
function onOpenAuth(initialTab = 'signin') {
  renderAuthModal(
    initialTab,
    () => {
      state.activeTab = 'dashboard';
      startSession();
    },
    () => {
      if (isAuthenticated()) refreshHeader();
    }
  );
}

/**
 * Opens "How OGPI Works" & Guided Tour Explainer Modal
 */
function onOpenGuide() {
  renderHowOGPIWorksModal(
    () => {},
    () => {
      renderGuidedTourModal((targetTab) => {
        if (targetTab) {
          state.activeTab = targetTab;
          updateNavButtons();
          refreshHeader();
          renderActiveView();
        }
      });
    }
  );
}

/**
 * Handles User Sign Out
 */
async function onSignOut() {
  const out = await signOut();
  if (out && out.reload) { window.location.href = 'index.html'; return; }
  state.currentQuarterId = null;
  state.activeTab = 'dashboard';
  showSignInGate('signin');
}

/**
 * Opens Organization Onboarding / Account Creation Modal
 */
function onOpenOnboarding() {
  renderOrganizationOnboardingModal(
    () => {},
    () => {
      state.activeTab = 'framework';
      state.currentQuarterId = getDefaultQuarterId();
      updateNavButtons();
      refreshHeader();
      renderActiveView();
    }
  );
}

/**
 * Opens AI & Platform Settings Modal
 */
function onOpenSettings() {
  renderAISettingsModal(
    () => {},
    () => {
      refreshHeader();
      renderActiveView();
    }
  );
}

/**
 * Opens SaaS Subscription Tiers Modal
 */
function onOpenPlans() {
  renderSaaSPlansModal(() => {});
}

/**
 * Opens Notification Tray Drawer
 */
function onOpenNotifications() {
  renderNotificationDrawer(
    () => {
      refreshHeader();
    },
    (targetTab) => {
      if (targetTab) {
        state.activeTab = targetTab;
        updateNavButtons();
        refreshHeader();
        renderActiveView();
      }
    }
  );
}

/**
 * Updates UI active class on navigation buttons
 */
function updateNavButtons() {
  const navButtons = document.querySelectorAll('.nav-btn');
  navButtons.forEach(btn => {
    if (btn.getAttribute('data-tab') === state.activeTab) {
      btn.classList.add('active');
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.classList.remove('active');
      btn.removeAttribute('aria-current');
    }
  });
  // The page title and the small-screen menu button both name the open workspace
  const active = document.querySelector('.nav-btn.active span');
  const label = active ? active.textContent.trim() : 'Workspace';
  document.title = `${label} · ORGINTEL`;
  const current = document.getElementById('nav-mobile-current');
  if (current) current.textContent = label;
}

/**
 * Small screens: the workspace list folds behind a menu button
 */
function setMobileMenu(open) {
  const menu = document.getElementById('main-nav-menu');
  const toggle = document.getElementById('nav-mobile-toggle');
  if (!menu || !toggle) return;
  menu.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', String(open));
}

/**
 * Setup navigation listeners
 */
function setupNavigation() {
  const navButtons = document.querySelectorAll('.nav-btn');

  navButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      state.activeTab = e.currentTarget.getAttribute('data-tab');
      updateNavButtons();
      setMobileMenu(false);
      renderActiveView();
    });
  });

  const toggle = document.getElementById('nav-mobile-toggle');
  if (toggle) {
    toggle.addEventListener('click', () => setMobileMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMobileMenu(false); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.sidebar-nav')) setMobileMenu(false); });
  }
}

/**
 * Application Bootstrap Initialization
 */
/**
 * A small banner for things that happen outside this tab: data arriving on the server,
 * a save that failed, or a session that ended.
 */
function showBanner(message, actionLabel, onAction, tone = 'info') {
  let bar = document.getElementById('orgintel-banner');
  if (!bar) { bar = document.createElement('div'); bar.id = 'orgintel-banner'; bar.setAttribute('role', 'status'); document.body.appendChild(bar); }
  bar.className = `xb-banner ${tone}`;
  bar.innerHTML = `<span></span>${actionLabel ? '<button class="btn-primary btn-sm"></button>' : ''}<button class="xb-close" aria-label="Dismiss">&times;</button>`;
  bar.querySelector('span').textContent = message;
  if (actionLabel) { const b = bar.querySelector('.btn-primary'); b.textContent = actionLabel; b.addEventListener('click', onAction); }
  bar.querySelector('.xb-close').addEventListener('click', () => bar.remove());
}
function setupServerEvents() {
  const note = document.getElementById('footer-storage-note');
  if (note && STORAGE_MODE === 'server') note.textContent = 'Signed in · changes are saved to your organisation';
  else if (note && isDemoSession()) note.textContent = 'Demo · sample data, kept in this browser only';
  if (STORAGE_MODE !== 'server') return;
  const reload = async () => { await flushNow(); window.location.reload(); };
  window.addEventListener('orgintel:remote-change', () => showBanner('New figures or alerts have arrived for your organisation.', 'Load them', reload));
  window.addEventListener('orgintel:conflict', () => showBanner('Someone else changed this organisation while you were editing. Your last change was not saved.', 'Load the latest', () => window.location.reload(), 'warn'));
  window.addEventListener('orgintel:save-failed', (e) => showBanner(`A change could not be saved yet (${e.detail.message}). It will be retried.`, null, null, 'warn'));
  window.addEventListener('orgintel:lists-refreshed', () => {
    const btn = document.getElementById('btn-header-notifs'); if (!btn) return;
    const n = getUnreadNotificationCount();
    btn.classList.toggle('has-unread', n > 0);
    let badge = btn.querySelector('.notif-count-badge');
    if (n > 0) { if (!badge) { badge = document.createElement('span'); badge.className = 'notif-count-badge'; btn.appendChild(badge); } badge.textContent = n; } else if (badge) badge.remove();
  });
  window.addEventListener('orgintel:saved', () => { const bar = document.getElementById('orgintel-banner'); if (bar && bar.classList.contains('warn') && bar.textContent.includes('retried')) bar.remove(); });
  window.addEventListener('orgintel:signed-out', () => { window.location.href = 'index.html'; });
}

function bootstrapApp() {
  setupNavigation();
  setupServerEvents();
  const year = document.getElementById('footer-year');
  if (year) year.textContent = new Date().getFullYear();

  // Deep links: ?auth=signup, ?auth=signin, ?guide=true, ?tab=pipeline
  const urlParams = new URLSearchParams(window.location.search);
  const authParam = urlParams.get('auth');
  const guideParam = urlParams.get('guide');
  const tabParam = urlParams.get('tab');
  if (tabParam && document.querySelector(`.nav-btn[data-tab="${CSS.escape(tabParam)}"]`)) state.activeTab = tabParam;

  if (!startSession()) {
    showSignInGate(authParam === 'signup' ? 'signup' : 'signin');
    return;
  }

  if (authParam === 'signup') {
    onOpenAuth('signup');
  } else if (guideParam === 'true') {
    onOpenGuide();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapApp);
} else {
  bootstrapApp();
}
