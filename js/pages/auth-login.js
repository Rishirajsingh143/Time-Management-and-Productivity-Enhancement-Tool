import { initTheme } from '../core/theme.js';
import { validateEmail, validateRequired } from '../core/validators.js';
import { login } from '../core/api.js';
import { setSession, redirectIfAuthenticated } from '../core/auth.js';
import { resolveAppPath } from '../core/utils.js';

initTheme();
redirectIfAuthenticated();
if (window.lucide) window.lucide.createIcons();

let selectedRole = 'USER';
const form = document.getElementById('loginForm');
const card = document.getElementById('loginCard');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const emailField = document.getElementById('emailField');
const passwordField = document.getElementById('passwordField');
const emailError = document.getElementById('emailError');
const passwordError = document.getElementById('passwordError');
const bannerError = document.getElementById('loginBannerError');
const submitBtn = document.getElementById('loginSubmitBtn');

// Role segmented control
document.querySelectorAll('[data-role]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-role]').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    selectedRole = btn.dataset.role;
  });
});

// Show/hide password
document.getElementById('togglePwdBtn')?.addEventListener('click', () => {
  const isPwd = passwordInput.type === 'password';
  passwordInput.type = isPwd ? 'text' : 'password';
});

// Fill demo credentials
document.getElementById('fillDemoBtn')?.addEventListener('click', () => {
  if (selectedRole === 'ADMIN') {
    emailInput.value = 'admin@cadence.app';
    passwordInput.value = 'Admin@123';
  } else {
    emailInput.value = 'user@cadence.app';
    passwordInput.value = 'User@123';
  }
  clearErrors();
});

function clearErrors() {
  emailField.classList.remove('has-error');
  passwordField.classList.remove('has-error');
  emailError.textContent = '';
  passwordError.textContent = '';
  bannerError.classList.remove('is-visible');
  bannerError.textContent = '';
}

function validateFields() {
  let ok = true;
  const eErr = validateEmail(emailInput.value);
  if (eErr) {
    emailField.classList.add('has-error');
    emailError.textContent = eErr;
    ok = false;
  } else {
    emailField.classList.remove('has-error');
    emailError.textContent = '';
  }

  const pErr = validateRequired(passwordInput.value, 'Password');
  if (pErr) {
    passwordField.classList.add('has-error');
    passwordError.textContent = pErr;
    ok = false;
  } else {
    passwordField.classList.remove('has-error');
    passwordError.textContent = '';
  }
  return ok;
}

emailInput.addEventListener('blur', validateFields);
passwordInput.addEventListener('blur', validateFields);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  clearErrors();
  if (!validateFields()) {
    card.classList.remove('is-shaking');
    void card.offsetWidth;
    card.classList.add('is-shaking');
    return;
  }

  submitBtn.classList.add('is-loading');
  submitBtn.disabled = true;
  try {
    const session = await login({
      email: emailInput.value,
      password: passwordInput.value,
      role: selectedRole,
    });
    setSession(session);
    const dest = session.user.role === 'ADMIN'
      ? 'pages/admin/overview.html'
      : 'pages/user/overview.html';
    window.location.href = resolveAppPath(dest);
  } catch (err) {
    bannerError.textContent = err.message || 'Sign in failed.';
    bannerError.classList.add('is-visible');
    card.classList.remove('is-shaking');
    void card.offsetWidth;
    card.classList.add('is-shaking');
  } finally {
    submitBtn.classList.remove('is-loading');
    submitBtn.disabled = false;
  }
});
