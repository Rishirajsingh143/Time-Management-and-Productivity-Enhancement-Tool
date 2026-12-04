import { bootDashboard } from '../components/shell.js';
import { getUsers, createUser, updateUser, deleteUser, getTimeEntries } from '../core/api.js';
import { renderDataTable } from '../components/table.js';
import { confirmDialog } from '../core/modal.js';
import { showToast } from '../core/toast.js';
import { getInitials, formatRelativeTime, formatDuration } from '../core/utils.js';

let adminUser = null;
let users = [];
let filtered = [];
let sortKey = 'name';
let sortDir = 'asc';
let page = 1;
const selectedIds = new Set();

(async function init() {
  adminUser = await bootDashboard({ role: 'ADMIN', activePage: 'users', pageTitle: 'Users' });
  if (!adminUser) return;

  await refreshUsers();
  bindControls();
})();

async function refreshUsers() {
  users = await getUsers();
  applyFilters();
}

function applyFilters() {
  const q = document.getElementById('userSearch').value.trim().toLowerCase();
  const role = document.getElementById('userRoleFilter').value;
  const status = document.getElementById('userStatusFilter').value;

  filtered = users.filter((u) => {
    if (role !== 'All' && u.role !== role) return false;
    if (status !== 'All' && u.status !== status) return false;
    if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
    return true;
  });

  filtered.sort((a, b) => {
    const cmp = String(a[sortKey] || '').localeCompare(String(b[sortKey] || ''));
    return sortDir === 'asc' ? cmp : -cmp;
  });

  renderTable();
}

function renderTable() {
  const bulkBtn = document.getElementById('bulkDeactivateBtn');
  bulkBtn.classList.toggle('hidden', selectedIds.size === 0);
  bulkBtn.textContent = `Deactivate Selected (${selectedIds.size})`;

  renderDataTable(document.getElementById('usersTableContainer'), {
    columns: [
      {
        key: 'name',
        label: 'Member',
        sortable: true,
        render: (u) => {
          const wrap = document.createElement('div');
          wrap.className = 'flex items-center gap-3';
          const av = document.createElement('span');
          av.className = 'avatar avatar--sm';
          av.textContent = getInitials(u.name);
          const nm = document.createElement('span');
          nm.className = 'font-semibold';
          nm.textContent = u.name;
          wrap.append(av, nm);
          return wrap;
        },
      },
      { key: 'email', label: 'Email', sortable: true },
      {
        key: 'role',
        label: 'Role',
        sortable: true,
        render: (u) => {
          const b = document.createElement('span');
          b.className = `badge ${u.role === 'ADMIN' ? 'badge--primary' : 'badge--neutral'}`;
          b.textContent = u.role;
          return b;
        },
      },
      {
        key: 'status',
        label: 'Status',
        sortable: true,
        render: (u) => {
          const b = document.createElement('span');
          b.className = `badge ${u.status === 'Active' ? 'badge--success' : 'badge--danger'}`;
          b.textContent = u.status;
          return b;
        },
      },
      { key: 'lastActive', label: 'Last Active', sortable: true, render: (u) => formatRelativeTime(u.lastActive) },
      {
        key: 'actions',
        label: 'Actions',
        render: (u) => {
          const box = document.createElement('div');
          box.className = 'flex gap-2';
          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'btn btn--ghost btn--sm';
          editBtn.textContent = 'Edit';
          editBtn.addEventListener('click', () => openUserFormDrawer(u));

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn--ghost btn--sm';
          delBtn.style.color = 'var(--danger)';
          delBtn.textContent = 'Delete';
          delBtn.disabled = u.id === adminUser.id;
          delBtn.addEventListener('click', () => handleDeleteUser(u));

          box.append(editBtn, delBtn);
          return box;
        },
      },
    ],
    rows: filtered,
    sortKey,
    sortDir,
    onSort: (k) => {
      if (sortKey === k) sortDir = sortDir === 'asc' ? 'desc' : 'asc';
      else { sortKey = k; sortDir = 'asc'; }
      applyFilters();
    },
    page,
    pageSize: 8,
    onPageChange: (p) => { page = p; renderTable(); },
    selectable: true,
    selectedIds,
    onSelectChange: () => renderTable(),
    onRowClick: (u) => openUserDetailDrawer(u),
    emptyMessage: 'No users match your filters.',
  });
}

function openDrawer(contentEl) {
  const overlay = document.getElementById('userDrawerOverlay');
  const drawer = document.getElementById('userDrawer');
  drawer.innerHTML = '';
  drawer.appendChild(contentEl);
  overlay.classList.add('is-open');
}

function closeDrawer() {
  document.getElementById('userDrawerOverlay').classList.remove('is-open');
}

