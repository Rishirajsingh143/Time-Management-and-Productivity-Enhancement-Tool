import { bootDashboard } from '../components/shell.js';
import { getTimeEntries, getSettings, getSuggestions, updateSuggestionStatus, createTimeEntry } from '../core/api.js';
import { getStore, setStore, removeStore } from '../core/storage.js';
import { showToast } from '../core/toast.js';
import { renderBarChart } from '../components/charts.js';
import {
  toISODate,
  formatDuration,
  formatClock,
  computeProductivityScore,
  computeStreakDays,
  getCategoryColor,
} from '../core/utils.js';

const TIMER_KEY = 'active_timer';

(async function init() {
  const user = await bootDashboard({ role: 'USER', activePage: 'overview', pageTitle: 'Overview' });
  if (!user) return;

  // Greeting
  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('greetingHeading').textContent = `${greet}, ${user.name.split(' ')[0]}`;
  document.getElementById('greetingSub').textContent = new Date().toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric',
  }) + ' · Stay calm, protect your focus blocks.';

  await loadOverviewData(user);
  initQuickTimer(user);
})();

async function loadOverviewData(user) {
  const today = toISODate();
  const d7 = new Date(); d7.setDate(d7.getDate() - 6);
  const weekFrom = toISODate(d7);
  const d30 = new Date(); d30.setDate(d30.getDate() - 29);
  const monthFrom = toISODate(d30);

  try {
    const [entries30, settings, suggestions] = await Promise.all([
      getTimeEntries({ userId: user.id, from: monthFrom, to: today }),
      getSettings(),
      getSuggestions(user.id),
    ]);

    const todayEntries = entries30.filter((e) => e.date === today);
    const weekEntries = entries30.filter((e) => e.date >= weekFrom);

    const todayMin = todayEntries.reduce((s, e) => s + e.durationMinutes, 0);
    const weekMin = weekEntries.reduce((s, e) => s + e.durationMinutes, 0);
    const scoreData = computeProductivityScore(weekEntries, settings, 7);
    const streak = computeStreakDays(entries30);

    document.getElementById('streakBadge').textContent = `${streak}-day streak`;
    document.getElementById('weeklyTargetLabel').textContent = `Target: ${settings.dailyTargetHours}h/day`;

    // 4 Stat Cards
    const kpiGrid = document.getElementById('kpiGrid');
    const circ = 2 * Math.PI * 22;
    const offset = circ - (scoreData.score / 100) * circ;

    kpiGrid.innerHTML = `
      <article class="card stat-card">
        <div class="stat-card__top"><span>Tracked Today</span><span class="badge badge--primary">Today</span></div>
        <div class="stat-card__value tabular-nums">${formatDuration(todayMin)}</div>
        <div class="stat-card__bottom">
          <span class="text-xs muted">Target: ${settings.dailyTargetHours}h</span>
          <svg class="sparkline" viewBox="0 0 72 26"><polyline fill="none" stroke="#5B5BF0" stroke-width="2" points="2,22 18,16 34,18 50,8 70,6"/></svg>
        </div>
      </article>
      <article class="card stat-card">
        <div class="stat-card__top"><span>This Week</span><span class="badge badge--info">7 days</span></div>
        <div class="stat-card__value tabular-nums">${formatDuration(weekMin)}</div>
        <div class="stat-card__bottom">
          <span class="text-xs muted">Goal: ${settings.weeklyTargetHours}h</span>
          <svg class="sparkline" viewBox="0 0 72 26"><polyline fill="none" stroke="#2E90FA" stroke-width="2" points="2,20 18,18 34,12 50,14 70,5"/></svg>
        </div>
      </article>
      <article class="card stat-card">
        <div class="stat-card__top"><span>Productivity Score</span><span class="badge badge--success">0–100</span></div>
        <div class="flex items-center gap-3">
          <div class="ring" style="width:54px;height:54px;">
            <svg width="54" height="54" viewBox="0 0 54 54">
              <circle class="ring__track" cx="27" cy="27" r="22" stroke-width="5"/>
              <circle class="ring__fill" cx="27" cy="27" r="22" stroke-width="5" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"/>
            </svg>
            <span class="ring__label tabular-nums text-sm">${scoreData.score}</span>
          </div>
          <div class="text-xs muted">${scoreData.productiveShare}% productive share</div>
        </div>
      </article>
      <article class="card stat-card">
        <div class="stat-card__top"><span>Tasks Done</span><span class="badge badge--neutral">7 days</span></div>
        <div class="stat-card__value tabular-nums">${weekEntries.length}</div>
        <div class="stat-card__bottom">
          <span class="text-xs muted">${todayEntries.length} logged today</span>
          <svg class="sparkline" viewBox="0 0 72 26"><polyline fill="none" stroke="#12B76A" stroke-width="2" points="2,18 18,14 34,16 50,10 70,8"/></svg>
        </div>
      </article>
    `;

    // Weekly Bar Chart
    const labels = [];
    const values = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = toISODate(d);
      labels.push(d.toLocaleDateString(undefined, { weekday: 'short' }));
      const hrs = entries30.filter((e) => e.date === iso).reduce((s, e) => s + e.durationMinutes / 60, 0);
      values.push(Number(hrs.toFixed(1)));
    }
    renderBarChart(document.getElementById('overviewWeeklyChart'), labels, values, {
      label: 'Hours',
      targetValue: settings.dailyTargetHours,
    });

    // Today's Timeline
    const timelineEl = document.getElementById('todayTimeline');
    timelineEl.innerHTML = '';
    if (!todayEntries.length) {
      timelineEl.innerHTML = '<div class="empty-state" style="padding:24px;"><p>No entries logged today yet.</p></div>';
    } else {
      todayEntries.forEach((e) => {
        const item = document.createElement('div');
        item.className = 'timeline__item';
        item.style.borderLeftColor = getCategoryColor(e.category);

        const main = document.createElement('div');
        main.style.flex = '1';
        const title = document.createElement('div');
        title.className = 'font-semibold text-sm';
        title.textContent = e.task;
        const meta = document.createElement('div');
        meta.className = 'text-xs muted';
        meta.textContent = `${e.startTime} – ${e.endTime} · ${e.category} · ${formatDuration(e.durationMinutes)}`;
        main.append(title, meta);
        item.appendChild(main);
        timelineEl.appendChild(item);
      });
    }

    // Top Suggestion
    const topSug = suggestions.find((s) => s.status === 'Pending') || suggestions[0];
    const sugBody = document.getElementById('topSuggestionBody');
    sugBody.innerHTML = '';
    if (!topSug) {
      sugBody.textContent = 'All suggestions reviewed!';
    } else {
      const p = document.createElement('p');
      p.className = 'font-semibold';
      p.textContent = topSug.title;
      const reason = document.createElement('p');
      reason.className = 'text-xs muted mt-2';
      reason.textContent = topSug.reason;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--primary btn--sm mt-4';
      btn.textContent = topSug.status === 'Followed' ? 'Followed ✓' : 'Follow Tip';
      btn.disabled = topSug.status === 'Followed';
      btn.addEventListener('click', async () => {
        await updateSuggestionStatus(topSug.id, 'Followed');
        btn.textContent = 'Followed ✓';
        btn.disabled = true;
        showToast('Suggestion marked as followed!', { type: 'success' });
      });
      sugBody.append(p, reason, btn);
    }

    // Weekly Goal Progress
    const weekHrs = Number((weekMin / 60).toFixed(1));
    const targetWk = settings.weeklyTargetHours || 36;
    const pct = Math.min(100, Math.round((weekHrs / targetWk) * 100));
    document.getElementById('weeklyGoalBadge').textContent = `${weekHrs} / ${targetWk}h`;
    document.getElementById('weeklyGoalBar').style.width = `${pct}%`;
    document.getElementById('weeklyGoalNote').textContent = `${pct}% of weekly target reached.`;

    // 30-day Heatmap
    const heatmapEl = document.getElementById('activityHeatmap');
    heatmapEl.innerHTML = '';
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = toISODate(d);
      const hrs = entries30.filter((e) => e.date === iso).reduce((s, e) => s + e.durationMinutes / 60, 0);
      const level = hrs === 0 ? 0 : hrs < 2 ? 1 : hrs < 4 ? 2 : hrs < 6 ? 3 : 4;
      const cell = document.createElement('div');
      cell.className = 'heatmap__cell';
      cell.dataset.level = String(level);
      cell.setAttribute('data-tooltip', `${iso}: ${hrs.toFixed(1)}h`);
      heatmapEl.appendChild(cell);
    }
  } catch (err) {
    showToast(err.message || 'Failed loading overview.', { type: 'danger' });
  }
}

