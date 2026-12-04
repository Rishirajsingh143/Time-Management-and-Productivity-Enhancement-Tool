/**
 * Session management and role-based route guarding.
 */

import { getStore, setStore, removeStore } from './storage.js';
import { resolveAppPath } from './utils.js';
import * as api from './api.js';

const SESSION_KEY = 'session';

/**
 * Get current logged-in session ({ token, user }) or null.
 * @returns {{ token: string, user: Object }|null}
 */
export function getSession() {
  return getStore(SESSION_KEY, null);
}

/**
 * Persist session after login/register.
 * @param {{ token: string, user: Object }} session
 */
export function setSession(session) {
  setStore(SESSION_KEY, session);
}

/**
 * Update cached user fields in the active session.
 * @param {Object} updates
 */
export function updateSessionUser(updates) {
  const s = getSession();
  if (!s) return;
  s.user = { ...s.user, ...updates };
  setSession(s);
}

/**
 * Guard a dashboard page by required role ('USER' or 'ADMIN').
 * Redirects to login if unauthenticated, or access-denied if wrong role.
 * @param {'USER'|'ADMIN'} requiredRole
 * @returns {Object|null} Active user object if authorized.
 */
export function guardPage(requiredRole) {
  const session = getSession();
  if (!session || !session.user) {
    window.location.replace(resolveAppPath('pages/auth/login.html'));
    return null;
  }
  if (requiredRole && session.user.role !== requiredRole) {
    window.location.replace(resolveAppPath('pages/auth/access-denied.html'));
    return null;
  }
  return session.user;
}

/**
 * Redirect already-authenticated users away from auth pages to their dashboard.
 */
export function redirectIfAuthenticated() {
  const session = getSession();
  if (!session || !session.user) return;
  const dest = session.user.role === 'ADMIN'
    ? 'pages/admin/overview.html'
    : 'pages/user/overview.html';
  window.location.replace(resolveAppPath(dest));
}

/**
 * Log out and redirect to login page.
 */
export async function logoutUser() {
  try {
    await api.logout();
  } catch {
    // ignore network errors on logout
  }
  removeStore(SESSION_KEY);
  window.location.replace(resolveAppPath('pages/auth/login.html'));
}
