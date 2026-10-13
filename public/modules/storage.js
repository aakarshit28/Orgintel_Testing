/**
 * ORGINTEL - Storage layer
 *
 * Two modes, chosen once when the page loads:
 *
 *  server  A person is signed in to the ORGINTEL server. Organisations, actions, the audit log and
 *          alerts come from the server and every change is sent back to it. The server decides what
 *          each role may change. Nothing about other organisations ever reaches the browser.
 *
 *  local   The demo, or the app opened without a server (static hosting). Data lives in this
 *          browser's localStorage only.
 *
 * The rest of the app keeps using loadStorage / saveStorage and does not need to know which mode it is in.
 */

const STORAGE_KEY_PREFIX = "ORGINTEL_SAAS_";

// Bump when the stored data model changes in a way older data cannot satisfy.
const SCHEMA_VERSION = 4;
const SCHEMA_KEY = `${STORAGE_KEY_PREFIX}SCHEMA_VERSION`;
const DEMO_KEY = `${STORAGE_KEY_PREFIX}DEMO_SESSION`;

export const STORAGE_KEYS = {
  TENANTS: `${STORAGE_KEY_PREFIX}TENANTS`,
  ACTIVE_TENANT: `${STORAGE_KEY_PREFIX}ACTIVE_TENANT`,
  ACTIVE_USER: `${STORAGE_KEY_PREFIX}ACTIVE_USER`,
  USERS: `${STORAGE_KEY_PREFIX}USERS`,
  AUTH_SESSION: `${STORAGE_KEY_PREFIX}AUTH_SESSION`,
  ACTIONS: `${STORAGE_KEY_PREFIX}ACTIONS`,
  AUDIT_LOGS: `${STORAGE_KEY_PREFIX}AUDIT_LOGS`,
  NOTIFICATIONS: `${STORAGE_KEY_PREFIX}NOTIFICATIONS`,
  SETTINGS: `${STORAGE_KEY_PREFIX}SETTINGS`,
  ML_CONFIG: `${STORAGE_KEY_PREFIX}ML_CONFIG`
};

// In-memory fallback for environments without window.localStorage
const memoryStore = {};
const ls = {
  get(k) { try { return typeof localStorage !== "undefined" ? localStorage.getItem(k) : (memoryStore[k] ?? null); } catch (e) { return memoryStore[k] ?? null; } },
  set(k, v) { try { if (typeof localStorage !== "undefined") { localStorage.setItem(k, v); return; } } catch (e) { /* fall through */ } memoryStore[k] = v; },
  remove(k) { try { if (typeof localStorage !== "undefined") localStorage.removeItem(k); } catch (e) { /* ignore */ } delete memoryStore[k]; }
};

// Data saved by an older model cannot be migrated safely, so local data starts clean on a schema change.
(function ensureSchema() {
  try {
    if (typeof localStorage === "undefined") return;
    if (Number(localStorage.getItem(SCHEMA_KEY) || 0) !== SCHEMA_VERSION) {
      Object.keys(localStorage).filter(k => k.startsWith(STORAGE_KEY_PREFIX)).forEach(k => localStorage.removeItem(k));
      localStorage.setItem(SCHEMA_KEY, String(SCHEMA_VERSION));
    }
  } catch (err) { /* storage unavailable: run in memory */ }
})();

/* ---------- Ask the server who is signed in (if there is a server) ---------- */
let boot = null;
try {
  if (typeof fetch === "function" && typeof location !== "undefined" && location.protocol.startsWith("http")) {
    const res = await fetch("/api/state", { credentials: "same-origin", headers: { Accept: "application/json" } });
    if (res.ok && String(res.headers.get("content-type") || "").includes("json")) boot = await res.json();
  }
} catch (err) { /* no server: local mode */ }

/** True when the ORGINTEL server is behind this page (accounts and automation are available) */
export const SERVER_AVAILABLE = !!boot;
export const SERVER_FEATURES = (boot && boot.features) || { email: false, ai: false };
export const isDemoSession = () => ls.get(DEMO_KEY) === "1";
export const setDemoSession = on => { if (on) ls.set(DEMO_KEY, "1"); else ls.remove(DEMO_KEY); };

const serverState = boot && boot.user && !isDemoSession() ? boot : null;
export const STORAGE_MODE = serverState ? "server" : "local";
export const ROLE_NAMES = (boot && boot.roles) || { cgo: "Chief Governance Officer", analyst: "Business Analyst", hr_manager: "HR Manager", auditor: "Compliance Auditor" };

/* ---------- Server mode ---------- */
const SYNCED = serverState ? {
  [STORAGE_KEYS.TENANTS]: serverState.tenants || [],
  [STORAGE_KEYS.ACTIONS]: serverState.actions || [],
  [STORAGE_KEYS.AUDIT_LOGS]: serverState.auditLogs || [],
  [STORAGE_KEYS.NOTIFICATIONS]: serverState.notifications || []
} : null;
const perUser = key => `${key}__${serverState.user.id}`;

