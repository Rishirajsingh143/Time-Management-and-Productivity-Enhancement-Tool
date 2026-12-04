import { bootDashboard } from '../components/shell.js';
import { getActivityLog } from '../core/api.js';
import { renderDataTable } from '../components/table.js';
import { formatRelativeTime } from '../core/utils.js';

let logs = [];
let filtered = [];
let page = 1;

(async function init() {
  const admin = await bootDashboard({ role: 'ADMIN', activePage: 'activity-log', pageTitle: 'Activity Log' });
  if (!admin) return;

  logs = await getActivityLog();
  applyFilters();

  document.getElementById('logSearch').addEventListener('input', () => { page = 1; applyFilters(); });
  document.getElementById('logActionFilter').addEventListener('change', () => { page = 1; applyFilters(); });
})();

function applyFilters() {
  const q = document.getElementById('logSearch').value.trim().toLowerCase();
  const action = document.getElementById('logActionFilter').value;

  filtered = logs.filter((l) => {
    if (action !== 'All' && l.action !== action) return false;
    if (q && !l.actor.toLowerCase().includes(q) && !l.target.toLowerCase().includes(q)) return false;
    return true;
  });

  renderDataTable(document.getElementById('activityLogTable'), {
    columns: [
      { key: 'actor', label: 'Who' },
      {
        key: 'action',
        label: 'Action',
        render: (r) => {
          const b = document.createElement('span');
          b.className = 'badge badge--neutral';
          b.textContent = r.action;
          return b;
        },
      },
      { key: 'target', label: 'Details' },
      { key: 'timestamp', label: 'When', render: (r) => formatRelativeTime(r.timestamp) },
    ],
    rows: filtered,
    page,
    pageSize: 10,
    onPageChange: (p) => { page = p; applyFilters(); },
    emptyMessage: 'No audit log entries match your filter.',
  });
}
