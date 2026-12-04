import { bootDashboard } from '../components/shell.js';
import { getTimeEntries, createTimeEntry, updateTimeEntry, deleteTimeEntry } from '../core/api.js';
import { getStore, setStore, removeStore } from '../core/storage.js';
import { validateTimeEntry } from '../core/validators.js';
import { showToast } from '../core/toast.js';
import { openModal, confirmDialog } from '../core/modal.js';
import { toISODate, formatClock, formatDuration, diffMinutes, getCategoryColor } from '../core/utils.js';

const TIMER_KEY = 'active_timer';
let entriesCache = [];
let activeUser = null;

(async function init() {
  activeUser = await bootDashboard({ role: 'USER', activePage: 'track', pageTitle: 'Track Time' });
  if (!activeUser) return;

  document.getElementById('manualDate').value = toISODate();
  initTabs();
  initLiveTimer();
  initManualForm();
  initPomodoro();
  await loadRecentEntries();
})();

function initTabs() {
  const panels = {
    timer: document.getElementById('tabPanelTimer'),
    manual: document.getElementById('manualEntryForm'),
    pomodoro: document.getElementById('tabPanelPomodoro'),
  };

  document.querySelectorAll('[data-track-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-track-tab]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      Object.entries(panels).forEach(([k, el]) => {
        el.classList.toggle('hidden', k !== btn.dataset.trackTab);
      });
    });
  });
}

async function loadRecentEntries() {
  entriesCache = await getTimeEntries({ userId: activeUser.id });
  renderQuickAddChips();
  renderRecentList();
}

function renderQuickAddChips() {
  const wrap = document.getElementById('quickAddChips');
  wrap.innerHTML = '';
  const seen = new Set();
  const recent = [];
  for (const e of entriesCache) {
    if (!seen.has(e.task)) {
      seen.add(e.task);
      recent.push(e);
    }
    if (recent.length >= 5) break;
  }

  recent.forEach((e) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--secondary btn--sm';
    btn.textContent = `+ ${e.task} (${e.category})`;
    btn.addEventListener('click', () => {
      document.getElementById('timerTask').value = e.task;
      document.getElementById('timerCategory').value = e.category;
      document.getElementById('manualTask').value = e.task;
      document.getElementById('manualCategory').value = e.category;
      showToast(`Filled "${e.task}"`, { type: 'info', duration: 1800 });
    });
    wrap.appendChild(btn);
  });
}

function renderRecentList() {
  const container = document.getElementById('recentEntriesContainer');
  container.innerHTML = '';
  const list = entriesCache.slice(0, 8);

  if (!list.length) {
    container.innerHTML = '<div class="empty-state"><p>No time entries yet. Start a timer or log one above.</p></div>';
    return;
  }

  const stack = document.createElement('div');
  stack.className = 'flex-col gap-3';

  list.forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between gap-3';
    row.style.padding = '12px';
    row.style.border = '1px solid var(--border)';
    row.style.borderRadius = 'var(--radius-sm)';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-3';
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = getCategoryColor(entry.category);

    const info = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'font-semibold text-sm';
    title.textContent = entry.task;
    const meta = document.createElement('div');
    meta.className = 'text-xs muted';
    meta.textContent = `${entry.date} · ${entry.startTime}–${entry.endTime} · ${entry.category}`;
    info.append(title, meta);
    left.append(dot, info);

    const right = document.createElement('div');
    right.className = 'flex items-center gap-2';
    const dur = document.createElement('span');
    dur.className = 'badge badge--neutral tabular-nums';
    dur.textContent = formatDuration(entry.durationMinutes);

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn--ghost btn--sm';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => openEditModal(entry));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn--ghost btn--sm';
    delBtn.style.color = 'var(--danger)';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => handleDeleteEntry(entry));

    right.append(dur, editBtn, delBtn);
    row.append(left, right);
    stack.appendChild(row);
  });

  container.appendChild(stack);
}

