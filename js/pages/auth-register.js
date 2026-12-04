import { initTheme } from '../core/theme.js';
import { validateEmail, validateRequired, checkPasswordStrength } from '../core/validators.js';
import { register } from '../core/api.js';
import { setSession, redirectIfAuthenticated } from '../core/auth.js';
import { resolveAppPath } from '../core/utils.js';

initTheme();
redirectIfAuthenticated();
if (window.lucide) window.lucide.createIcons();

const form = document.getElementById('registerForm');
const card = document.getElementById('registerCard');
const nameInput = document.getElementById('name');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const confirmInput = document.getElementById('confirmPassword');
const termsCheck = document.getElementById('termsCheck');
const bannerError = document.getElementById('registerBannerError');
const submitBtn = document.getElementById('registerSubmitBtn');

document.getElementById('togglePwdBtn')?.addEventListener('click', () => {
  passwordInput.type = passwordInput.type === 'password' ? 'text' : 'password';
});

function updateStrengthUI() {
  const { score, rules } = checkPasswordStrength(passwordInput.value);
  const colors = ['#F04438', '#F79009', '#2E90FA', '#12B76A'];
  document.querySelectorAll('[data-bar]').forEach((bar, idx) => {
    bar.style.backgroundColor = idx < score ? colors[Math.max(0, score - 1)] : 'var(--border)';
  });
  Object.entries(rules).forEach(([key, passed]) => {
    const li = document.querySelector(`[data-rule="${key}"]`);
    if (li) li.classList.toggle('is-pass', passed);
  });
}

passwordInput.addEventListener('input', updateStrengthUI);

function setFieldErr(fieldId, errId, msg) {
  const field = document.getElementById(fieldId);
  const errEl = document.getElementById(errId);
  if (msg) {
    field.classList.add('has-error');
    errEl.textContent = msg;
    return false;
  }
  field.classList.remove('has-error');
  errEl.textContent = '';
  return true;
}

function validateAll() {
  const a = setFieldErr('nameField', 'nameError', validateRequired(nameInput.value, 'Full name'));
  const b = setFieldErr('emailField', 'emailError', validateEmail(emailInput.value));
  const { score } = checkPasswordStrength(passwordInput.value);
  const c = setFieldErr('passwordField', 'passwordError', score < 3 ? 'Use a stronger password (at least 3 rules).' : null);
  const d = setFieldErr('confirmField', 'confirmError', confirmInput.value !== passwordInput.value ? 'Passwords do not match.' : null);
  const e = setFieldErr('termsField', 'termsError', termsCheck.checked ? null : 'Please accept the terms to continue.');
  return a && b && c && d && e;
}

[nameInput, emailInput, passwordInput, confirmInput].forEach((inp) => {
  inp.addEventListener('blur', validateAll);
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  bannerError.classList.remove('is-visible');
  if (!validateAll()) {
    card.classList.remove('is-shaking');
    void card.offsetWidth;
    card.classList.add('is-shaking');
    return;
  }

  submitBtn.classList.add('is-loading');
  submitBtn.disabled = true;
  try {
    const session = await register({
      name: nameInput.value,
      email: emailInput.value,
      password: passwordInput.value,
    });
    setSession(session);
    window.location.href = resolveAppPath('pages/user/overview.html');
  } catch (err) {
    bannerError.textContent = err.message || 'Registration failed.';
    bannerError.classList.add('is-visible');
  } finally {
    submitBtn.classList.remove('is-loading');
    submitBtn.disabled = false;
  }
});
