/**
 * ORGINTEL - User Authentication, RBAC & Enterprise Audit Log Engine
 * Manages user sessions, role-based access control, registration, and immutable compliance activity logs.
 */

import { saveStorage, loadStorage, STORAGE_KEYS, SERVER_AVAILABLE, STORAGE_MODE, ROLE_NAMES, isDemoSession, setDemoSession, serverUserFor, flushNow } from './storage.js';
import { api } from './api.js';
import { getActiveTenant, setActiveTenant, clearActiveTenant, createOrganizationAccount, getVisibleTenants } from './data.js';

/* ---------- Password hashing (SHA-256, synchronous) ----------
 * Passwords are never stored as typed: each account keeps a random salt and the hash of salt + password.
 * This protects against casual reading of browser storage. It is not a substitute for server-side
 * authentication, which a hosted deployment needs. */
function sha256Hex(message) {
  const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const bytes = Array.from(new TextEncoder().encode(message));
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
  const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  const w = new Array(64);
  for (let i = 0; i < bytes.length; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = ((bytes[i + t * 4] << 24) | (bytes[i + t * 4 + 1] << 16) | (bytes[i + t * 4 + 2] << 8) | bytes[i + t * 4 + 3]) >>> 0;
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return H.map(x => x.toString(16).padStart(8, '0')).join('');
}
function newSalt() {
  const buf = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(buf);
  else for (let i = 0; i < buf.length; i++) buf[i] = Math.floor(Math.random() * 256);
  return Array.from(buf, b => b.toString(16).padStart(2, '0')).join('');
}
const hashPassword = (password, salt) => sha256Hex(`${salt}:${password}`);

// Predefined Enterprise Users
export const DEFAULT_USERS = [
  {
    id: "usr-001",
    name: "Sarah Jenkins",
    email: "sarah.jenkins@cloudscale.ai",
    password: "admin",
    title: "VP of People & Talent",
    role: "hr_manager",
    roleName: "HR Manager",
    avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=120&auto=format&fit=crop&q=80",
    tenantId: "org-cloudscale"
  },
  {
    id: "usr-002",
    name: "Marcus Vance",
    email: "marcus.vance@cloudscale.ai",
    password: "admin",
    title: "Lead Governance & Risk Analyst",
    role: "analyst",
    roleName: "Business Analyst",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80",
    tenantId: "org-cloudscale"
  },
  {
    id: "usr-003",
    name: "Dr. Elena Rostova",
    email: "elena.rostova@cloudscale.ai",
    password: "admin",
    title: "Chief Governance Officer",
    role: "cgo",
    roleName: "Chief Governance Officer",
    avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=120&auto=format&fit=crop&q=80",
    tenantId: "org-cloudscale"
  },
  {
    id: "usr-004",
    name: "Nathan Cole",
    email: "nathan.cole@cloudscale.ai",
    password: "admin",
    title: "Senior Compliance & Audit Lead",
    role: "auditor",
    roleName: "Compliance Auditor",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80",
    tenantId: "org-cloudscale"
  }
];

// Seed Audit Trail Data
const INITIAL_AUDIT_LOGS = [
  {
    id: "AUD-1001",
    timestamp: "2026-06-15T09:14:22Z",
    userName: "Sarah Jenkins",
    userRole: "HR Manager",
    tenantId: "org-cloudscale",
    actionType: "DATA_PIPELINE_INGESTION",
    summary: "Ingested Q2 2026 Operational Spreadsheet (.xlsx)",
    details: "Extracted 24 KPI metrics; verified bounds for employee attrition (13.4%) and delayed projects (7).",
    severity: "INFO"
  },
  {
    id: "AUD-1002",
    timestamp: "2026-06-15T09:28:40Z",
    userName: "System (ML Engine)",
    userRole: "Automated Service",
    tenantId: "org-cloudscale",
    actionType: "ANOMALY_DETECTION",
    summary: "Unusual movement flagged: attrition surge",
    details: "Attrition rose 5.4 points above its average of the previous quarters.",
    severity: "WARNING"
  },
  {
    id: "AUD-1003",
    timestamp: "2026-06-16T11:05:12Z",
    userName: "Dr. Elena Rostova",
    userRole: "Chief Governance Officer",
    tenantId: "org-cloudscale",
    actionType: "ACTION_CREATION",
    summary: "Created Action ACT-2026-001: Emergency Talent Retention Plan",
    details: "Approved policy intervention citing HR-SOP-08 with expected +5.2 OGPI points recovery target.",
    severity: "INFO"
  },
  {
    id: "AUD-1004",
    timestamp: "2026-06-20T14:45:00Z",
    userName: "Marcus Vance",
    userRole: "Business Analyst",
    tenantId: "org-cloudscale",
    actionType: "FRAMEWORK_CUSTOMIZATION",
    summary: "Rebalanced Technology sector framework weights",
    details: "Adjusted HR Governance weight to 25% and Operations to 25% to align with delivery SLA priorities.",
    severity: "INFO"
  }
];

// The four bundled profiles are demo accounts: they open the sample organisation and nothing else
DEFAULT_USERS.forEach(u => { u.isDemo = true; });

// Active State Initialization
let registeredUsers = loadStorage(STORAGE_KEYS.USERS, DEFAULT_USERS);
// Ensure defaults exist if user wiped storage or has older storage format
if (!registeredUsers || registeredUsers.length === 0) {
  registeredUsers = DEFAULT_USERS;
  saveStorage(STORAGE_KEYS.USERS, registeredUsers);
}

// Active User & Session State. Nobody is signed in until they sign in or choose the demo.
let isSessionActive = loadStorage(STORAGE_KEYS.AUTH_SESSION, false);
let currentUser = loadStorage(STORAGE_KEYS.ACTIVE_USER, null);
if (!currentUser) isSessionActive = false;
// With a server behind the page, a locally stored session is only valid for the demo
if (SERVER_AVAILABLE && STORAGE_MODE === 'local' && !isDemoSession()) { currentUser = null; isSessionActive = false; }

/** Points the session at an organisation the account is allowed to open */
function activateTenantFor(user) {
  const visible = getVisibleTenants(user);
  const active = getActiveTenant();
  if (active && visible.some(t => t.id === active.id)) return active;
  const preferred = visible.find(t => t.id === user.tenantId) || visible[0];
  if (preferred) return setActiveTenant(preferred.id);
  clearActiveTenant();
  return null;
}
if (currentUser && isSessionActive) activateTenantFor(currentUser);
else clearActiveTenant();

/** Session-safe view of an account (no credential fields) */
const publicUser = u => {
  if (!u) return null;
  const { password, passwordHash, salt, ...rest } = u;
  return rest;
};
let auditLogs = loadStorage(STORAGE_KEYS.AUDIT_LOGS, INITIAL_AUDIT_LOGS);

/**
 * Returns all registered users
 */
export function getRegisteredUsers() {
  return registeredUsers;
}

/**
 * Checks whether user has an active authenticated session
 */
export function isAuthenticated() {
  return isSessionActive && currentUser !== null;
}

/**
 * Returns current authenticated user
 */
export function getCurrentUser() {
  return currentUser;
}

/**
 * Sign in with email and password.
 * With a server this is checked on the server; the page then reloads into that account's data.
 * Returns a promise of { success, error?, reload? }.
 */
export async function signIn(email, password) {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPass = (password || '');

  if (!cleanEmail) {
    return { success: false, error: "Enter your work email." };
  }
  if (!cleanPass) {
    return { success: false, error: "Enter your password." };
  }

  if (SERVER_AVAILABLE) {
    try {
      await api('POST', '/api/auth/login', { email: cleanEmail, password: cleanPass });
      setDemoSession(false);
      return { success: true, reload: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }

  // No server (static hosting): accounts kept in this browser
  const user = registeredUsers.find(u => u.email.toLowerCase() === cleanEmail);
  const failure = { success: false, error: "That email and password do not match an account. Check them, or create an account." };
  if (!user) return failure;

  const matches = user.isDemo
    ? cleanPass === user.password
    : !!user.passwordHash && hashPassword(cleanPass, user.salt) === user.passwordHash;
  if (!matches) return failure;

  currentUser = publicUser(user);
  isSessionActive = true;
  saveStorage(STORAGE_KEYS.ACTIVE_USER, currentUser);
  saveStorage(STORAGE_KEYS.AUTH_SESSION, true);
  clearActiveTenant();
  activateTenantFor(currentUser);

  logAuditActivity(
    "USER_LOGIN",
    `${user.name} signed in`,
    `Signed in as ${user.roleName} (${user.email}).`,
    "INFO"
  );

  return { success: true, user: currentUser };
}

/**
 * One-click entry to the sample organisation
 */
export async function quickDemoLogin(userOrRoleId) {
  const user = DEFAULT_USERS.find(u => u.id === userOrRoleId || u.role === userOrRoleId) || DEFAULT_USERS[2];
  const wasServerSession = STORAGE_MODE === 'server';
  if (wasServerSession) {
    // Leaving a real account for the demo: sign out of the server first so the two never mix
    try { await flushNow(); await api('POST', '/api/auth/logout', {}); } catch (e) { /* the demo is local either way */ }
  }
  setDemoSession(true);
  currentUser = publicUser(user);
  isSessionActive = true;
  // Written straight to this browser: the demo never touches the server
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_USER, JSON.stringify(currentUser));
    localStorage.setItem(STORAGE_KEYS.AUTH_SESSION, 'true');
  } catch (e) { /* storage unavailable */ }
  if (wasServerSession) return { user: currentUser, reload: true };

  clearActiveTenant();
  activateTenantFor(currentUser);
  logAuditActivity(
    "USER_LOGIN",
    `Demo session started as ${user.name} (${user.roleName})`,
    "Opened the sample organisation.",
    "INFO"
  );
  return { user: currentUser, reload: false };
}

/**
 * User Registration (Sign-Up)
 */
export async function signUp({ name, email, password, role = "cgo", title, organizationName, sector = "tech", companySize, inviteCode }) {
  const cleanName = (name || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPass = (password || '');

  if (!cleanName) {
    return { success: false, error: "Full Name is required." };
  }
  if (!cleanEmail || !cleanEmail.includes("@")) {
    return { success: false, error: "A valid enterprise work email address is required." };
  }
  if (!cleanPass || cleanPass.length < 8) {
    return { success: false, error: "Choose a password of at least 8 characters." };
  }
  const cleanOrg = (organizationName || '').trim();
  const cleanInvite = (inviteCode || '').trim();
  if (!cleanOrg && !cleanInvite) {
    return { success: false, error: "Enter your organisation's name, or an invite code to join an existing one." };
  }

  if (SERVER_AVAILABLE) {
    try {
      await api('POST', '/api/auth/signup', { name: cleanName, email: cleanEmail, password: cleanPass, role, title: (title || '').trim(), organizationName: cleanOrg, sector, companySize, inviteCode: cleanInvite });
      setDemoSession(false);
      return { success: true, reload: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  if (cleanInvite) {
    return { success: false, error: "Invite codes need the ORGINTEL server. This copy is running without one." };
  }

  // Check if email already registered (local accounts only; the server checks its own)
  const existing = !SERVER_AVAILABLE && registeredUsers.find(u => u.email.toLowerCase() === cleanEmail);
  if (existing) {
    return { success: false, error: "An account with this email address already exists. Please sign in instead." };
  }

  // Determine role titles and avatars
  const roleDisplayMap = {
    cgo: { roleName: "Chief Governance Officer", defaultTitle: "Chief Governance Officer", avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80" },
    analyst: { roleName: "Business Analyst", defaultTitle: "Senior Governance & Risk Analyst", avatar: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=120&auto=format&fit=crop&q=80" },
    hr_manager: { roleName: "HR Manager", defaultTitle: "VP of People Operations", avatar: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&auto=format&fit=crop&q=80" },
    auditor: { roleName: "Compliance Auditor", defaultTitle: "Lead Compliance Auditor", avatar: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&auto=format&fit=crop&q=80" }
  };

  const roleMeta = roleDisplayMap[role] || roleDisplayMap.cgo;

  // Every new account gets its own organisation with no figures in it.
  const userId = `usr-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
  const newOrg = createOrganizationAccount({
    name: cleanOrg,
    sector: sector || "tech",
    companySize: companySize || "Mid-Market (251 - 1,000 employees)",
    creatorRole: roleMeta.roleName,
    creatorName: cleanName,
    ownerUserId: userId,
    seedType: "clean"
  });

  const salt = newSalt();
  const newUser = {
    id: userId,
    name: cleanName,
    email: cleanEmail,
    salt,
    passwordHash: hashPassword(cleanPass, salt),
    title: (title || '').trim() || roleMeta.defaultTitle,
    role: role,
    roleName: roleMeta.roleName,
    avatar: null,
    isDemo: false,
    tenantId: newOrg.id,
    tenantIds: [newOrg.id],
    createdAt: new Date().toISOString()
  };

  registeredUsers.push(newUser);
  saveStorage(STORAGE_KEYS.USERS, registeredUsers);

  // Authenticate immediately
  currentUser = publicUser(newUser);
  isSessionActive = true;
  saveStorage(STORAGE_KEYS.ACTIVE_USER, currentUser);
  saveStorage(STORAGE_KEYS.AUTH_SESSION, true);

  logAuditActivity(
    "USER_REGISTRATION",
    `Account created: ${newUser.name} (${newUser.roleName})`,
    `Organisation: ${cleanOrg} • Sector: ${sector}`,
    "INFO"
  );

  return { success: true, user: currentUser };
}

/**
 * Sign Out
 */
export async function signOut() {
  if (STORAGE_MODE === 'server') {
    logAuditActivity("USER_LOGOUT", `${currentUser ? currentUser.name : 'A user'} signed out`, "Session ended.", "INFO");
    try { await flushNow(); await api('POST', '/api/auth/logout', {}); } catch (e) { /* the cookie is cleared on the next successful call */ }
    currentUser = null;
    isSessionActive = false;
    return { reload: true };
  }
  logAuditActivity(
    "USER_LOGOUT",
    `User ${currentUser ? currentUser.name : 'Unknown'} signed out`,
    "Active session cleared.",
    "INFO"
  );
  currentUser = null;
  isSessionActive = false;
  setDemoSession(false);
  saveStorage(STORAGE_KEYS.ACTIVE_USER, null);
  saveStorage(STORAGE_KEYS.AUTH_SESSION, false);
  clearActiveTenant();
  return { reload: SERVER_AVAILABLE };
}

/**
 * In server mode a person can hold a different role in each organisation.
 * Call after switching organisation so permissions follow the membership.
 */
export function syncRoleToActiveTenant() {
  if (STORAGE_MODE !== 'server' || !currentUser) return currentUser;
  const tenant = getActiveTenant();
  const fresh = serverUserFor(tenant ? tenant.id : null);
  if (fresh) {
    fresh.memberships = currentUser.memberships || fresh.memberships;
    fresh.tenantIds = currentUser.tenantIds || fresh.tenantIds;
    const m = fresh.memberships.find(x => x.tenantId === (tenant && tenant.id));
    if (m) { fresh.role = m.role; fresh.roleName = ROLE_NAMES[m.role] || m.role; fresh.tenantId = m.tenantId; }
    currentUser = fresh;
  }
  return currentUser;
}

/**
 * Switches current active user/role
 */
export function switchUser(userId) {
  // Role switching exists only inside the demo, to show how each role sees the platform
  if (!currentUser || !currentUser.isDemo) return currentUser;
  const user = DEFAULT_USERS.find(u => u.id === userId || u.role === userId);
  if (user) {
    currentUser = publicUser(user);
    isSessionActive = true;
    saveStorage(STORAGE_KEYS.ACTIVE_USER, currentUser);
    saveStorage(STORAGE_KEYS.AUTH_SESSION, true);
    activateTenantFor(currentUser);
    logAuditActivity("USER_SESSION_SWITCH", `Demo role switched to ${user.name} (${user.roleName})`, "Session context refreshed.");
  }
  return currentUser;
}

/** Records that the signed-in account may open another organisation (after it creates one) */
export function grantTenantAccess(tenantId) {
  if (!currentUser || !tenantId) return;
  const ids = new Set([...(currentUser.tenantIds || []), currentUser.tenantId, tenantId].filter(Boolean));
  currentUser.tenantIds = [...ids];
  if (STORAGE_MODE === 'server') {
    // The server makes the creator the administrator of a new organisation
    currentUser.memberships = [...(currentUser.memberships || []).filter(m => m.tenantId !== tenantId), { tenantId, role: 'cgo' }];
    return;
  }
  saveStorage(STORAGE_KEYS.ACTIVE_USER, currentUser);
  const stored = registeredUsers.find(u => u.id === currentUser.id);
  if (stored && !stored.isDemo) {
    stored.tenantIds = [...ids];
    saveStorage(STORAGE_KEYS.USERS, registeredUsers);
  }
}

/**
 * Role-Based Access Control (RBAC) Permission Gates
 */
export const RBAC = {
  canEditFramework: (role) => ["cgo", "analyst"].includes(role),
  canUploadData: (role) => ["analyst", "hr_manager", "cgo"].includes(role),
  canApproveActions: (role) => ["cgo", "hr_manager"].includes(role),
  canViewAuditTrail: (role) => ["cgo", "auditor", "analyst"].includes(role),
  canConfigureAI: (role) => ["cgo", "analyst"].includes(role),
  canExportReports: () => true
};

/**
 * Logs an activity into the Immutable Compliance Audit Trail
 */
export function logAuditActivity(actionType, summary, details = "", severity = "INFO") {
  const tenant = getActiveTenant();
  const tenantKey = tenant ? tenant.id : null;
  // Views re-run their analysis on every render; skip an entry identical to the latest one for this tenant
  const latest = auditLogs.find(l => l.tenantId === tenantKey);
  if (latest && latest.actionType === actionType && latest.summary === summary && latest.details === details) {
    return latest;
  }
  const newLog = {
    id: `AUD-${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36).padStart(3, '0')}`.toUpperCase(),
    timestamp: new Date().toISOString(),
    userName: currentUser ? currentUser.name : "Platform User",
    userRole: currentUser ? currentUser.roleName : "User",
    tenantId: tenant ? tenant.id : null,
    actionType,
    summary,
    details,
    severity
  };

  auditLogs.unshift(newLog);
  // Cap at 250 records
  if (auditLogs.length > 250) auditLogs.pop();
  saveStorage(STORAGE_KEYS.AUDIT_LOGS, auditLogs);
  return newLog;
}

/**
 * Retrieves audit logs for active tenant or filter
 */
export function getAuditLogs(filterType = "ALL") {
  const tenant = getActiveTenant();
  const tenantId = tenant ? tenant.id : null;

  let filtered = auditLogs.filter(l => l.tenantId === tenantId);
  if (filterType !== "ALL") {
    const severityValues = ["INFO", "WARNING", "ERROR", "CRITICAL"];
    if (severityValues.includes(filterType)) {
      filtered = filtered.filter(l => l.severity === filterType);
    } else {
      filtered = filtered.filter(l => l.actionType === filterType);
    }
  }
  return filtered;
}
