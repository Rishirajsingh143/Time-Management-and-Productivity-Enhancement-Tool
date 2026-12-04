/**
 * Cadence Unified Data Layer (js/core/api.js)
 * ---------------------------------------------------------------------------
 * Every data operation in the app goes through this single file.
 * Currently backed by localStorage (seeded mock data) with 300-500ms simulated
 * network latency. Flip USE_REAL_API = true and set BASE_URL to connect to
 * the Java (JDBC + MySQL) REST backend with zero changes to UI code.
 */

import { getStore, setStore, clearAllStore } from './storage.js';
import { createSeedData } from '../data/seed.js';
import { computeProductivityScore, resolveAppPath } from './utils.js';

export const USE_REAL_API = true;
export const BASE_URL = 'http://localhost:8080';

const DB_KEY = 'db_v3';
const SESSION_KEY = 'session';

function delay() {
  const ms = 300 + Math.floor(Math.random() * 250);
  return new Promise((res) => setTimeout(res, ms));
}

function getDB() {
  let db = getStore(DB_KEY, null);
  if (!db || !Array.isArray(db.users) || db.users.length === 0) {
    db = createSeedData();
    setStore(DB_KEY, db);
  }
  return db;
}

function saveDB(db) {
  setStore(DB_KEY, db);
}

function getToken() {
  const session = getStore(SESSION_KEY, null);
  return session?.token || '';
}

async function realFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (res.status === 401 && !path.startsWith('/api/auth/')) {
    localStorage.removeItem('cadence_session');
    window.location.replace(resolveAppPath('pages/auth/login.html'));
    throw new Error('Session expired. Please sign in again.');
  }
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

function appendLog(db, actor, action, target) {
  db.activityLog.unshift({
    id: `log-${Date.now()}`,
    actor: actor || 'Admin',
    action,
    target,
    timestamp: new Date().toISOString(),
  });
}

// ============================================================================
// AUTH ENDPOINTS
// ============================================================================

/** POST /api/auth/login */
export async function login({ email, password, role }) {
  if (USE_REAL_API) return realFetch('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password, role }) });
  await delay();
  const db = getDB();
  const user = db.users.find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase());
  if (!user || user.password !== password) {
    throw new Error('Invalid email or password.');
  }
  if (role && user.role !== role) {
    throw new Error(`This account does not have ${role} access.`);
  }
  if (user.status === 'Inactive') {
    throw new Error('Your account is inactive. Contact an administrator.');
  }
  user.lastActive = new Date().toISOString();
  saveDB(db);
  const { password: _p, ...safeUser } = user;
  return { token: `mock-jwt-${user.id}-${Date.now()}`, user: safeUser };
}

/** POST /api/auth/register */
export async function register({ name, email, password }) {
  if (USE_REAL_API) return realFetch('/api/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });
  await delay();
  const db = getDB();
  const exists = db.users.some((u) => u.email.toLowerCase() === String(email).trim().toLowerCase());
  if (exists) throw new Error('An account with this email already exists.');

  const newUser = {
    id: `u-${Date.now()}`,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password,
    role: 'USER',
    status: 'Active',
    dailyTarget: db.settings.dailyTargetHours || 6,
    lastActive: new Date().toISOString(),
    createdAt: new Date().toISOString().slice(0, 10),
  };
  db.users.push(newUser);
  appendLog(db, newUser.name, 'USER_REGISTERED', `${newUser.email} joined Cadence`);
  saveDB(db);
  const { password: _p, ...safeUser } = newUser;
  return { token: `mock-jwt-${newUser.id}-${Date.now()}`, user: safeUser };
}

/** POST /api/auth/logout */
export async function logout() {
  if (USE_REAL_API) return realFetch('/api/auth/logout', { method: 'POST' });
  await delay();
  return { ok: true };
}

// ============================================================================
// USERS ENDPOINTS
// ============================================================================

/** GET /api/users */
export async function getUsers() {
  if (USE_REAL_API) return realFetch('/api/users');
  await delay();
  const db = getDB();
  return db.users.map(({ password: _p, ...u }) => u);
}

/** POST /api/users */
export async function createUser(payload, actorName = 'Admin') {
  if (USE_REAL_API) return realFetch('/api/users', { method: 'POST', body: JSON.stringify(payload) });
  await delay();
  const db = getDB();
  if (db.users.some((u) => u.email.toLowerCase() === payload.email.toLowerCase())) {
    throw new Error('Email already in use.');
  }
  const user = {
    id: `u-${Date.now()}`,
    name: payload.name,
    email: payload.email.toLowerCase(),
    password: payload.password || 'User@123',
    role: payload.role || 'USER',
    status: payload.status || 'Active',
    dailyTarget: Number(payload.dailyTarget) || 6,
    lastActive: new Date().toISOString(),
    createdAt: new Date().toISOString().slice(0, 10),
  };
  db.users.unshift(user);
  appendLog(db, actorName, 'USER_CREATED', `Created ${user.name} (${user.role})`);
  saveDB(db);
  const { password: _p, ...safeUser } = user;
  return safeUser;
}

/** PUT /api/users/:id */
export async function updateUser(id, updates, actorName = 'Admin') {
  if (USE_REAL_API) return realFetch(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(updates) });
  await delay();
  const db = getDB();
  const idx = db.users.findIndex((u) => u.id === id);
  if (idx === -1) throw new Error('User not found.');
  db.users[idx] = { ...db.users[idx], ...updates };
  appendLog(db, actorName, 'USER_UPDATED', `Updated ${db.users[idx].name}`);
  saveDB(db);
  const { password: _p, ...safeUser } = db.users[idx];
  return safeUser;
}

