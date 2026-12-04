import { bootDashboard } from '../components/shell.js';
import { getTimeEntries, deleteTimeEntry } from '../core/api.js';
import { renderDataTable } from '../components/table.js';
import { confirmDialog } from '../core/modal.js';
import { showToast } from '../core/toast.js';
import { toISODate, formatDuration, downloadCSV, getCategoryColor } from '../core/utils.js';

let allEntries = [];
let filtered = [];
let sortKey = 'date';
let sortDir = 'desc';
let page = 1;
let groupBy = 'list';
const selectedIds = new Set();

(async function init() {
  const user = await bootDashboard({ role: 'USER', activePage: 'timesheet', pageTitle: 'Timesheet' });
  if (!user) return;

  allEntries = await getTimeEntries({ userId: user.id });
  applyPreset('7d');
  bindEvents();
})();

function applyPreset(preset) {
  const today = toISODate();
  const fromEl = document.getElementById('filterFrom');
  const toEl = document.getElementById('filterTo');

  if (preset === 'today') {
    fromEl.value = today;
    toEl.value = today;
  } else if (preset === '7d') {
    const d = new Date(); d.setDate(d.getDate() - 6);
    fromEl.value = toISODate(d);
    toEl.value = today;
  } else if (preset === '30d') {
    const d = new Date(); d.setDate(d.getDate() - 29);
    fromEl.value = toISODate(d);
    toEl.value = today;
  } else {
    fromEl.value = '';
    toEl.value = '';
  }
  applyFilters();
}

function applyFilters() {
  const q = document.getElementById('filterSearch').value.trim().toLowerCase();
  const cat = document.getElementById('filterCategory').value;
  const from = document.getElementById('filterFrom').value;
  const to = document.getElementById('filterTo').value;

  filtered = allEntries.filter((e) => {
    if (cat !== 'All' && e.category !== cat) return false;
    if (from && e.date < from) return false;
    if (to && e.date > to) return false;
    if (q && !e.task.toLowerCase().includes(q) && !(e.notes || '').toLowerCase().includes(q)) return false;
    return true;
  });

  filtered.sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    const cmp = typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv));
    return sortDir === 'asc' ? cmp : -cmp;
  });

  renderView();
}

function renderView() {
  const container = document.getElementById('timesheetContainer');
  const bulkBtn = document.getElementById('bulkDeleteBtn');
  bulkBtn.classList.toggle('hidden', selectedIds.size === 0);
  bulkBtn.textContent = `Delete Selected (${selectedIds.size})`;

  const totalMin = filtered.reduce((s, e) => s + e.durationMinutes, 0);

  if (groupBy !== 'list') {
    container.innerHTML = '';
    const groups = {};
    filtered.forEach((e) => {
      const key = groupBy === 'day' ? e.date : e.category;
      groups[key] = groups[key] || [];
      groups[key].push(e);
    });

    const keys = Object.keys(groups);
    if (!keys.length) {
      container.innerHTML = '<div class="empty-state card"><p>No matching entries.</p></div>';
      return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'flex-col gap-4';
    keys.forEach((k) => {
      const items = groups[k];
      const mins = items.reduce((s, e) => s + e.durationMinutes, 0);
      const card = document.createElement('div');
      card.className = 'card';
      const head = document.createElement('div');
      head.className = 'card__header';
      head.innerHTML = `<h3 class="card__title">${k}</h3><span class="badge badge--primary tabular-nums">${formatDuration(mins)}</span>`;
      const list = document.createElement('div');
      list.className = 'flex-col gap-2';
      items.forEach((e) => {
        const line = document.createElement('div');
        line.className = 'flex justify-between text-sm';
        line.textContent = `${e.task} (${e.startTime}–${e.endTime})`;
        const dur = document.createElement('span');
        dur.className = 'muted tabular-nums';
        dur.textContent = formatDuration(e.durationMinutes);
        line.appendChild(dur);
        list.appendChild(line);
      });
      card.append(head, list);
      wrap.appendChild(card);
    });
    container.appendChild(wrap);
    return;
  }

  renderDataTable(container, {
    columns: [
      { key: 'date', label: 'Date', sortable: true },
      { key: 'task', label: 'Task', sortable: true },
      {
        key: 'category',
        label: 'Category',
        sortable: true,
        render: (r) => {
          const span = document.createElement('span');
          span.className = 'badge badge--neutral';
          const dot = document.createElement('span');
          dot.className = 'dot';
          dot.style.background = getCategoryColor(r.category);
          span.append(dot, document.createTextNode(r.category));
          return span;
        },
      },
      { key: 'startTime', label: 'Window', render: (r) => `${r.startTime} – ${r.endTime}` },
      { key: 'durationMinutes', label: 'Duration', sortable: true, render: (r) => formatDuration(r.durationMinutes) },
    ],
    rows: filtered,
    sortKey,
    sortDir,
    onSort: (key) => {
      if (sortKey === key) sortDir = sortDir === 'asc' ? 'desc' : 'asc';
      else { sortKey = key; sortDir = 'desc'; }
      applyFilters();
    },
    page,
    pageSize: 10,
    onPageChange: (p) => { page = p; renderView(); },
    selectable: true,
    selectedIds,
    onSelectChange: () => renderView(),
    footerText: `Total: ${filtered.length} entries · ${formatDuration(totalMin)}`,
    emptyMessage: 'No time entries match your filters.',
  });
}

function bindEvents() {
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-preset]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      page = 1;
      applyPreset(btn.dataset.preset);
    });
  });

  document.querySelectorAll('[data-groupby]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-groupby]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      groupBy = btn.dataset.groupby;
      renderView();
    });
  });

  ['filterSearch', 'filterCategory', 'filterFrom', 'filterTo'].forEach((id) => {
    document.getElementById(id).addEventListener('input', () => {
      page = 1;
      applyFilters();
    });
  });

  document.getElementById('exportCsvBtn').addEventListener('click', () => {
    downloadCSV(
      `cadence-timesheet-${toISODate()}.csv`,
      ['Date', 'Task', 'Category', 'Start', 'End', 'Duration (min)', 'Notes'],
      filtered.map((e) => [e.date, e.task, e.category, e.startTime, e.endTime, e.durationMinutes, e.notes || ''])
    );
    showToast('Timesheet CSV exported', { type: 'success' });
  });

  document.getElementById('bulkDeleteBtn').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Delete selected entries?',
      message: `This will remove ${selectedIds.size} selected time entry(ies).`,
      confirmText: 'Delete All',
    });
    if (!ok) return;
    for (const id of Array.from(selectedIds)) {
      await deleteTimeEntry(id);
    }
    allEntries = allEntries.filter((e) => !selectedIds.has(e.id));
    selectedIds.clear();
    applyFilters();
    showToast('Selected entries deleted', { type: 'success' });
  });
}
