import { bootDashboard } from '../components/shell.js';
import { getGoals, createGoal, updateGoal, deleteGoal, getTimeEntries } from '../core/api.js';
import { openModal, confirmDialog } from '../core/modal.js';
import { showToast } from '../core/toast.js';
import { toISODate, computeStreakDays, getCategoryColor } from '../core/utils.js';

let activeUser = null;
let goals = [];
let entries = [];

(async function init() {
  activeUser = await bootDashboard({ role: 'USER', activePage: 'goals', pageTitle: 'Goals & Streaks' });
  if (!activeUser) return;

  await refresh();
  document.getElementById('newGoalBtn').addEventListener('click', () => openGoalModal());
})();

async function refresh() {
  const d30 = new Date(); d30.setDate(d30.getDate() - 29);
  [goals, entries] = await Promise.all([
    getGoals(activeUser.id),
    getTimeEntries({ userId: activeUser.id, from: toISODate(d30), to: toISODate() }),
  ]);
  renderGoals();
  renderBadges();
}

function getProgressHours(goal) {
  const today = toISODate();
  const d7 = new Date(); d7.setDate(d7.getDate() - 6);
  const weekFrom = toISODate(d7);

  const relevant = entries.filter((e) => {
    if (e.category !== goal.category) return false;
    return goal.period === 'Daily' ? e.date === today : e.date >= weekFrom;
  });
  return Number((relevant.reduce((s, e) => s + e.durationMinutes, 0) / 60).toFixed(1));
}

function renderGoals() {
  const grid = document.getElementById('goalsGrid');
  grid.innerHTML = '';

  if (!goals.length) {
    grid.innerHTML = '<div class="empty-state card"><p>No goals set yet. Create your first target!</p></div>';
    return;
  }

  const circ = 2 * Math.PI * 30;
  goals.forEach((g) => {
    const hrs = getProgressHours(g);
    const pct = Math.min(100, Math.round((hrs / g.targetHours) * 100));
    const offset = circ - (pct / 100) * circ;

    const card = document.createElement('article');
    card.className = 'card flex-col gap-4';

    const top = document.createElement('div');
    top.className = 'flex items-center justify-between';
    const title = document.createElement('h3');
    title.className = 'text-base';
    title.textContent = g.title;
    const badge = document.createElement('span');
    badge.className = 'badge badge--neutral';
    badge.textContent = `${g.period} · ${g.category}`;
    top.append(title, badge);

    const mid = document.createElement('div');
    mid.className = 'flex items-center gap-4';
    mid.innerHTML = `
      <div class="ring" style="width:72px;height:72px;">
        <svg width="72" height="72" viewBox="0 0 72 72">
          <circle class="ring__track" cx="36" cy="36" r="30" stroke-width="6"/>
          <circle class="ring__fill" cx="36" cy="36" r="30" stroke-width="6"
            style="stroke:${getCategoryColor(g.category)}"
            stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"/>
        </svg>
        <span class="ring__label tabular-nums text-xs">${pct}%</span>
      </div>
      <div>
        <div class="font-semibold tabular-nums">${hrs}h / ${g.targetHours}h</div>
        <div class="text-xs muted">${pct >= 100 ? 'Goal achieved!' : `${Math.max(0, g.targetHours - hrs).toFixed(1)}h remaining`}</div>
      </div>
    `;

    const actions = document.createElement('div');
    actions.className = 'flex gap-2';
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn btn--secondary btn--sm';
    editBtn.textContent = 'Edit';
    editBtn.addEventListener('click', () => openGoalModal(g));

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn btn--ghost btn--sm';
    delBtn.style.color = 'var(--danger)';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', async () => {
      if (await confirmDialog({ title: 'Delete goal?', message: `Remove "${g.title}"?` })) {
        await deleteGoal(g.id);
        showToast('Goal deleted', { type: 'success' });
        await refresh();
      }
    });

    actions.append(editBtn, delBtn);
    card.append(top, mid, actions);
    grid.appendChild(card);
  });
}

function renderBadges() {
  const streak = computeStreakDays(entries);
  document.getElementById('goalsStreakBadge').textContent = `${streak}-day streak`;

  const d7 = new Date(); d7.setDate(d7.getDate() - 6);
  const weekFrom = toISODate(d7);
  const weekHours = entries
    .filter((e) => e.date >= weekFrom)
    .reduce((s, e) => s + e.durationMinutes / 60, 0);

  const badges = [
    { name: 'First Entry', desc: 'Logged your very first focus block.', unlocked: entries.length >= 1 },
    { name: '7-Day Streak', desc: 'Logged time 7 consecutive days.', unlocked: streak >= 7 },
    { name: '20h Week', desc: 'Reached 20+ hours in a single week.', unlocked: weekHours >= 20 },
  ];

  const grid = document.getElementById('badgesGrid');
  grid.innerHTML = '';
  badges.forEach((b) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.style.opacity = b.unlocked ? '1' : '0.55';
    card.innerHTML = `
      <div class="flex items-center justify-between mb-2">
        <strong>${b.name}</strong>
        <span class="badge ${b.unlocked ? 'badge--success' : 'badge--neutral'}">${b.unlocked ? 'Unlocked' : 'Locked'}</span>
      </div>
      <p class="text-xs muted">${b.desc}</p>
    `;
    grid.appendChild(card);
  });
}

function openGoalModal(existing = null) {
  const form = document.createElement('form');
  form.className = 'flex-col gap-3';
  form.innerHTML = `
    <div class="field"><label class="field__label">Goal title</label><input class="field__input" id="gTitle" required placeholder="e.g. Deep Study"></div>
    <div class="flex gap-3">
      <div class="field w-full"><label class="field__label">Category</label>
        <select class="field__select" id="gCat">
          <option value="Study">Study</option><option value="Work">Work</option><option value="Exercise">Exercise</option><option value="Personal">Personal</option><option value="Other">Other</option>
        </select>
      </div>
      <div class="field w-full"><label class="field__label">Period</label>
        <select class="field__select" id="gPeriod"><option value="Daily">Daily</option><option value="Weekly">Weekly</option></select>
      </div>
    </div>
    <div class="field"><label class="field__label">Target hours</label><input class="field__input" type="number" id="gTarget" min="0.5" step="0.5" value="10" required></div>
  `;

  if (existing) {
    form.querySelector('#gTitle').value = existing.title;
    form.querySelector('#gCat').value = existing.category;
    form.querySelector('#gPeriod').value = existing.period;
    form.querySelector('#gTarget').value = existing.targetHours;
  }

  const footer = document.createElement('div');
  const saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'btn btn--primary';
  saveBtn.textContent = existing ? 'Save Changes' : 'Create Goal';
  footer.appendChild(saveBtn);

  const { close } = openModal({ title: existing ? 'Edit Goal' : 'New Goal', body: form, footer });

  saveBtn.addEventListener('click', async () => {
    const payload = {
      userId: activeUser.id,
      title: form.querySelector('#gTitle').value.trim() || 'Focus Goal',
      category: form.querySelector('#gCat').value,
      period: form.querySelector('#gPeriod').value,
      targetHours: Number(form.querySelector('#gTarget').value) || 5,
    };
    if (existing) await updateGoal(existing.id, payload);
    else await createGoal(payload);
    close();
    showToast(existing ? 'Goal updated' : 'Goal created', { type: 'success' });
    await refresh();
  });
}
