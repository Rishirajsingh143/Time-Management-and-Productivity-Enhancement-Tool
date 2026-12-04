import { bootDashboard } from '../components/shell.js';
import { getIntegrations, updateIntegration } from '../core/api.js';
import { formatRelativeTime } from '../core/utils.js';
import { showToast } from '../core/toast.js';

let adminUser = null;
let items = [];

(async function init() {
  adminUser = await bootDashboard({ role: 'ADMIN', activePage: 'integrations', pageTitle: 'Integrations' });
  if (!adminUser) return;

  items = await getIntegrations();
  render();
})();

function render() {
  const grid = document.getElementById('integrationsGrid');
  grid.innerHTML = '';

  items.forEach((item) => {
    const card = document.createElement('article');
    card.className = 'card flex-col justify-between gap-4';

    const top = document.createElement('div');
    top.className = 'flex items-center justify-between';
    const name = document.createElement('h3');
    name.className = 'text-base';
    name.textContent = item.name;
    const badge = document.createElement('span');
    badge.className = `badge ${item.connected ? 'badge--success' : 'badge--neutral'}`;
    badge.textContent = item.connected ? 'Connected' : 'Disconnected';
    top.append(name, badge);

    const desc = document.createElement('p');
    desc.className = 'muted text-sm';
    desc.textContent = item.description;

    const meta = document.createElement('div');
    meta.className = 'text-xs muted';
    meta.textContent = item.connected ? `Last synced: ${formatRelativeTime(item.lastSynced)}` : 'Not synced yet';

    const actions = document.createElement('div');
    actions.className = 'flex gap-2';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = `btn btn--sm ${item.connected ? 'btn--secondary' : 'btn--primary'}`;
    toggleBtn.textContent = item.connected ? 'Disconnect' : 'Connect';
    toggleBtn.addEventListener('click', async () => {
      toggleBtn.classList.add('is-loading');
      toggleBtn.disabled = true;
      const next = !item.connected;
      const updated = await updateIntegration(
        item.id,
        { connected: next, lastSynced: next ? new Date().toISOString() : item.lastSynced },
        adminUser.name
      );
      Object.assign(item, updated);
      showToast(`${item.name} ${next ? 'connected' : 'disconnected'}`, { type: 'success' });
      render();
    });

    actions.appendChild(toggleBtn);

    if (item.connected) {
      const syncBtn = document.createElement('button');
      syncBtn.type = 'button';
      syncBtn.className = 'btn btn--ghost btn--sm';
      syncBtn.textContent = 'Sync now';
      syncBtn.addEventListener('click', async () => {
        syncBtn.classList.add('is-loading');
        syncBtn.disabled = true;
        const updated = await updateIntegration(item.id, { lastSynced: new Date().toISOString() }, adminUser.name);
        Object.assign(item, updated);
        showToast(`${item.name} synced`, { type: 'info' });
        render();
      });
      actions.appendChild(syncBtn);
    }

    card.append(top, desc, meta, actions);
    grid.appendChild(card);
  });
}