/** DELETE /api/users/:id */
export async function deleteUser(id, actorName = 'Admin') {
  if (USE_REAL_API) return realFetch(`/api/users/${id}`, { method: 'DELETE' });
  await delay();
  const db = getDB();
  const target = db.users.find((u) => u.id === id);
  db.users = db.users.filter((u) => u.id !== id);
  db.timeEntries = db.timeEntries.filter((e) => e.userId !== id);
  if (target) appendLog(db, actorName, 'USER_DELETED', `Deleted ${target.name}`);
  saveDB(db);
  return { deleted: id };
}

// ============================================================================
// TIME ENTRIES ENDPOINTS
// ============================================================================

/** GET /api/time-entries?userId=&from=&to=&category= */
export async function getTimeEntries(filters = {}) {
  if (USE_REAL_API) {
    const q = new URLSearchParams(filters).toString();
    return realFetch(`/api/time-entries${q ? `?${q}` : ''}`);
  }
  await delay();
  const db = getDB();
  return db.timeEntries
    .filter((e) => {
      if (filters.userId && e.userId !== filters.userId) return false;
      if (filters.from && e.date < filters.from) return false;
      if (filters.to && e.date > filters.to) return false;
      if (filters.category && filters.category !== 'All' && e.category !== filters.category) return false;
      return true;
    })
    .sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime));
}

/** POST /api/time-entries */
export async function createTimeEntry(entry) {
  if (USE_REAL_API) return realFetch('/api/time-entries', { method: 'POST', body: JSON.stringify(entry) });
  await delay();
  const db = getDB();
  const created = {
    id: entry.id || `te-${Date.now()}`,
    createdAt: new Date().toISOString(),
    ...entry,
  };
  db.timeEntries.unshift(created);
  saveDB(db);
  return created;
}

/** PUT /api/time-entries/:id */
export async function updateTimeEntry(id, updates) {
  if (USE_REAL_API) return realFetch(`/api/time-entries/${id}`, { method: 'PUT', body: JSON.stringify(updates) });
  await delay();
  const db = getDB();
  const idx = db.timeEntries.findIndex((e) => e.id === id);
  if (idx === -1) throw new Error('Time entry not found.');
  db.timeEntries[idx] = { ...db.timeEntries[idx], ...updates };
  saveDB(db);
  return db.timeEntries[idx];
}

/** DELETE /api/time-entries/:id */
export async function deleteTimeEntry(id) {
  if (USE_REAL_API) return realFetch(`/api/time-entries/${id}`, { method: 'DELETE' });
  await delay();
  const db = getDB();
  db.timeEntries = db.timeEntries.filter((e) => e.id !== id);
  saveDB(db);
  return { deleted: id };
}

