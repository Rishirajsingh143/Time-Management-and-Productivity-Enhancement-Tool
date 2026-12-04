/**
 * Dashboard Topbar: mobile menu toggle, breadcrumb, Cmd+K search trigger,
 * notifications dropdown, theme toggle, shortcuts help, and profile menu.
 */

import { getInitials, formatRelativeTime, resolveAppPath } from '../core/utils.js';
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../core/api.js';
import { logoutUser } from '../core/auth.js';

/**
 * Render the topbar into #appTopbar.
 * @param {{ user: Object, pageTitle: string, shellEl: HTMLElement, onOpenPalette: Function, onOpenShortcuts: Function }} opts
 */
export async function renderTopbar({ user, pageTitle, shellEl, onOpenPalette, onOpenShortcuts }) {
  const topbarEl = document.getElementById('appTopbar');
  if (!topbarEl) return;

  const roleLabel = user.role === 'ADMIN' ? 'Admin' : 'User';

  topbarEl.innerHTML = `
    <div class="topbar__left">
      <button type="button" class="btn btn--icon topbar__mobile-toggle" id="mobileSidebarBtn" aria-label="Open navigation">
        <i data-lucide="menu" width="20" height="20"></i>
      </button>
      <div class="topbar__breadcrumb">
        <span class="muted">${roleLabel}</span>
        <span class="muted">/</span>
        <strong id="topbarTitle"></strong>
      </div>
    </div>
    <div class="topbar__right">
      <button type="button" class="topbar__search-btn" id="topbarSearchBtn" aria-label="Open command palette">
        <i data-lucide="search" width="14" height="14"></i>
        <span class="hidden-mobile">Quick jump...</span>
        <span class="kbd">Ctrl K</span>
      </button>

      <button type="button" class="btn btn--icon" id="shortcutsHelpBtn" aria-label="Keyboard shortcuts" data-tooltip="Shortcuts (?)">
        <i data-lucide="keyboard" width="18" height="18"></i>
      </button>

      <button type="button" class="btn btn--icon" data-theme-toggle aria-label="Toggle theme">
        <i data-lucide="sun" data-icon-sun class="hidden" width="18" height="18"></i>
        <i data-lucide="moon" data-icon-moon width="18" height="18"></i>
      </button>

      <div class="dropdown">
        <button type="button" class="btn btn--icon notif-btn" id="notifToggleBtn" aria-label="Notifications">
          <i data-lucide="bell" width="18" height="18"></i>
          <span class="notif-badge hidden" id="notifCountBadge">0</span>
        </button>
        <div class="dropdown__menu" id="notifMenu" style="width:300px;">
          <div class="flex items-center justify-between" style="padding:6px 10px;">
            <strong class="text-xs">Notifications</strong>
            <button type="button" class="text-xs" id="markAllReadBtn" style="color:var(--primary);font-weight:600;">Mark all read</button>
          </div>
          <div id="notifList" class="flex-col gap-1" style="max-height:260px;overflow-y:auto;"></div>
        </div>
      </div>

      <div class="dropdown">
        <button type="button" class="btn btn--ghost btn--sm" id="profileMenuBtn" aria-label="Profile menu">
          <span class="avatar avatar--sm" id="topbarAvatar"></span>
        </button>
        <div class="dropdown__menu" id="profileMenu">
          <div style="padding:8px 12px;border-bottom:1px solid var(--border);margin-bottom:4px;">
            <div class="font-semibold text-sm" id="menuUserName"></div>
            <div class="text-xs muted" id="menuUserEmail"></div>
          </div>
          ${user.role === 'USER' ? `<a href="${resolveAppPath('pages/user/profile.html')}" class="dropdown__item"><i data-lucide="user" width="15" height="15"></i> Profile &amp; Preferences</a>` : ''}
          <button type="button" class="dropdown__item" id="logoutBtn" style="color:var(--danger);">
            <i data-lucide="log-out" width="15" height="15"></i> Sign out
          </button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('topbarTitle').textContent = pageTitle;
  document.getElementById('topbarAvatar').textContent = getInitials(user.name);
  document.getElementById('menuUserName').textContent = user.name;
  document.getElementById('menuUserEmail').textContent = user.email;

  document.getElementById('mobileSidebarBtn')?.addEventListener('click', () => {
    shellEl.classList.toggle('is-mobile-open');
  });

  document.getElementById('topbarSearchBtn')?.addEventListener('click', onOpenPalette);
  document.getElementById('shortcutsHelpBtn')?.addEventListener('click', onOpenShortcuts);
  document.getElementById('logoutBtn')?.addEventListener('click', logoutUser);

  // Dropdown toggles
  const notifBtn = document.getElementById('notifToggleBtn');
  const notifMenu = document.getElementById('notifMenu');
  const profBtn = document.getElementById('profileMenuBtn');
  const profMenu = document.getElementById('profileMenu');

  notifBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    profMenu.classList.remove('is-open');
    notifMenu.classList.toggle('is-open');
  });

  profBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    notifMenu.classList.remove('is-open');
    profMenu.classList.toggle('is-open');
  });

  document.addEventListener('click', () => {
    notifMenu.classList.remove('is-open');
    profMenu.classList.remove('is-open');
  });

  await refreshNotifications(user.id);

  document.getElementById('markAllReadBtn')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    await markAllNotificationsRead(user.id);
    await refreshNotifications(user.id);
  });
}

async function refreshNotifications(userId) {
  const listEl = document.getElementById('notifList');
  const badgeEl = document.getElementById('notifCountBadge');
  if (!listEl || !badgeEl) return;

  try {
    const items = await getNotifications(userId);
    const unread = items.filter((n) => !n.read).length;
    badgeEl.textContent = String(unread);
    badgeEl.classList.toggle('hidden', unread === 0);

    listEl.innerHTML = '';
    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'text-xs muted';
      p.style.padding = '12px';
      p.textContent = 'No notifications.';
      listEl.appendChild(p);
      return;
    }

    items.forEach((n) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dropdown__item';
      btn.style.flexDirection = 'column';
      btn.style.alignItems = 'flex-start';
      btn.style.gap = '2px';
      if (!n.read) btn.style.background = 'var(--primary-soft)';

      const title = document.createElement('div');
      title.className = 'text-xs font-semibold';
      title.textContent = n.title;

      const body = document.createElement('div');
      body.className = 'text-xs muted';
      body.textContent = `${n.body} · ${formatRelativeTime(n.createdAt)}`;

      btn.append(title, body);
      btn.addEventListener('click', async () => {
        await markNotificationRead(n.id);
        await refreshNotifications(userId);
      });
      listEl.appendChild(btn);
    });
  } catch {
    // non-fatal
  }
}