function openEditModal(entry) {
  const form = document.createElement('form');
  form.className = 'flex-col gap-3';
  form.innerHTML = `
    <div class="field"><label class="field__label">Task</label><input class="field__input" id="editTask" required></div>
    <div class="field"><label class="field__label">Category</label>
      <select class="field__select" id="editCat">
        <option value="Study">Study</option><option value="Work">Work</option><option value="Exercise">Exercise</option><option value="Personal">Personal</option><option value="Other">Other</option>
      </select>
    </div>
    <div class="flex gap-3">
      <div class="field w-full"><label class="field__label">Start</label><input class="field__input" type="time" id="editStart" required></div>
      <div class="field w-full"><label class="field__label">End</label><input class="field__input" type="time" id="editEnd" required></div>
    </div>
    <div class="field__error" id="editErr"></div>
  `;
  form.querySelector('#editTask').value = entry.task;
  form.querySelector('#editCat').value = entry.category;
  form.querySelector('#editStart').value = entry.startTime;
  form.querySelector('#editEnd').value = entry.endTime;

  const footer = document.createElement('div');
  footer.className = 'flex gap-2';
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'btn btn--primary';
  saveBtn.textContent = 'Save';
  footer.appendChild(saveBtn);

  const { close } = openModal({ title: 'Edit Time Entry', body: form, footer });

  saveBtn.addEventListener('click', async () => {
    const startTime = form.querySelector('#editStart').value;
    const endTime = form.querySelector('#editEnd').value;
    const check = validateTimeEntry({ id: entry.id, date: entry.date, startTime, endTime }, entriesCache);
    if (!check.valid) {
      form.querySelector('#editErr').textContent = check.error;
      return;
    }
    await updateTimeEntry(entry.id, {
      task: form.querySelector('#editTask').value.trim(),
      category: form.querySelector('#editCat').value,
      startTime,
      endTime,
      durationMinutes: diffMinutes(startTime, endTime),
    });
    close();
    showToast('Entry updated', { type: 'success' });
    await loadRecentEntries();
  });
}

async function handleDeleteEntry(entry) {
  const ok = await confirmDialog({
    title: 'Delete time entry?',
    message: `Remove "${entry.task}" (${formatDuration(entry.durationMinutes)})?`,
    confirmText: 'Delete',
  });
  if (!ok) return;
  await deleteTimeEntry(entry.id);
  await loadRecentEntries();
  showToast('Entry deleted', {
    type: 'warning',
    duration: 5000,
    actionLabel: 'Undo',
    onAction: async () => {
      await createTimeEntry(entry);
      await loadRecentEntries();
      showToast('Entry restored', { type: 'success' });
    },
  });
}

function initLiveTimer() {
  const clockEl = document.getElementById('liveTimerClock');
  const taskEl = document.getElementById('timerTask');
  const catEl = document.getElementById('timerCategory');
  const startBtn = document.getElementById('timerStartBtn');
  const pauseBtn = document.getElementById('timerPauseBtn');
  const stopBtn = document.getElementById('timerStopBtn');

  let state = getStore(TIMER_KEY, null);
  let intervalId = null;

  const elapsed = () => (!state ? 0 : (state.accumulated || 0) + (state.running ? Math.floor((Date.now() - state.startedAt) / 1000) : 0));

  function sync() {
    if (!state) {
      clockEl.textContent = '00:00:00';
      startBtn.classList.remove('hidden');
      startBtn.textContent = 'Start Timer';
      pauseBtn.classList.add('hidden');
      stopBtn.classList.add('hidden');
      return;
    }
    taskEl.value = state.task || '';
    catEl.value = state.category || 'Study';
    clockEl.textContent = formatClock(elapsed());
    startBtn.classList.toggle('hidden', state.running);
    startBtn.textContent = 'Resume';
    pauseBtn.classList.toggle('hidden', !state.running);
    stopBtn.classList.remove('hidden');
  }

  function tick() {
    clearInterval(intervalId);
    intervalId = setInterval(() => { clockEl.textContent = formatClock(elapsed()); }, 1000);
  }

  function toggleStartPause() {
    if (!state || !state.running) {
      const task = taskEl.value.trim() || 'Focused Session';
      state = state
        ? { ...state, task, category: catEl.value, running: true, startedAt: Date.now() }
        : { task, category: catEl.value, running: true, startedAt: Date.now(), accumulated: 0 };
      setStore(TIMER_KEY, state);
      sync();
      tick();
    } else {
      state.accumulated = elapsed();
      state.running = false;
      setStore(TIMER_KEY, state);
      clearInterval(intervalId);
      sync();
    }
  }

  startBtn.addEventListener('click', toggleStartPause);
  pauseBtn.addEventListener('click', toggleStartPause);
  stopBtn.addEventListener('click', async () => {
    if (!state) return;
    const mins = Math.max(1, Math.round(elapsed() / 60));
    const end = new Date();
    const start = new Date(end.getTime() - mins * 60000);
    const fmt = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    await createTimeEntry({
      userId: activeUser.id,
      task: taskEl.value.trim() || state.task,
      category: catEl.value,
      date: toISODate(end),
      startTime: fmt(start),
      endTime: fmt(end),
      durationMinutes: mins,
      notes: 'Logged via live timer',
    });
    removeStore(TIMER_KEY);
    state = null;
    clearInterval(intervalId);
    sync();
    showToast('Time entry logged successfully', { type: 'success' });
    await loadRecentEntries();
  });

  // Spacebar shortcut to start/pause timer when not typing
  document.addEventListener('keydown', (e) => {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.code === 'Space' && !document.getElementById('tabPanelTimer').classList.contains('hidden')) {
      e.preventDefault();
      toggleStartPause();
    }
  });

  sync();
  if (state && state.running) tick();
}