function initQuickTimer(user) {
  const clockEl = document.getElementById('overviewTimerClock');
  const taskInput = document.getElementById('overviewTaskInput');
  const catSelect = document.getElementById('overviewCatSelect');
  const startBtn = document.getElementById('overviewStartBtn');
  const pauseBtn = document.getElementById('overviewPauseBtn');
  const stopBtn = document.getElementById('overviewStopBtn');
  const badge = document.getElementById('timerStatusBadge');

  let state = getStore(TIMER_KEY, null);
  let intervalId = null;

  function getElapsedSeconds() {
    if (!state) return 0;
    const extra = state.running ? Math.floor((Date.now() - state.startedAt) / 1000) : 0;
    return (state.accumulated || 0) + extra;
  }

  function syncUI() {
    if (!state) {
      clockEl.textContent = '00:00:00';
      badge.textContent = 'Idle';
      startBtn.classList.remove('hidden');
      startBtn.textContent = 'Start';
      pauseBtn.classList.add('hidden');
      stopBtn.classList.add('hidden');
      return;
    }
    taskInput.value = state.task || '';
    catSelect.value = state.category || 'Study';
    clockEl.textContent = formatClock(getElapsedSeconds());
    badge.textContent = state.running ? 'Running' : 'Paused';
    startBtn.classList.toggle('hidden', state.running);
    startBtn.textContent = 'Resume';
    pauseBtn.classList.toggle('hidden', !state.running);
    stopBtn.classList.remove('hidden');
  }

  function startTick() {
    clearInterval(intervalId);
    intervalId = setInterval(() => {
      clockEl.textContent = formatClock(getElapsedSeconds());
    }, 1000);
  }

  startBtn.addEventListener('click', () => {
    const task = taskInput.value.trim() || 'Focused Session';
    const category = catSelect.value;
    if (!state) {
      state = { task, category, running: true, startedAt: Date.now(), accumulated: 0 };
    } else {
      state.task = task;
      state.category = category;
      state.running = true;
      state.startedAt = Date.now();
    }
    setStore(TIMER_KEY, state);
    syncUI();
    startTick();
  });

  pauseBtn.addEventListener('click', () => {
    if (!state || !state.running) return;
    state.accumulated = getElapsedSeconds();
    state.running = false;
    setStore(TIMER_KEY, state);
    clearInterval(intervalId);
    syncUI();
  });

  stopBtn.addEventListener('click', async () => {
    if (!state) return;
    const secs = Math.max(60, getElapsedSeconds());
    const mins = Math.round(secs / 60);
    const end = new Date();
    const start = new Date(end.getTime() - mins * 60000);
    const fmt = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

    await createTimeEntry({
      userId: user.id,
      task: taskInput.value.trim() || state.task || 'Focused Session',
      category: catSelect.value || state.category || 'Study',
      date: toISODate(end),
      startTime: fmt(start),
      endTime: fmt(end),
      durationMinutes: mins,
      notes: 'Logged via live timer',
    });

    removeStore(TIMER_KEY);
    state = null;
    clearInterval(intervalId);
    syncUI();
    showToast('Time entry logged successfully', { type: 'success' });
    loadOverviewData(user);
  });

  syncUI();
  if (state && state.running) startTick();
}
