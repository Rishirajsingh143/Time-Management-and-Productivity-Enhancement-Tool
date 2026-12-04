import { bootDashboard } from '../components/shell.js';
import { getUsers, getTimeEntries, getSettings, getActivityLog, getIntegrations } from '../core/api.js';
import { renderLineChart, renderBarChart } from '../components/charts.js';
import { toISODate, computeProductivityScore, formatRelativeTime, getInitials } from '../core/utils.js';

(async function init() {
  const admin = await bootDashboard({ role: 'ADMIN', activePage: 'overview', pageTitle: 'Admin Overview' });
  if (!admin) return;

  const today = toISODate();
  const d14 = new Date(); d14.setDate(d14.getDate() - 13);

  const [users, entries, settings, logs, integrations] = await Promise.all([
    getUsers(),
    getTimeEntries({ from: toISODate(d14), to: today }),
    getSettings(),
    getActivityLog(),
    getIntegrations(),
  ]);

  const activeTodayIds = new Set(entries.filter((e) => e.date === today).map((e) => e.userId));
  const totalHours = entries.reduce((s, e) => s + e.durationMinutes / 60, 0);

  const memberUsers = users.filter((u) => u.role === 'USER');
  const memberScores = memberUsers.map((u) => {
    const uEntries = entries.filter((e) => e.userId === u.id);
    const calc = computeProductivityScore(uEntries, settings, 7);
    return { ...u, score: calc.score, hours: calc.totalHours };
  });

  const avgScore = memberScores.length
    ? Math.round(memberScores.reduce((s, u) => s + u.score, 0) / memberScores.length)
    : 0;

  document.getElementById('adminKpiGrid').innerHTML = `
    <article class="card stat-card">
      <div class="stat-card__top"><span>Total Users</span><span class="badge badge--primary">Org</span></div>
      <div class="stat-card__value tabular-nums">${users.length}</div>
      <div class="text-xs muted">${users.filter((u) => u.status === 'Active').length} active accounts</div>
    </article>
    <article class="card stat-card">
      <div class="stat-card__top"><span>Active Today</span><span class="badge badge--success">Live</span></div>
      <div class="stat-card__value tabular-nums">${activeTodayIds.size}</div>
      <div class="text-xs muted">Members logged today</div>
    </article>
    <article class="card stat-card">
      <div class="stat-card__top"><span>Hours Logged (14d)</span><span class="badge badge--info">Volume</span></div>
      <div class="stat-card__value tabular-nums">${totalHours.toFixed(1)}h</div>
      <div class="text-xs muted">${entries.length} total sessions</div>
    </article>
    <article class="card stat-card">
      <div class="stat-card__top"><span>Avg Productivity Score</span><span class="badge badge--warning">0–100</span></div>
      <div class="stat-card__value tabular-nums">${avgScore}</div>
      <div class="text-xs muted">Target: ${settings.dailyTargetHours}h/day</div>
    </article>
  `;

  // Hours over time (14d)
  const dayLabels = [];
  const dayValues = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const iso = toISODate(d);
    dayLabels.push(iso.slice(5));
    const hrs = entries.filter((e) => e.date === iso).reduce((s, e) => s + e.durationMinutes / 60, 0);
    dayValues.push(Number(hrs.toFixed(1)));
  }
  renderLineChart(document.getElementById('adminHoursChart'), dayLabels, dayValues, { label: 'Org Hours' });

  // Top Categories
  const catMap = {};
  entries.forEach((e) => { catMap[e.category] = (catMap[e.category] || 0) + e.durationMinutes / 60; });
  renderBarChart(
    document.getElementById('adminCatChart'),
    Object.keys(catMap),
    Object.values(catMap).map((v) => Number(v.toFixed(1))),
    { label: 'Hours', color: '#2E90FA' }
  );

  // Top 5 Leaderboard
  const top5 = [...memberScores].sort((a, b) => b.score - a.score).slice(0, 5);
  const lbEl = document.getElementById('leaderboardList');
  lbEl.innerHTML = '';
  top5.forEach((u) => {
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between';
    const left = document.createElement('div');
    left.className = 'flex items-center gap-2';
    const av = document.createElement('span');
    av.className = 'avatar avatar--sm';
    av.textContent = getInitials(u.name);
    const nm = document.createElement('span');
    nm.className = 'text-sm font-semibold';
    nm.textContent = u.name;
    left.append(av, nm);
    const sc = document.createElement('span');
    sc.className = 'badge badge--primary tabular-nums';
    sc.textContent = `${u.score} pts`;
    row.append(left, sc);
    lbEl.appendChild(row);
  });

  // Recent Activity
  const actEl = document.getElementById('recentActivityList');
  actEl.innerHTML = '';
  logs.slice(0, 5).forEach((l) => {
    const div = document.createElement('div');
    div.className = 'text-xs';
    const strong = document.createElement('strong');
    strong.textContent = l.actor;
    div.append(strong, document.createTextNode(` · ${l.target} (${formatRelativeTime(l.timestamp)})`));
    actEl.appendChild(div);
  });

  const connCount = integrations.filter((i) => i.connected).length;
  document.getElementById('activeIntCount').textContent = `${connCount} connected`;
})();
