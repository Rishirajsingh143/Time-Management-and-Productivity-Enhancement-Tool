/**
 * First-login 4-step guided onboarding tour with highlight spotlight + tooltip.
 */

import { getStore, setStore } from '../core/storage.js';

export function maybeStartTour(user) {
  const key = `tour_done_${user.id}`;
  if (getStore(key, false)) return;

  const steps = user.role === 'ADMIN'
    ? [
        { selector: '#appSidebar', title: 'Admin Navigation', text: 'Manage users, productivity rules, integrations, reports, and audit logs from here.' },
        { selector: '#topbarSearchBtn', title: 'Command Palette', text: 'Press Ctrl+K (or Cmd+K) anytime to jump to any page or toggle theme.' },
        { selector: '#notifToggleBtn', title: 'System Alerts', text: 'Check system health notifications and sync updates.' },
        { selector: '.page-content', title: 'Real-Time Analytics', text: 'Your edits in Productivity Settings immediately update user scores and rules.' },
      ]
    : [
        { selector: '#appSidebar', title: 'Your Workspace', text: 'Switch between Overview, Track Time, Timesheet, Insights, Suggestions, and Goals.' },
        { selector: '#topbarSearchBtn', title: 'Quick Command Palette', text: 'Press Ctrl+K to jump anywhere, G then D for Overview, or N to log time.' },
        { selector: '#notifToggleBtn', title: 'Streaks & Alerts', text: 'Stay on top of focus streaks and weekly insight digests.' },
        { selector: '.page-content', title: 'Track & Improve', text: 'Start a live timer, review your 0–100 Productivity Score, and follow smart tips.' },
      ];

  let idx = 0;
  const overlay = document.createElement('div');
  overlay.className = 'tour-overlay is-open';

  const card = document.createElement('div');
  card.className = 'tour-card';
  document.body.append(overlay, card);

  let highlightedEl = null;

  function renderStep() {
    if (highlightedEl) highlightedEl.classList.remove('tour-highlight');
    const step = steps[idx];
    highlightedEl = document.querySelector(step.selector);

    if (highlightedEl) {
      highlightedEl.classList.add('tour-highlight');
      const rect = highlightedEl.getBoundingClientRect();
      if (rect.height > window.innerHeight * 0.7 && rect.right + 340 < window.innerWidth) {
        card.style.top = '80px';
        card.style.left = `${rect.right + 16}px`;
      } else {
        const top = Math.min(window.innerHeight - 210, Math.max(16, rect.bottom + 12));
        const left = Math.min(window.innerWidth - 336, Math.max(16, rect.left));
        card.style.top = `${top}px`;
        card.style.left = `${left}px`;
      }
    } else {
      card.style.top = '80px';
      card.style.left = '24px';
    }

    card.innerHTML = `
      <div class="flex items-center justify-between mb-2">
        <span class="badge badge--primary">Step ${idx + 1} of ${steps.length}</span>
        <button type="button" class="btn btn--ghost btn--sm" id="tourSkipBtn">Skip</button>
      </div>
      <h4 class="text-base">${step.title}</h4>
      <p class="muted text-sm mt-2">${step.text}</p>
      <div class="flex justify-between items-center mt-4">
        <button type="button" class="btn btn--secondary btn--sm" id="tourPrevBtn" ${idx === 0 ? 'disabled' : ''}>Back</button>
        <button type="button" class="btn btn--primary btn--sm" id="tourNextBtn">${idx === steps.length - 1 ? 'Finish' : 'Next'}</button>
      </div>
    `;

    card.querySelector('#tourSkipBtn').addEventListener('click', finish);
    card.querySelector('#tourPrevBtn').addEventListener('click', () => {
      if (idx > 0) { idx -= 1; renderStep(); }
    });
    card.querySelector('#tourNextBtn').addEventListener('click', () => {
      if (idx < steps.length - 1) { idx += 1; renderStep(); }
      else finish();
    });
  }

  function finish() {
    if (highlightedEl) highlightedEl.classList.remove('tour-highlight');
    overlay.remove();
    card.remove();
    setStore(key, true);
  }

  renderStep();
}
