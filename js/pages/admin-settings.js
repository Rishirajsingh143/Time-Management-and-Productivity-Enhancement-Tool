import { bootDashboard } from '../components/shell.js';
import { getSettings, updateSettings, resetDemoData } from '../core/api.js';
import { confirmDialog } from '../core/modal.js';
import { showToast } from '../core/toast.js';

const ALL_CATEGORIES = ['Study', 'Work', 'Exercise', 'Personal', 'Other'];
let adminUser = null;
let original = null;
let draft = null;

(async function init() {
  adminUser = await bootDashboard({ role: 'ADMIN', activePage: 'settings', pageTitle: 'Productivity Settings' });
  if (!adminUser) return;

  original = await getSettings();
  draft = structuredClone(original);
  populateForm();
  bindEvents();
})();

function populateForm() {
  document.getElementById('setDailyTarget').value = draft.dailyTargetHours;
  document.getElementById('setWeeklyTarget').value = draft.weeklyTargetHours;
  document.getElementById('setOvertime').value = draft.overtimeLimitHours;
  document.getElementById('setBreakInterval').value = draft.minBreakIntervalMinutes;
  document.getElementById('setIdleTimeout').value = draft.idleTimeoutMinutes;

  const hw = draft.scoreWeights?.hours ?? 60;
  const cw = draft.scoreWeights?.category ?? 40;
  document.getElementById('weightHours').value = hw;
  document.getElementById('weightCategory').value = cw;
  document.getElementById('weightHoursVal').textContent = `${hw}%`;
  document.getElementById('weightCategoryVal').textContent = `${cw}%`;

  renderCategoryChips();
  updateDirtyBar();
}

function renderCategoryChips() {
  const prodEl = document.getElementById('prodCatChips');
  const unprodEl = document.getElementById('unprodCatChips');
  prodEl.innerHTML = '';
  unprodEl.innerHTML = '';

  const prodSet = new Set(draft.productiveCategories || []);
  ALL_CATEGORIES.forEach((cat) => {
    const isProd = prodSet.has(cat);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn btn--sm ${isProd ? 'btn--primary' : 'btn--secondary'}`;
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      if (isProd) prodSet.delete(cat);
      else prodSet.add(cat);
      draft.productiveCategories = ALL_CATEGORIES.filter((c) => prodSet.has(c));
      draft.unproductiveCategories = ALL_CATEGORIES.filter((c) => !prodSet.has(c));
      renderCategoryChips();
      updateDirtyBar();
    });
    (isProd ? prodEl : unprodEl).appendChild(btn);
  });
}

function updateDirtyBar() {
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  document.getElementById('stickySaveBar').classList.toggle('is-visible', dirty);
}

function bindEvents() {
  const mapNum = [
    ['setDailyTarget', 'dailyTargetHours'],
    ['setWeeklyTarget', 'weeklyTargetHours'],
    ['setOvertime', 'overtimeLimitHours'],
    ['setBreakInterval', 'minBreakIntervalMinutes'],
    ['setIdleTimeout', 'idleTimeoutMinutes'],
  ];

  mapNum.forEach(([elId, key]) => {
    document.getElementById(elId).addEventListener('input', (e) => {
      draft[key] = Number(e.target.value);
      updateDirtyBar();
    });
  });

  const wh = document.getElementById('weightHours');
  const wc = document.getElementById('weightCategory');
  wh.addEventListener('input', () => {
    const hVal = Number(wh.value);
    const cVal = 100 - hVal;
    wc.value = cVal;
    draft.scoreWeights = { hours: hVal, category: cVal };
    document.getElementById('weightHoursVal').textContent = `${hVal}%`;
    document.getElementById('weightCategoryVal').textContent = `${cVal}%`;
    updateDirtyBar();
  });

  wc.addEventListener('input', () => {
    const cVal = Number(wc.value);
    const hVal = 100 - cVal;
    wh.value = hVal;
    draft.scoreWeights = { hours: hVal, category: cVal };
    document.getElementById('weightHoursVal').textContent = `${hVal}%`;
    document.getElementById('weightCategoryVal').textContent = `${cVal}%`;
    updateDirtyBar();
  });

  document.getElementById('discardSettingsBtn').addEventListener('click', () => {
    draft = structuredClone(original);
    populateForm();
  });

  document.getElementById('saveSettingsBtn').addEventListener('click', async () => {
    original = await updateSettings(draft, adminUser.name);
    draft = structuredClone(original);
    updateDirtyBar();
    showToast('Productivity settings saved! User scores updated.', { type: 'success' });
  });

  document.getElementById('resetDemoDataBtn').addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Reset all demo data?',
      message: 'This restores the initial 12 users, 150+ entries, and default settings.',
      confirmText: 'Reset Demo Data',
    });
    if (!ok) return;
    await resetDemoData();
    showToast('Demo data restored! Reloading...', { type: 'success' });
    setTimeout(() => window.location.reload(), 600);
  });
}