// ============================================================================
// INSIGHTS ENDPOINTS
// ============================================================================

/** GET /api/insights/summary */
export async function getInsightsSummary({ userId, from, to, daysCount = 7 }) {
  if (USE_REAL_API) {
    const q = new URLSearchParams({ userId, from, to }).toString();
    return realFetch(`/api/insights/summary?${q}`);
  }
  const entries = await getTimeEntries({ userId, from, to });
  const db = getDB();
  return computeProductivityScore(entries, db.settings, daysCount);
}

/** GET /api/insights/category-breakdown */
export async function getCategoryBreakdown({ userId, from, to }) {
  if (USE_REAL_API) {
    const q = new URLSearchParams({ userId, from, to }).toString();
    return realFetch(`/api/insights/category-breakdown?${q}`);
  }
  const entries = await getTimeEntries({ userId, from, to });
  const map = {};
  entries.forEach((e) => {
    map[e.category] = (map[e.category] || 0) + e.durationMinutes;
  });
  return map;
}

/** GET /api/insights/daily-hours */
export async function getDailyHours({ userId, from, to }) {
  if (USE_REAL_API) {
    const q = new URLSearchParams({ userId, from, to }).toString();
    return realFetch(`/api/insights/daily-hours?${q}`);
  }
  const entries = await getTimeEntries({ userId, from, to });
  const map = {};
  entries.forEach((e) => {
    map[e.date] = (map[e.date] || 0) + e.durationMinutes / 60;
  });
  return map;
}

/** GET /api/insights/best-hours */
export async function getBestHours({ userId, from, to }) {
  if (USE_REAL_API) {
    const q = new URLSearchParams({ userId, from, to }).toString();
    return realFetch(`/api/insights/best-hours?${q}`);
  }
  const entries = await getTimeEntries({ userId, from, to });
  const hours = new Array(24).fill(0);
  entries.forEach((e) => {
    const h = Number((e.startTime || '09:00').split(':')[0]);
    if (!Number.isNaN(h)) hours[h] += e.durationMinutes / 60;
  });
  return hours;
}

// ============================================================================
// SUGGESTIONS & GOALS
// ============================================================================

/** GET /api/suggestions */
export async function getSuggestions(userId) {
  if (USE_REAL_API) return realFetch(`/api/suggestions?userId=${encodeURIComponent(userId)}`);
  await delay();
  const db = getDB();
  return db.suggestions.filter((s) => !userId || s.userId === userId);
}