/** The signed-in account as the app expects it, with the role it holds in the given organisation */
export function serverUserFor(tenantId) {
  if (!serverState) return null;
  const u = serverState.user;
  const m = u.memberships.find(x => x.tenantId === tenantId) || u.memberships[0] || { tenantId: null, role: "auditor" };
  return { id: u.id, name: u.name, email: u.email, title: u.title, avatar: null, isDemo: false, tenantId: m.tenantId, tenantIds: u.memberships.map(x => x.tenantId), memberships: u.memberships, role: m.role, roleName: ROLE_NAMES[m.role] || m.role };
}

const dirty = new Set();
let flushTimer = null;
let flushing = false;
let lastSyncError = null;
const emit = (name, detail) => { try { window.dispatchEvent(new CustomEvent(name, { detail })); } catch (e) { /* not in a browser */ } };

async function flush(keepalive = false) {
  if (!serverState || flushing || dirty.size === 0) return;
  flushing = true;
  const keys = [...dirty];
  dirty.clear();
  const body = {};
  if (keys.includes(STORAGE_KEYS.TENANTS)) body.tenants = SYNCED[STORAGE_KEYS.TENANTS].filter(t => !t.isDemo);
  if (keys.includes(STORAGE_KEYS.ACTIONS)) body.actions = SYNCED[STORAGE_KEYS.ACTIONS];
  if (keys.includes(STORAGE_KEYS.AUDIT_LOGS)) body.auditLogs = SYNCED[STORAGE_KEYS.AUDIT_LOGS].filter(e => !e.hash).slice(0, 100);   // only entries the server has not sealed yet
  if (keys.includes(STORAGE_KEYS.NOTIFICATIONS)) body.notifications = SYNCED[STORAGE_KEYS.NOTIFICATIONS];
  try {
    const res = await fetch("/api/state", { method: "PUT", credentials: "same-origin", keepalive, headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body) });
    if (res.status === 401) { emit("orgintel:signed-out"); return; }
    const out = await res.json();
    if (!res.ok) throw new Error(out.error || `Save failed (${res.status})`);
    Object.entries(out.revs || {}).forEach(([id, rev]) => { const t = SYNCED[STORAGE_KEYS.TENANTS].find(x => x.id === id); if (t) t.rev = rev; });
    if ((out.conflicts || []).length) emit("orgintel:conflict", { ids: out.conflicts });
    lastSyncError = null;
    emit("orgintel:saved");
    // Saving figures or actions makes the server assess them (alerts, audit entries, action checks): fetch the results
    if (body.tenants || body.actions) setTimeout(() => { refreshFromServer(); }, 0);
  } catch (err) {
    keys.forEach(k => dirty.add(k));            // keep the change and retry
    lastSyncError = err.message;
    emit("orgintel:save-failed", { message: err.message });
    if (!keepalive) { clearTimeout(flushTimer); flushTimer = setTimeout(() => flush(), 5000); }
  } finally {
    flushing = false;
    if (dirty.size && !flushTimer) flushTimer = setTimeout(() => { flushTimer = null; flush(); }, 400);
  }
}
function scheduleFlush() {
  clearTimeout(flushTimer);
  flushTimer = setTimeout(() => { flushTimer = null; flush(); }, 400);
}
export const hasPendingChanges = () => dirty.size > 0 || flushing;
export const getSyncError = () => lastSyncError;
/** Sends anything unsent now and waits for it (used before reloading the page) */
export async function flushNow() { clearTimeout(flushTimer); flushTimer = null; await flush(); }

if (serverState && typeof window !== "undefined") {
  window.addEventListener("pagehide", () => { if (dirty.size) flush(true); });
  // Notice changes made elsewhere: a scheduled sheet sync, the data API, or a colleague
  setInterval(async () => {
    if (document.hidden || hasPendingChanges()) return;
    try {
      const res = await fetch("/api/version", { credentials: "same-origin", headers: { Accept: "application/json" } });
      if (res.status === 401) { emit("orgintel:signed-out"); return; }
      if (!res.ok) return;
      const v = await res.json();
      const changed = SYNCED[STORAGE_KEYS.TENANTS].filter(t => v.revs[t.id] !== undefined && v.revs[t.id] !== t.rev).map(t => t.id);
      const unreadHere = SYNCED[STORAGE_KEYS.NOTIFICATIONS].filter(n => !n.isRead).length;
      if (changed.length || v.unread > unreadHere) emit("orgintel:remote-change", { ids: changed });
    } catch (e) { /* offline for a moment */ }
  }, 30000);
}

/**
 * Re-reads the audit trail and alerts from the server. Those two lists also grow on the server
 * (syncs, briefings, invites), so views that show them ask for the current copy first.
 */