function openUserFormDrawer(existing = null) {
  const wrap = document.createElement('div');
  wrap.className = 'flex-col gap-4';
  wrap.innerHTML = `
    <div class="flex items-center justify-between">
      <h2>${existing ? 'Edit User' : 'Add User'}</h2>
      <button type="button" class="btn btn--icon btn--sm" id="closeDrawerBtn">✕</button>
    </div>
    <form id="drawerUserForm" class="flex-col gap-4">
      <div class="field"><label class="field__label">Full Name</label><input class="field__input" id="uName" required></div>
      <div class="field"><label class="field__label">Email</label><input class="field__input" type="email" id="uEmail" required></div>
      <div class="field"><label class="field__label">Role</label>
        <select class="field__select" id="uRole"><option value="USER">USER</option><option value="ADMIN">ADMIN</option></select>
      </div>
      <div class="field"><label class="field__label">Status</label>
        <select class="field__select" id="uStatus"><option value="Active">Active</option><option value="Inactive">Inactive</option></select>
      </div>
      <div class="field"><label class="field__label">Daily Target (hours)</label><input class="field__input" type="number" id="uTarget" min="1" max="16" value="6"></div>
      <button type="submit" class="btn btn--primary">${existing ? 'Save Changes' : 'Create User'}</button>
    </form>
  `;

  openDrawer(wrap);
  wrap.querySelector('#closeDrawerBtn').addEventListener('click', closeDrawer);

  if (existing) {
    wrap.querySelector('#uName').value = existing.name;
    wrap.querySelector('#uEmail').value = existing.email;
    wrap.querySelector('#uRole').value = existing.role;
    wrap.querySelector('#uStatus').value = existing.status;
    wrap.querySelector('#uTarget').value = existing.dailyTarget || 6;
  }

  wrap.querySelector('#drawerUserForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: wrap.querySelector('#uName').value.trim(),
      email: wrap.querySelector('#uEmail').value.trim(),
      role: wrap.querySelector('#uRole').value,
      status: wrap.querySelector('#uStatus').value,
      dailyTarget: Number(wrap.querySelector('#uTarget').value) || 6,
    };
    try {
      if (existing) {
        await updateUser(existing.id, payload, adminUser.name);
        showToast('User updated', { type: 'success' });
      } else {
        await createUser(payload, adminUser.name);
        showToast('User created', { type: 'success' });
      }
      closeDrawer();
      await refreshUsers();
    } catch (err) {
      showToast(err.message, { type: 'danger' });
    }
  });
}

async function openUserDetailDrawer(user) {
  const entries = await getTimeEntries({ userId: user.id });
  const totalMin = entries.reduce((s, e) => s + e.durationMinutes, 0);

  const wrap = document.createElement('div');
  wrap.className = 'flex-col gap-4';
  wrap.innerHTML = `
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <span class="avatar">${getInitials(user.name)}</span>
        <div>
          <h3 id="dUserName"></h3>
          <div class="text-xs muted" id="dUserEmail"></div>
        </div>
      </div>
      <button type="button" class="btn btn--icon btn--sm" id="closeDetailBtn">✕</button>
    </div>
    <div class="card" style="background:var(--surface-2);">
      <div class="text-xs muted">Total Logged (30d)</div>
      <div class="text-xl font-bold tabular-nums">${formatDuration(totalMin)} (${entries.length} entries)</div>
    </div>
    <h4 class="text-sm">Recent Entries</h4>
    <div class="flex-col gap-2" id="dUserEntries"></div>
  `;
  wrap.querySelector('#dUserName').textContent = user.name;
  wrap.querySelector('#dUserEmail').textContent = `${user.email} · ${user.role}`;

  const listEl = wrap.querySelector('#dUserEntries');
  if (!entries.length) {
    listEl.innerHTML = '<p class="text-xs muted">No entries logged.</p>';
  } else {
    entries.slice(0, 6).forEach((e) => {
      const row = document.createElement('div');
      row.className = 'flex justify-between text-xs';
      row.style.padding = '8px 0';
      row.style.borderBottom = '1px solid var(--border)';
      const left = document.createElement('span');
      left.textContent = `${e.date} · ${e.task}`;
      const right = document.createElement('strong');
      right.textContent = formatDuration(e.durationMinutes);
      row.append(left, right);
      listEl.appendChild(row);
    });
  }

  openDrawer(wrap);
  wrap.querySelector('#closeDetailBtn').addEventListener('click', closeDrawer);
}

async function handleDeleteUser(u) {
  const ok = await confirmDialog({
    title: 'Delete user?',
    message: `Permanently delete ${u.name} and their entries?`,
    confirmText: 'Delete User',
  });
  if (!ok) return;
  await deleteUser(u.id, adminUser.name);
  showToast('User deleted', { type: 'success' });
  await refreshUsers();
}

function bindControls() {
  document.getElementById('addUserBtn').addEventListener('click', () => openUserFormDrawer(null));
  document.getElementById('userDrawerOverlay').addEventListener('click', (e) => {
    if (e.target.id === 'userDrawerOverlay') closeDrawer();
  });
  ['userSearch', 'userRoleFilter', 'userStatusFilter'].forEach((id) => {
    document.getElementById(id).addEventListener('input', () => { page = 1; applyFilters(); });
  });
  document.getElementById('bulkDeactivateBtn').addEventListener('click', async () => {
    for (const id of Array.from(selectedIds)) {
      if (id !== adminUser.id) await updateUser(id, { status: 'Inactive' }, adminUser.name);
    }
    selectedIds.clear();
    showToast('Selected users deactivated', { type: 'success' });
    await refreshUsers();
  });
}
