/**
 * Unified Dashboard Shell initializer for all User and Admin pages.
 */

import { initTheme } from '../core/theme.js';
import { guardPage } from '../core/auth.js';
import { openModal } from '../core/modal.js';
import { resolveAppPath } from '../core/utils.js';
import { renderSidebar } from './sidebar.js';
import { renderTopbar } from './topbar.js';
import { initCommandPalette } from './palette.js';
import { maybeStartTour } from './tour.js';

/**
 * Boot the dashboard shell, verify role, render sidebar + topbar, bind shortcuts.
 * @param {{ role: 'USER'|'ADMIN', activePage: string, pageTitle: string }} opts
 * @returns {Promise<Object|null>} Authorized user object or null.
 */
export async function bootDashboard({ role, activePage, pageTitle }) {
  initTheme();
  const user = guardPage(role);
  if (!user) return null;

  const shellEl = document.getElementById('dashboardShell');
  const palette = initCommandPalette(role);

  function openShortcutsModal() {
    const body = document.createElement('div');
    body.className = 'flex-col gap-3 text-sm';
    body.innerHTML = `
      <div class="flex justify-between"><span>Open Command Palette</span><span class="kbd">Ctrl / Cmd + K</span></div>
      <div class="flex justify-between"><span>Go to Dashboard Overview</span><span class="kbd">G then D</span></div>
      <div class="flex justify-between"><span>New Time Entry (User)</span><span class="kbd">N</span></div>
      <div class="flex justify-between"><span>Start / Pause Timer (Track page)</span><span class="kbd">Space</span></div>
      <div class="flex justify-between"><span>Show Keyboard Shortcuts</span><span class="kbd">?</span></div>
    `;
    openModal({ title: 'Keyboard Shortcuts', body });
  }

  renderSidebar({ user, activePage, shellEl });
  await renderTopbar({
    user,
    pageTitle,
    shellEl,
    onOpenPalette: palette.open,
    onOpenShortcuts: openShortcutsModal,
  });

  if (window.lucide) window.lucide.createIcons();

  // Global keyboard shortcuts
  let gPressedAt = 0;
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      palette.open();
      return;
    }

    if (typing) return;

    if (e.key === '?') {
      e.preventDefault();
      openShortcutsModal();
      return;
    }

    if (e.key.toLowerCase() === 'g') {
      gPressedAt = Date.now();
      return;
    }

    if (e.key.toLowerCase() === 'd' && Date.now() - gPressedAt < 900) {
      e.preventDefault();
      const dest = role === 'ADMIN' ? 'pages/admin/overview.html' : 'pages/user/overview.html';
      window.location.href = resolveAppPath(dest);
      return;
    }

    if (e.key.toLowerCase() === 'n' && role === 'USER') {
      e.preventDefault();
      window.location.href = resolveAppPath('pages/user/track.html');
    }
  });

  maybeStartTour(user);
  return user;
}
