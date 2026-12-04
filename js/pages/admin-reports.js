import { bootDashboard } from '../components/shell.js';
import { getReportsSummary, getUsers } from '../core/api.js';
import { renderCategoryDonut, renderBarChart } from '../components/charts.js';
import { renderDataTable } from '../components/table.js';
import { toISODate, downloadCSV } from '../core/utils.js';
import { showToast } from '../core/toast.js';

let currentSummaries = [];

(async function init() {
  const admin = await bootDashboard({ role: 'ADMIN', activePage: 'reports', pageTitle: 'Reports' });
  if (!admin) return;

  const today = toISODate();
  const d30 = new Date(); d30.setDate(d30.getDate() - 29);
  document.getElementById('repFrom').value = toISODate(d30);
  document.getElementById('repTo').value = today;

  const users = await getUsers();
  const userSelect = document.getElementById('repUser');
  users.filter((u) => u.role === 'USER').forEach((u) => {
    const opt = document.createElement('option');
    opt.value = u.id;
    opt.textContent = u.name;
    userSelect.appendChild(opt);
  });

  await loadReport();

  ['repFrom', 'repTo', 'repUser', 'repCat'].forEach((id) => {
    document.getElementById(id).addEventListener('change', loadReport);
  });

  document.getElementById('printReportBtn').addEventListener('click', () => window.print());
  document.getElementById('exportReportCsvBtn').addEventListener('click', () => {
    downloadCSV(
      `cadence-org-report-${toISODate()}.csv`,
      ['Member', 'Email', 'Hours Logged', 'Productive %', 'Score', 'Status'],
      currentSummaries.map((u) => [u.name, u.email, u.totalHours, `${u.productiveShare}%`, u.score, u.status])
    );
    showToast('Organization report CSV exported', { type: 'success' });
  });
})();

async function loadReport() {
  const filters = {
    from: document.getElementById('repFrom').value,
    to: document.getElementById('repTo').value,
    userId: document.getElementById('repUser').value,
    category: document.getElementById('repCat').value,
  };

  const { entries, userSummaries } = await getReportsSummary(filters);
  currentSummaries = filters.userId === 'All'
    ? userSummaries
    : userSummaries.filter((u) => u.id === filters.userId);

  const catMins = {};
  entries.forEach((e) => { catMins[e.category] = (catMins[e.category] || 0) + e.durationMinutes; });
  renderCategoryDonut(document.getElementById('repCatChart'), catMins);

  const buckets = { '0-40': 0, '41-60': 0, '61-80': 0, '81-100': 0 };
  currentSummaries.forEach((u) => {
    if (u.score <= 40) buckets['0-40'] += 1;
    else if (u.score <= 60) buckets['41-60'] += 1;
    else if (u.score <= 80) buckets['61-80'] += 1;
    else buckets['81-100'] += 1;
  });
  renderBarChart(document.getElementById('repScoreChart'), Object.keys(buckets), Object.values(buckets), {
    label: 'Members',
    color: '#12B76A',
  });

  renderDataTable(document.getElementById('repTableContainer'), {
    columns: [
      { key: 'name', label: 'Member' },
      { key: 'totalHours', label: 'Hours', render: (r) => `${r.totalHours}h` },
      { key: 'productiveShare', label: 'Productive Share', render: (r) => `${r.productiveShare}%` },
      {
        key: 'score',
        label: 'Score',
        render: (r) => {
          const b = document.createElement('span');
          b.className = `badge ${r.score >= 75 ? 'badge--success' : r.score >= 50 ? 'badge--warning' : 'badge--danger'}`;
          b.textContent = `${r.score} / 100`;
          return b;
        },
      },
      {
        key: 'rec',
        label: 'Recommendation',
        render: (r) => (r.score >= 75 ? 'Top performer — keep cadence' : r.score >= 50 ? 'Protect morning focus blocks' : 'Review daily target & breaks'),
      },
    ],
    rows: [...currentSummaries].sort((a, b) => b.score - a.score),
    pageSize: 12,
  });
}
