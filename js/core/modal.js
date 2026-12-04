/**
 * Accessible modal & confirmation dialog helpers with Esc key and focus trapping.
 */

/**
 * Open a modal dialog with custom content.
 * @param {{ title: string, body: HTMLElement|string, footer?: HTMLElement|null, maxWidth?: string }} opts
 * @returns {{ close: Function, overlay: HTMLElement }}
 */
export function openModal({ title, body, footer = null, maxWidth = '480px' }) {
  const prevFocus = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = maxWidth;

  const header = document.createElement('div');
  header.className = 'modal__header';
  const h = document.createElement('h3');
  h.className = 'modal__title';
  h.textContent = title;
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn--icon btn--sm';
  closeBtn.setAttribute('aria-label', 'Close dialog');
  closeBtn.textContent = '✕';
  header.append(h, closeBtn);

  const bodyWrap = document.createElement('div');
  if (typeof body === 'string') {
    const p = document.createElement('p');
    p.textContent = body;
    bodyWrap.appendChild(p);
  } else {
    bodyWrap.appendChild(body);
  }

  modal.append(header, bodyWrap);
  if (footer) {
    const foot = document.createElement('div');
    foot.className = 'modal__footer';
    foot.appendChild(footer);
    modal.appendChild(foot);
  }

  overlay.appendChild(modal);
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('is-open'));

  const focusableSelector = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';
  const focusables = modal.querySelectorAll(focusableSelector);
  if (focusables.length) focusables[0].focus();

  function onKeyDown(e) {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab' && focusables.length > 0) {
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function close() {
    document.removeEventListener('keydown', onKeyDown);
    overlay.classList.remove('is-open');
    setTimeout(() => overlay.remove(), 220);
    if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus();
  }

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', onKeyDown);

  return { close, overlay };
}

/**
 * Show a confirmation modal returning Promise<boolean>.
 * @param {{ title: string, message: string, confirmText?: string, danger?: boolean }} opts
 * @returns {Promise<boolean>}
 */
export function confirmDialog({ title, message, confirmText = 'Confirm', danger = true }) {
  return new Promise((resolve) => {
    const footer = document.createElement('div');
    footer.className = 'flex gap-2';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn btn--secondary';
    cancelBtn.textContent = 'Cancel';

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = `btn ${danger ? 'btn--danger' : 'btn--primary'}`;
    okBtn.textContent = confirmText;

    footer.append(cancelBtn, okBtn);
    const { close } = openModal({ title, body: message, footer });

    cancelBtn.addEventListener('click', () => {
      close();
      resolve(false);
    });
    okBtn.addEventListener('click', () => {
      close();
      resolve(true);
    });
  });
}