function initManualForm() {
  const form = document.getElementById('manualEntryForm');
  const errEl = document.getElementById('manualFormError');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.textContent = '';

    const task = document.getElementById('manualTask').value.trim();
    const category = document.getElementById('manualCategory').value;
    const date = document.getElementById('manualDate').value;
    const startTime = document.getElementById('manualStart').value;
    const endTime = document.getElementById('manualEnd').value;
    const notes = document.getElementById('manualNotes').value.trim();

    if (!task) {
      errEl.textContent = 'Task name is required.';
      return;
    }

    const check = validateTimeEntry({ date, startTime, endTime }, entriesCache);
    if (!check.valid) {
      errEl.textContent = check.error;
      return;
    }

    await createTimeEntry({
      userId: activeUser.id,
      task,
      category,
      date,
      startTime,
      endTime,
      durationMinutes: diffMinutes(startTime, endTime),
      notes,
    });

    form.reset();
    document.getElementById('manualDate').value = toISODate();
    showToast('Time entry logged successfully', { type: 'success' });
    await loadRecentEntries();
  });
}

function initPomodoro() {
  const clockEl = document.getElementById('pomoClock');
  const ringEl = document.getElementById('pomoRingFill');
  const modeBadge = document.getElementById('pomoModeBadge');
  const countBadge = document.getElementById('pomoSessionCount');
  const startBtn = document.getElementById('pomoStartBtn');
  const resetBtn = document.getElementById('pomoResetBtn');
  const switchBtn = document.getElementById('pomoSwitchBtn');

  const CIRC = 464.96;
  let isFocus = true;
  let totalSec = 25 * 60;
  let remaining = totalSec;
  let running = false;
  let sessions = 0;
  let timer = null;

  function renderPomo() {
    const m = String(Math.floor(remaining / 60)).padStart(2, '0');
    const s = String(remaining % 60).padStart(2, '0');
    clockEl.textContent = `${m}:${s}`;
    const frac = 1 - remaining / totalSec;
    ringEl.style.strokeDashoffset = (CIRC * frac).toFixed(2);
    modeBadge.textContent = isFocus ? 'Focus Session · 25m' : 'Short Break · 5m';
    switchBtn.textContent = isFocus ? 'Switch to Break (5m)' : 'Switch to Focus (25m)';
    countBadge.textContent = `Sessions completed: ${sessions}`;
    startBtn.textContent = running ? 'Pause' : 'Start';
  }

  startBtn.addEventListener('click', () => {
    if (running) {
      clearInterval(timer);
      running = false;
      renderPomo();
      return;
    }
    running = true;
    renderPomo();
    timer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(timer);
        running = false;
        if (isFocus) sessions += 1;
        showToast(isFocus ? 'Pomodoro complete! Take a 5m break.' : 'Break finished! Ready to focus.', { type: 'success' });
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('Cadence Pomodoro', { body: isFocus ? 'Focus session complete!' : 'Break over!' });
        }
        remaining = 0;
      }
      renderPomo();
    }, 1000);
  });

  resetBtn.addEventListener('click', () => {
    clearInterval(timer);
    running = false;
    remaining = totalSec;
    renderPomo();
  });

  switchBtn.addEventListener('click', () => {
    clearInterval(timer);
    running = false;
    isFocus = !isFocus;
    totalSec = isFocus ? 25 * 60 : 5 * 60;
    remaining = totalSec;
    renderPomo();
  });

  renderPomo();
}
