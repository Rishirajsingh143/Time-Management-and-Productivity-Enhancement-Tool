/**
 * Light/Dark theme controller with prefers-color-scheme detection and persistence.
 */

import { getStore, setStore } from './storage.js';

const THEME_KEY = 'theme';

/**
 * Initialize theme on page load and bind any [data-theme-toggle] buttons.
 */
export function initTheme() {
  const saved = getStore(THEME_KEY, null);
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  applyTheme(theme);

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-theme-toggle]');
    if (!btn) return;
    toggleTheme();
  });
}

/**
 * Apply theme attribute to document root.
 * @param {'light'|'dark'} theme
 */
export function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  setStore(THEME_KEY, theme);
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    const sun = btn.querySelector('[data-icon-sun]');
    const moon = btn.querySelector('[data-icon-moon]');
    if (sun && moon) {
      sun.classList.toggle('hidden', theme !== 'dark');
      moon.classList.toggle('hidden', theme === 'dark');
    }
  });
}

/**
 * Toggle between light and dark theme.
 * @returns {'light'|'dark'}
 */
export function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

/**
 * Get current active theme.
 * @returns {'light'|'dark'}
 */
export function getTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}
