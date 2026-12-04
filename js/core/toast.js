/**
 * Accessible toast notification stack with optional Undo action.
 */

let stackEl = null;

function ensureStack() {
  if (stackEl && document.body.contains(stackEl)) return stackEl;
  stackEl = document.createElement('div');
  stackEl.className = 'toast-stack';
  stackEl.setAttribute('aria-live', 'polite');
  stackEl.setAttribute('aria-atomic', 'false');
  document.body.appendChild(stackEl);
  return stackEl;
}

/**
 * Show a toast notification.
 * @param {string} message
 * @param {{ type?: 'success'|'warning'|'danger'|'info', duration?: number, actionLabel?: string, onAction?: Function }} [opts]
 */
export function showToast(message, opts = {}) {
  const { type = 'info', duration = 3500, actionLabel, onAction } = opts;
  const stack = ensureStack();

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.setAttribute('role', 'status');

  const content = document.createElement('div');
  content.className = 'toast__content';
  const text = document.createElement('span');
  text.textContent = message;
  content.appendChild(text);

  const actions = document.createElement('div');
  actions.className = 'flex items-center gap-2';

  if (actionLabel && typeof onAction === 'function') {
    const actBtn = document.createElement('button');
    actBtn.type = 'button';
    actBtn.className = 'btn btn--ghost btn--sm';
    actBtn.textContent = actionLabel;
    actBtn.addEventListener('click', () => {
      onAction();
      dismiss();
    });
    actions.appendChild(actBtn);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn--icon btn--sm';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', dismiss);
  actions.appendChild(closeBtn);

  toast.appendChild(content);
  toast.appendChild(actions);
  stack.appendChild(toast);

  const timer = setTimeout(dismiss, duration);

  function dismiss() {
    clearTimeout(timer);
    toast.remove();
  }
}
