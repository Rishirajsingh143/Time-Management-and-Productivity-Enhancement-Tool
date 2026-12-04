import { bootDashboard } from '../components/shell.js';
import { updateUser, deleteUser } from '../core/api.js';
import { updateSessionUser, logoutUser } from '../core/auth.js';
import { checkPasswordStrength } from '../core/validators.js';
import { confirmDialog } from '../core/modal.js';
import { showToast } from '../core/toast.js';
import { getInitials } from '../core/utils.js';

let activeUser = null;

(async function init() {
  activeUser = await bootDashboard({ role: 'USER', activePage: 'profile', pageTitle: 'Profile' });
  if (!activeUser) return;

  populateInfo();
  initTabs();
  initForms();
})();

function populateInfo() {
  document.getElementById('profileAvatar').textContent = getInitials(activeUser.name);
  document.getElementById('profileDisplayName').textContent = activeUser.name;
  document.getElementById('profileDisplayEmail').textContent = activeUser.email;
  document.getElementById('profName').value = activeUser.name;
  document.getElementById('profEmail').value = activeUser.email;
  document.getElementById('prefDailyTarget').value = activeUser.dailyTarget || 6;
}

function initTabs() {
  const panels = {
    info: document.getElementById('profileInfoForm'),
    security: document.getElementById('profileSecForm'),
    prefs: document.getElementById('profilePrefsForm'),
    danger: document.getElementById('profileDangerTab'),
  };

  document.querySelectorAll('[data-prof-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-prof-tab]').forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      Object.entries(panels).forEach(([k, el]) => {
        el.classList.toggle('hidden', k !== btn.dataset.profTab);
      });
    });
  });
}

function initForms() {
  document.getElementById('profileInfoForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('profName').value.trim();
    const email = document.getElementById('profEmail').value.trim();
    const updated = await updateUser(activeUser.id, { name, email }, name);
    activeUser = updated;
    updateSessionUser(updated);
    populateInfo();
    showToast('Profile info saved', { type: 'success' });
  });

  const newPwd = document.getElementById('newPassword');
  newPwd.addEventListener('input', () => {
    const { score } = checkPasswordStrength(newPwd.value);
    const colors = ['#F04438', '#F79009', '#2E90FA', '#12B76A'];
    document.querySelectorAll('[data-bar]').forEach((bar, idx) => {
      bar.style.backgroundColor = idx < score ? colors[Math.max(0, score - 1)] : 'var(--border)';
    });
  });

  document.getElementById('profileSecForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = newPwd.value;
    const conf = document.getElementById('confirmNewPassword').value;
    if (checkPasswordStrength(pwd).score < 3) {
      showToast('Choose a stronger password', { type: 'warning' });
      return;
    }
    if (pwd !== conf) {
      showToast('Passwords do not match', { type: 'danger' });
      return;
    }
    await updateUser(activeUser.id, { password: pwd }, activeUser.name);
    e.target.reset();
    showToast('Password updated successfully', { type: 'success' });
  });

  document.getElementById('profilePrefsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const dailyTarget = Number(document.getElementById('prefDailyTarget').value) || 6;
    const updated = await updateUser(activeUser.id, { dailyTarget }, activeUser.name);
    activeUser = updated;
    updateSessionUser(updated);
    showToast('Preferences saved', { type: 'success' });
  });

  document.getElementById('deleteAccountBtn').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Delete your account?',
      message: 'All your logged entries and goals will be permanently deleted.',
      confirmText: 'Delete Forever',
    });
    if (!ok) return;
    await deleteUser(activeUser.id, activeUser.name);
    await logoutUser();
  });
}