/** PUT /api/suggestions/:id/status */
export async function updateSuggestionStatus(id, status) {
  if (USE_REAL_API) return realFetch(`/api/suggestions/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) });
  await delay();
  const db = getDB();
  const item = db.suggestions.find((s) => s.id === id);
  if (!item) throw new Error('Suggestion not found.');
  item.status = status;
  saveDB(db);
  return item;
}

/** GET /api/goals */
export async function getGoals(userId) {
  if (USE_REAL_API) return realFetch(`/api/goals?userId=${encodeURIComponent(userId)}`);
  await delay();
  const db = getDB();
  return db.goals.filter((g) => g.userId === userId);
}

/** POST /api/goals */
export async function createGoal(goal) {
  if (USE_REAL_API) return realFetch('/api/goals', { method: 'POST', body: JSON.stringify(goal) });
  await delay();
  const db = getDB();
  const created = { id: `g-${Date.now()}`, ...goal };
  db.goals.push(created);
  saveDB(db);
  return created;
}

/** PUT /api/goals/:id */
export async function updateGoal(id, updates) {
  if (USE_REAL_API) return realFetch(`/api/goals/${id}`, { method: 'PUT', body: JSON.stringify(updates) });
  await delay();
  const db = getDB();
  const idx = db.goals.findIndex((g) => g.id === id);
  if (idx === -1) throw new Error('Goal not found.');
  db.goals[idx] = { ...db.goals[idx], ...updates };
  saveDB(db);
  return db.goals[idx];
}

/** DELETE /api/goals/:id */
export async function deleteGoal(id) {
  if (USE_REAL_API) return realFetch(`/api/goals/${id}`, { method: 'DELETE' });
  await delay();
  const db = getDB();
  db.goals = db.goals.filter((g) => g.id !== id);
  saveDB(db);
  return { deleted: id };
}

// ============================================================================
// SETTINGS, INTEGRATIONS, NOTIFICATIONS, ACTIVITY LOG, REPORTS
// ============================================================================

/** GET /api/settings */
export async function getSettings() {
  if (USE_REAL_API) return realFetch('/api/settings');
  await delay();
  return getDB().settings;
}

/** PUT /api/settings */
export async function updateSettings(newSettings, actorName = 'Admin') {
  if (USE_REAL_API) return realFetch('/api/settings', { method: 'PUT', body: JSON.stringify(newSettings) });
  await delay();
  const db = getDB();
  db.settings = { ...db.settings, ...newSettings };
  appendLog(db, actorName, 'SETTINGS_UPDATE', 'Updated productivity targets & score weights');
  saveDB(db);
  return db.settings;
}

/** GET /api/integrations */
export async function getIntegrations() {
  if (USE_REAL_API) return realFetch('/api/integrations');
  await delay();
  return getDB().integrations;
}

/** PUT /api/integrations/:id */
export async function updateIntegration(id, updates, actorName = 'Admin') {
  if (USE_REAL_API) return realFetch(`/api/integrations/${id}`, { method: 'PUT', body: JSON.stringify(updates) });
  await new Promise((res) => setTimeout(res, 900));
  const db = getDB();
  const idx = db.integrations.findIndex((i) => i.id === id);
  if (idx === -1) throw new Error('Integration not found.');
  db.integrations[idx] = { ...db.integrations[idx], ...updates };
  appendLog(db, actorName, 'INTEGRATION_UPDATE', `${db.integrations[idx].name} ${updates.connected ? 'connected' : updates.connected === false ? 'disconnected' : 'synced'}`);
  saveDB(db);
  return db.integrations[idx];
}

/** GET /api/notifications */
export async function getNotifications(userId) {
  if (USE_REAL_API) return realFetch(`/api/notifications?userId=${encodeURIComponent(userId)}`);
  await delay();
  const db = getDB();
  return db.notifications.filter((n) => n.userId === userId);
}

/** PUT /api/notifications/:id/read */
export async function markNotificationRead(id) {
  if (USE_REAL_API) return realFetch(`/api/notifications/${id}/read`, { method: 'PUT' });
  await delay();
  const db = getDB();
  const n = db.notifications.find((item) => item.id === id);
  if (n) n.read = true;
  saveDB(db);
  return n;
}

/** Mark all notifications read for a user */
export async function markAllNotificationsRead(userId) {
  if (USE_REAL_API) return realFetch('/api/notifications/read-all', { method: 'PUT' });
  await delay();
  const db = getDB();
  db.notifications.forEach((n) => {
    if (n.userId === userId) n.read = true;
  });
  saveDB(db);
  return { ok: true };
}

/** GET /api/activity-log */
export async function getActivityLog() {
  if (USE_REAL_API) return realFetch('/api/activity-log');
  await delay();
  return getDB().activityLog;
}

/** GET /api/reports/summary */
export async function getReportsSummary(filters = {}) {
  if (USE_REAL_API) {
    const q = new URLSearchParams(filters).toString();
    return realFetch(`/api/reports/summary?${q}`);
  }
  await delay();
  const db = getDB();
  const entries = db.timeEntries.filter((e) => {
    if (filters.userId && filters.userId !== 'All' && e.userId !== filters.userId) return false;
    if (filters.from && e.date < filters.from) return false;
    if (filters.to && e.date > filters.to) return false;
    if (filters.category && filters.category !== 'All' && e.category !== filters.category) return false;
    return true;
  });

  const userSummaries = db.users
    .filter((u) => u.role === 'USER')
    .map((u) => {
      const uEntries = entries.filter((e) => e.userId === u.id);
      const calc = computeProductivityScore(uEntries, db.settings, 7);
      return { ...u, ...calc, entriesCount: uEntries.length };
    });

  return { entries, userSummaries, settings: db.settings };
}

/** Reset local demo database to initial seed */
export async function resetDemoData() {
  clearAllStore();
  const db = createSeedData();
  setStore(DB_KEY, db);
  return { ok: true };
}