export async function refreshFromServer() {
  if (!serverState || hasPendingChanges()) return false;
  try {
    const res = await fetch("/api/state", { credentials: "same-origin", headers: { Accept: "application/json" } });
    if (res.status === 401) { emit("orgintel:signed-out"); return false; }
    if (!res.ok) return false;
    const fresh = await res.json();
    if (!fresh.user || hasPendingChanges()) return false;
    const before = SYNCED[STORAGE_KEYS.AUDIT_LOGS].length + ":" + SYNCED[STORAGE_KEYS.NOTIFICATIONS].length;
    SYNCED[STORAGE_KEYS.AUDIT_LOGS] = fresh.auditLogs || [];
    SYNCED[STORAGE_KEYS.NOTIFICATIONS] = fresh.notifications || [];
    // Results of automatic action checks are written by the server: copy them onto the actions held here
    const outcomes = new Map((fresh.actions || []).map(x => [x.tenantId + "|" + x.id, x.actualOutcome || null]));
    SYNCED[STORAGE_KEYS.ACTIONS].forEach(x => { const k = x.tenantId + "|" + x.id; if (outcomes.has(k)) x.actualOutcome = outcomes.get(k); });
    emit("orgintel:lists-refreshed");
    return before !== SYNCED[STORAGE_KEYS.AUDIT_LOGS].length + ":" + SYNCED[STORAGE_KEYS.NOTIFICATIONS].length;
  } catch (e) { return false; }
}

/* ---------- Public API used by the rest of the app ---------- */
export function saveStorage(key, data) {
  if (serverState) {
    if (key in SYNCED) { SYNCED[key] = data; dirty.add(key); scheduleFlush(); return true; }
    if (key === STORAGE_KEYS.ACTIVE_USER || key === STORAGE_KEYS.AUTH_SESSION || key === STORAGE_KEYS.USERS) return true;   // the server owns accounts
    ls.set(perUser(key), JSON.stringify(data));
    return true;
  }
  ls.set(key, JSON.stringify(data));
  return true;
}

export function loadStorage(key, defaultValue = null) {
  try {
    if (serverState) {
      if (key in SYNCED) return SYNCED[key];
      if (key === STORAGE_KEYS.AUTH_SESSION) return true;
      if (key === STORAGE_KEYS.USERS) return [];
      if (key === STORAGE_KEYS.ACTIVE_USER) {
        let active = null;
        try { active = JSON.parse(ls.get(perUser(STORAGE_KEYS.ACTIVE_TENANT))); } catch (e) { /* none saved */ }
        return serverUserFor(active);
      }
      const raw = ls.get(perUser(key));
      return raw ? JSON.parse(raw) : defaultValue;
    }
    const raw = ls.get(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw);
  } catch (err) {
    return defaultValue;
  }
}

/**
 * Exports a backup of what this browser can see, as a downloadable JSON file
 */
export function exportDatabaseBackup() {
  const backupPayload = {
    appName: "ORGINTEL",
    version: "3.0",
    schemaVersion: SCHEMA_VERSION,
    mode: STORAGE_MODE,
    exportedAt: new Date().toISOString(),
    tenants: loadStorage(STORAGE_KEYS.TENANTS),
    actions: loadStorage(STORAGE_KEYS.ACTIONS),
    auditLogs: loadStorage(STORAGE_KEYS.AUDIT_LOGS),
    notifications: loadStorage(STORAGE_KEYS.NOTIFICATIONS)
  };

  const jsonStr = JSON.stringify(backupPayload, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ORGINTEL_export_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Restores a backup. Only available for local (demo) data: a server account's data is restored
 * on the server, not by overwriting it from a browser.
 */
export function importDatabaseBackup(jsonContent) {
  if (serverState) {
    return { success: false, message: "Restoring from a file is only available in the demo. Your organisation's data is kept on the server." };
  }
  try {
    const parsed = JSON.parse(jsonContent);
    if (parsed.appName !== "ORGINTEL" || parsed.schemaVersion !== SCHEMA_VERSION) {
      throw new Error("This file was not made by this version of ORGINTEL");
    }
    if (parsed.tenants) saveStorage(STORAGE_KEYS.TENANTS, parsed.tenants);
    if (parsed.actions) saveStorage(STORAGE_KEYS.ACTIONS, parsed.actions);
    if (parsed.auditLogs) saveStorage(STORAGE_KEYS.AUDIT_LOGS, parsed.auditLogs);
    if (parsed.notifications) saveStorage(STORAGE_KEYS.NOTIFICATIONS, parsed.notifications);
    return { success: true, message: "Backup restored. Reloading." };
  } catch (err) {
    return { success: false, message: `Could not restore: ${err.message}` };
  }
}

/**
 * Resets local (demo) data to its starting state. Never touches server data.
 */
export function resetDatabaseToDefaults() {
  if (serverState) return false;
  const demo = isDemoSession();
  const user = ls.get(STORAGE_KEYS.ACTIVE_USER);
  Object.values(STORAGE_KEYS).forEach(k => ls.remove(k));
  ls.set(SCHEMA_KEY, String(SCHEMA_VERSION));
  if (demo && user) { ls.set(STORAGE_KEYS.ACTIVE_USER, user); ls.set(STORAGE_KEYS.AUTH_SESSION, "true"); setDemoSession(true); }
  return true;
}
