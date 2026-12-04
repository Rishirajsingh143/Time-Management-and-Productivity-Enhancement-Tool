import { bootDashboard } from '../components/shell.js';
import { getSuggestions, updateSuggestionStatus, getTimeEntries, getSettings } from '../core/api.js';
import { evaluateProductivityRules, toISODate } from '../core/utils.js';
import { showToast } from '../core/toast.js';

let allSuggestions = [];
let activeFilter = 'All';

(async function init() {
  const user = await bootDashboard({ role: 'USER', activePage: 'suggestions', pageTitle: 'Suggestions' });
  if (!user) return;

  const d7 = new Date(); d7.setDate(d7.getDate() - 6);
  const [saved, entries, settings] = await Promise.all([
    getSuggestions(user.id),
    getTimeEntries({ userId: user.id, from: toISODate(d7), to: toISODate() }),
    getSettings(),
  ]);

  document.getElementById('sugRulesNote').textContent =
    `Overtime limit: ${settings.overtimeLimitHours}h · Min break: ${settings.minBreakIntervalMinutes}m`;

  const { ruleSuggestions } = evaluateProductivityRules(entries, settings);
  const dynamic = ruleSuggestions.map((r, idx) => ({
    id: `dyn-${idx}`,
    title: r.title,
    reason: r.reason,
    priority: r.priority,
    status: 'Pending',
    isDynamic: true,
  }));

  allSuggestions = [...dynamic, ...saved];
  render();

  document.querySelectorAll('[data-sug-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-sug-filter]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      activeFilter = btn.dataset.sugFilter;
      render();
    });
  });
})();

function render() {
  const followedCount = allSuggestions.filter((s) => s.status === 'Followed').length;
  const total = allSuggestions.length;
  const pct = total ? Math.round((followedCount / total) * 100) : 0;

  document.getElementById('sugProgressLabel').textContent = `${followedCount} of ${total} followed`;
  document.getElementById('sugProgressBar').style.width = `${pct}%`;

  const list = activeFilter === 'All'
    ? allSuggestions
    : allSuggestions.filter((s) => s.status === activeFilter);

  const grid = document.getElementById('suggestionsGrid');
  grid.innerHTML = '';

  if (!list.length) {
    grid.innerHTML = '<div class="empty-state card"><p>No suggestions in this status.</p></div>';
    return;
  }

  const prioTone = { High: 'danger', Medium: 'warning', Low: 'info' };
  const statusTone = { Pending: 'neutral', 'In progress': 'info', Followed: 'success', Dismissed: 'neutral' };

  list.forEach((s) => {
    const card = document.createElement('article');
    card.className = 'card flex-col justify-between gap-4';

    const top = document.createElement('div');
    top.className = 'flex items-center justify-between gap-2';
    const prio = document.createElement('span');
    prio.className = `badge badge--${prioTone[s.priority] || 'neutral'}`;
    prio.textContent = `${s.priority} priority`;
    const stat = document.createElement('span');
    stat.className = `badge badge--${statusTone[s.status] || 'neutral'}`;
    stat.textContent = s.status;
    top.append(prio, stat);

    const body = document.createElement('div');
    const title = document.createElement('h3');
    title.className = 'text-base';
    title.textContent = s.title;
    const reason = document.createElement('p');
    reason.className = 'text-xs muted mt-2';
    reason.textContent = s.reason;
    body.append(title, reason);

    const actions = document.createElement('div');
    actions.className = 'flex gap-2';
    ['In progress', 'Followed', 'Dismissed'].forEach((nextStatus) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn btn--sm ${nextStatus === 'Followed' ? 'btn--primary' : 'btn--secondary'}`;
      btn.textContent = nextStatus === 'Followed' ? 'Follow' : nextStatus === 'In progress' ? 'Start' : 'Dismiss';
      btn.disabled = s.status === nextStatus;
      btn.addEventListener('click', async () => {
        s.status = nextStatus;
        if (!s.isDynamic) await updateSuggestionStatus(s.id, nextStatus);
        showToast(`Marked as ${nextStatus}`, { type: 'success' });
        render();
      });
      actions.appendChild(btn);
    });

    card.append(top, body, actions);
    grid.appendChild(card);
  });
}
