/**
 * Role-aware collapsible sidebar with mobile off-canvas drawer.
 */

import { getInitials, resolveAppPath } from '../core/utils.js';
import { getStore, setStore } from '../core/storage.js';

const USER_NAV = [
  {
    group: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: 'layout-dashboard', path: 'pages/user/overview.html' },
      { id: 'track', label: 'Track Time', icon: 'timer', path: 'pages/user/track.html' },
      { id: 'timesheet', label: 'Timesheet', icon: 'calendar-clock', path: 'pages/user/timesheet.html' },
    ],
  },
  {
    group: 'Analytics & Growth',
    items: [
      { id: 'insights', label: 'Insights', icon: 'bar-chart-3', path: 'pages/user/insights.html' },
      { id: 'suggestions', label: 'Suggestions', icon: 'lightbulb', path: 'pages/user/suggestions.html' },
      { id: 'goals', label: 'Goals', icon: 'target', path: 'pages/user/goals.html' },
    ],
  },
  {
    group: 'Account',
    items: [
      { id: 'profile', label: 'Profile', icon: 'user-cog', path: 'pages/user/profile.html' },
    ],
  },
];

const ADMIN_NAV = [
  {
    group: 'Administration',
    items: [
      { id: 'overview', label: 'Overview', icon: 'layout-dashboard', path: 'pages/admin/overview.html' },
      { id: 'users', label: 'Users', icon: 'users', path: 'pages/admin/users.html' },
      { id: 'settings', label: 'Productivity Settings', icon: 'sliders-horizontal', path: 'pages/admin/settings.html' },
    ],
  },
  {
    group: 'Operations',
    items: [
      { id: 'integrations', label: 'Integrations', icon: 'blocks', path: 'pages/admin/integrations.html' },
      { id: 'reports', label: 'Reports', icon: 'file-bar-chart', path: 'pages/admin/reports.html' },
      { id: 'activity-log', label: 'Activity Log', icon: 'scroll-text', path: 'pages/admin/activity-log.html' },
    ],
  },
];

/**
 * Render the sidebar into #appSidebar and bind collapse/mobile events.
 * @param {{ user: Object, activePage: string, shellEl: HTMLElement }} opts
 */
export function renderSidebar({ user, activePage, shellEl }) {
  const sidebarEl = document.getElementById('appSidebar');
  if (!sidebarEl) return;

  const groups = user.role === 'ADMIN' ? ADMIN_NAV : USER_NAV;
  if (getStore('sidebar_collapsed', false)) {
    shellEl.classList.add('is-collapsed');
  }

  sidebarEl.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'sidebar__header';
  header.innerHTML = `
    <a href="${resolveAppPath('index.html')}" class="brand-logo">
      <img src="${resolveAppPath('assets/favicon.svg')}" alt="" class="brand-logo__icon">
      <span class="brand-logo__text">Cadence</span>
    </a>
    <button type="button" class="btn btn--icon btn--sm" id="sidebarCollapseBtn" aria-label="Collapse sidebar" data-tooltip="Collapse">
      <i data-lucide="panel-left-close" width="18" height="18"></i>
    </button>
  `;

  const nav = document.createElement('nav');
  nav.className = 'sidebar__nav';
  nav.setAttribute('aria-label', 'Dashboard navigation');

  groups.forEach((grp) => {
    const grpDiv = document.createElement('div');
    const label = document.createElement('div');
    label.className = 'sidebar__group-label';
    label.textContent = grp.group;
    grpDiv.appendChild(label);

    grp.items.forEach((item) => {
      const a = document.createElement('a');
      a.href = resolveAppPath(item.path);
      a.className = `sidebar__link${item.id === activePage ? ' is-active' : ''}`;
      a.dataset.navId = item.id;

      const icon = document.createElement('i');
      icon.setAttribute('data-lucide', item.icon);
      icon.setAttribute('width', '18');
      icon.setAttribute('height', '18');

      const span = document.createElement('span');
      span.className = 'sidebar__label';
      span.textContent = item.label;

      a.append(icon, span);
      grpDiv.appendChild(a);
    });

    nav.appendChild(grpDiv);
  });

  const footer = document.createElement('div');
  footer.className = 'sidebar__footer';
  const userBox = document.createElement('div');
  userBox.className = 'sidebar__user';

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = getInitials(user.name);

  const meta = document.createElement('div');
  meta.className = 'sidebar__user-meta';
  const uName = document.createElement('div');
  uName.className = 'sidebar__user-name';
  uName.textContent = user.name;
  const uRole = document.createElement('div');
  uRole.className = 'sidebar__user-role';
  uRole.textContent = user.role === 'ADMIN' ? 'Administrator' : 'Workspace Member';
  meta.append(uName, uRole);

  userBox.append(avatar, meta);
  footer.appendChild(userBox);

  sidebarEl.append(header, nav, footer);

  document.getElementById('sidebarCollapseBtn')?.addEventListener('click', () => {
    const collapsed = shellEl.classList.toggle('is-collapsed');
    setStore('sidebar_collapsed', collapsed);
  });

  const backdrop = document.getElementById('sidebarBackdrop');
  backdrop?.addEventListener('click', () => {
    shellEl.classList.remove('is-mobile-open');
  });
}
