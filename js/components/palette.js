/**
 * Command Palette (Ctrl/Cmd+K) to jump to any page or trigger quick actions.
 */

import { resolveAppPath } from '../core/utils.js';
import { toggleTheme } from '../core/theme.js';

export function initCommandPalette(role) {
  const overlay = document.createElement('div');
  overlay.className = 'palette-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Command palette');

  overlay.innerHTML = `
    <div class="palette">
      <div class="palette__input-wrap">
        <i data-lucide="search" width="18" height="18"></i>
        <input type="text" class="palette__input" id="paletteInput" placeholder="Jump to page or action...">
        <span class="kbd">Esc</span>
      </div>
      <div class="palette__list" id="paletteList"></div>
    </div>
  `;
  document.body.appendChild(overlay);

  const items = role === 'ADMIN'
    ? [
        { label: 'Admin Overview', hint: 'Page', run: () => go('pages/admin/overview.html') },
        { label: 'Manage Users', hint: 'Page', run: () => go('pages/admin/users.html') },
        { label: 'Productivity Settings', hint: 'Page', run: () => go('pages/admin/settings.html') },
        { label: 'Integrations', hint: 'Page', run: () => go('pages/admin/integrations.html') },
        { label: 'Reports & Export', hint: 'Page', run: () => go('pages/admin/reports.html') },
        { label: 'Activity Log', hint: 'Page', run: () => go('pages/admin/activity-log.html') },
        { label: 'Toggle Light / Dark Theme', hint: 'Action', run: () => toggleTheme() },
      ]
    : [
        { label: 'Overview Dashboard', hint: 'G then D', run: () => go('pages/user/overview.html') },
        { label: 'Track Time / Start Timer', hint: 'N', run: () => go('pages/user/track.html') },
        { label: 'Timesheet & CSV Export', hint: 'Page', run: () => go('pages/user/timesheet.html') },
        { label: 'Insights & Analytics', hint: 'Page', run: () => go('pages/user/insights.html') },
        { label: 'Smart Suggestions', hint: 'Page', run: () => go('pages/user/suggestions.html') },
        { label: 'Goals & Streaks', hint: 'Page', run: () => go('pages/user/goals.html') },
        { label: 'Profile & Preferences', hint: 'Page', run: () => go('pages/user/profile.html') },
        { label: 'Toggle Light / Dark Theme', hint: 'Action', run: () => toggleTheme() },
      ];

  function go(path) {
    window.location.href = resolveAppPath(path);
  }

  const input = overlay.querySelector('#paletteInput');
  const listEl = overlay.querySelector('#paletteList');
  let activeIdx = 0;
  let filtered = items;

  function renderList() {
    listEl.innerHTML = '';
    if (!filtered.length) {
      const p = document.createElement('div');
      p.className = 'muted text-sm';
      p.style.padding = '16px';
      p.textContent = 'No matching commands.';
      listEl.appendChild(p);
      return;
    }
    filtered.forEach((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `palette__item${idx === activeIdx ? ' is-selected' : ''}`;
      const label = document.createElement('span');
      label.textContent = item.label;
      const hint = document.createElement('span');
      hint.className = 'kbd';
      hint.textContent = item.hint;
      btn.append(label, hint);
      btn.addEventListener('click', () => {
        close();
        item.run();
      });
      listEl.appendChild(btn);
    });
  }

  function open() {
    overlay.classList.add('is-open');
    input.value = '';
    filtered = items;
    activeIdx = 0;
    renderList();
    setTimeout(() => input.focus(), 20);
  }

  function close() {
    overlay.classList.remove('is-open');
  }

  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    filtered = items.filter((i) => i.label.toLowerCase().includes(q));
    activeIdx = 0;
    renderList();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIdx = (activeIdx + 1) % Math.max(1, filtered.length);
      renderList();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIdx = (activeIdx - 1 + filtered.length) % Math.max(1, filtered.length);
      renderList();
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      const target = filtered[activeIdx];
      close();
      target.run();
    } else if (e.key === 'Escape') {
      close();
    }
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  return { open, close };
}
