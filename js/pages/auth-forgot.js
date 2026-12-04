import { initTheme } from '../core/theme.js';
import { validateEmail } from '../core/validators.js';

initTheme();
if (window.lucide) window.lucide.createIcons();

const form = document.getElementById('forgotForm');
const emailInput = document.getElementById('email');
const emailField = document.getElementById('emailField');
const emailError = document.getElementById('emailError');
const submitBtn = document.getElementById('forgotSubmitBtn');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = validateEmail(emailInput.value);
  if (err) {
    emailField.classList.add('has-error');
    emailError.textContent = err;
    return;
  }
  emailField.classList.remove('has-error');
  emailError.textContent = '';

  submitBtn.classList.add('is-loading');
  submitBtn.disabled = true;
  await new Promise((r) => setTimeout(r, 450));
  submitBtn.classList.remove('is-loading');
  submitBtn.disabled = false;

  document.getElementById('forgotFormWrap').classList.add('hidden');
  document.getElementById('sentEmailText').textContent = emailInput.value.trim();
  document.getElementById('forgotSuccessWrap').classList.remove('hidden');
});
