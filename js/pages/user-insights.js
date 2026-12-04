import { bootDashboard } from '../components/shell.js';
import { getTimeEntries, getSettings } from '../core/api.js';
import { renderCategoryDonut, renderLineChart, renderBarChart, renderStackedBarChart } from '../components/charts.js';
import {
  toISODate,
  computeProductivityScore,
  evaluateProductivityRules,
  CATEGORY_COLORS,
} from '../core/utils.js';

let activeUser = null;

(async function init() {
  activeUser = await bootDashboard({ role: 'USER', activePage: 'insights', pageTitle: 'Insights' });
  if (!activeUser) return;

  await renderInsights(7);
  document.querySelectorAll('[data-range]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-range]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      renderInsights(Number(btn.dataset.range));
    });
  });
})();

async function renderInsights(days) {
  const today = toISODate();
  const fromD = new Date(); fromD.setDate(fromD.getDate() - (days - 1));
  const prevFromD = new Date(); prevFromD.setDate(prevFromD.getDate() - (days * 2 - 1));
  const prevToD = new Date(); prevToD.setDate(prevToD.getDate() - days);

  const [entries, prevEntries, settings] = await Promise.all([
    getTimeEntries({ userId: activeUser.id, from: toISODate(fromD), to: today }),
    getTimeEntries({ userId: activeUser.id, from: toISODate(prevFromD), to: toISODate(prevToD) }),
    getSettings(),
  ]);

  const currentScore = computeProductivityScore(entries, settings, days);
  const prevScore = computeProductivityScore(prevEntries, settings, days);
  const delta = currentScore.score - prevScore.score;
  const deltaStr = `${delta >= 0 ? '+' : ''}${delta} vs prev ${days}d`;

  document.getElementById('insightsScoreBadge').textContent = `${currentScore.score} / 100 (${deltaStr})`;

  // Score formula breakdown panel
  const breakdownEl = document.getElementById('scoreBreakdownBody');
  const hw = settings.scoreWeights?.hours ?? 60;
  const cw = settings.scoreWeights?.category ?? 40;
  breakdownEl.innerHTML = `
    <div class="flex justify-between text-sm">
      <span>Hours vs Daily Target (${hw}% weight)</span>
      <strong class="tabular-nums">${currentScore.hoursScore}%</strong>
    </div>
    <div class="progress"><div class="progress__bar" style="width:${currentScore.hoursScore}%;"></div></div>
    <div class="flex justify-between text-sm mt-2">
      <span>Productive Category Share (${cw}% weight)</span>
      <strong class="tabular-nums">${currentScore.categoryScore}%</strong>
    </div>
    <div class="progress"><div class="progress__bar" style="width:${currentScore.categoryScore}%;background:var(--success);"></div></div>
    <p class="text-xs muted mt-2">Productive categories: ${(settings.productiveCategories || []).join(', ')}</p>
  `;

  // Automated rule insights
  const { insights } = evaluateProductivityRules(entries, settings);
  const insightsList = document.getElementById('ruleInsightsList');
  insightsList.innerHTML = '';
  insights.forEach((ins) => {
    const box = document.createElement('div');
    box.style.padding = '10px 12px';
    box.style.borderRadius = 'var(--radius-sm)';
    box.style.background = 'var(--surface-2)';
    const t = document.createElement('div');
    t.className = 'font-semibold text-sm';
    t.textContent = ins.title;
    const d = document.createElement('div');
    d.className = 'text-xs muted mt-1';
    d.textContent = ins.detail;
    box.append(t, d);
    insightsList.appendChild(box);
  });

  // 1. Category Donut
  const catMins = {};
  entries.forEach((e) => { catMins[e.category] = (catMins[e.category] || 0) + e.durationMinutes; });
  renderCategoryDonut(document.getElementById('insightsDonut'), catMins);

  // 2. Score Trend Line
  const trendLabels = [];
  const trendVals = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const iso = toISODate(d);
    trendLabels.push(iso.slice(5));
    const dayEntries = entries.filter((e) => e.date === iso);
    trendVals.push(computeProductivityScore(dayEntries, settings, 1).score);
  }
  renderLineChart(document.getElementById('insightsTrend'), trendLabels, trendVals, { label: 'Daily Score', max: 100 });

  // 3. Best Hours of Day
  const hrTotals = new Array(24).fill(0);
  entries.forEach((e) => {
    const h = Number((e.startTime || '09:00').split(':')[0]);
    if (!Number.isNaN(h)) hrTotals[h] += e.durationMinutes / 60;
  });
  const hrLabels = Array.from({ length: 16 }, (_, idx) => `${idx + 6}:00`);
  const hrVals = Array.from({ length: 16 }, (_, idx) => Number(hrTotals[idx + 6].toFixed(1)));
  renderBarChart(document.getElementById('insightsBestHours'), hrLabels, hrVals, { label: 'Hours', color: '#2E90FA' });

  // 4. Stacked Bar: Weekday vs Category
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const cats = ['Study', 'Work', 'Exercise', 'Personal', 'Other'];
  const datasets = cats.map((cat) => {
    const data = weekdays.map((_, wIdx) => {
      const mins = entries
        .filter((e) => new Date(`${e.date}T00:00:00`).getDay() === wIdx && e.category === cat)
        .reduce((s, e) => s + e.durationMinutes, 0);
      return Number((mins / 60).toFixed(1));
    });
    return { label: cat, data, backgroundColor: CATEGORY_COLORS[cat] };
  });
  renderStackedBarChart(document.getElementById('insightsStacked'), weekdays, datasets);
}
