/**
 * Landing Page interactions: theme, mobile nav, live hero clock, animated counters,
 * Chart.js showcase (Week/Month toggle), audience tabs, FAQ accordion, scroll reveal.
 */

import { initTheme } from '../core/theme.js';
import { CATEGORY_COLORS, formatClock } from '../core/utils.js';

initTheme();
if (window.lucide) window.lucide.createIcons();

// Mobile menu toggle
const mobileBtn = document.getElementById('mobileMenuBtn');
const mobileMenu = document.getElementById('mobileMenu');
if (mobileBtn && mobileMenu) {
  mobileBtn.addEventListener('click', () => {
    const open = mobileMenu.classList.toggle('is-open');
    mobileBtn.setAttribute('aria-expanded', String(open));
  });
  mobileMenu.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => mobileMenu.classList.remove('is-open'));
  });
}

// Live hero mockup timer
let heroSecs = 5078; // 01:24:38
const heroClock = document.getElementById('heroLiveClock');
if (heroClock) {
  setInterval(() => {
    heroSecs += 1;
    heroClock.textContent = formatClock(heroSecs);
  }, 1000);
}

// Scroll reveal & animated counters via IntersectionObserver
const revealEls = document.querySelectorAll('.reveal');
const counterEls = document.querySelectorAll('[data-counter]');

function animateCounter(el) {
  if (el.dataset.counted) return;
  el.dataset.counted = '1';
  const target = parseFloat(el.dataset.counter);
  const decimals = parseInt(el.dataset.decimals || '0', 10);
  const suffix = el.dataset.suffix || '';
  const duration = 900;
  const start = performance.now();

  function step(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = (target * eased).toFixed(decimals);
    el.textContent = `${decimals === 0 ? Number(val).toLocaleString() : val}${suffix}`;
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealEls.forEach((el) => io.observe(el));

  const cio = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        cio.unobserve(entry.target);
      }
    });
  }, { threshold: 0.3 });
  counterEls.forEach((el) => cio.observe(el));
} else {
  revealEls.forEach((el) => el.classList.add('is-visible'));
  counterEls.forEach(animateCounter);
}

// Insights Showcase Chart.js
const donutCanvas = document.getElementById('landingDonutChart');
const lineCanvas = document.getElementById('landingLineChart');
let donutChart = null;
let lineChart = null;

const SHOWCASE_DATA = {
  week: {
    donut: [14, 18, 4.5, 3, 2],
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    scores: [72, 76, 74, 82, 85, 79, 84],
  },
  month: {
    donut: [54, 72, 18, 12, 8],
    labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
    scores: [68, 74, 80, 86],
  },
};

function renderShowcaseCharts(range = 'week') {
  if (!window.Chart || !donutCanvas || !lineCanvas) return;
  const data = SHOWCASE_DATA[range];

  if (donutChart) donutChart.destroy();
  if (lineChart) lineChart.destroy();

  donutChart = new window.Chart(donutCanvas, {
    type: 'doughnut',
    data: {
      labels: ['Study', 'Work', 'Exercise', 'Personal', 'Other'],
      datasets: [{
        data: data.donut,
        backgroundColor: [
          CATEGORY_COLORS.Study,
          CATEGORY_COLORS.Work,
          CATEGORY_COLORS.Exercise,
          CATEGORY_COLORS.Personal,
          CATEGORY_COLORS.Other,
        ],
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 } } } },
    },
  });

  lineChart = new window.Chart(lineCanvas, {
    type: 'line',
    data: {
      labels: data.labels,
      datasets: [{
        label: 'Productivity Score',
        data: data.scores,
        borderColor: '#5B5BF0',
        backgroundColor: 'rgba(91, 91, 240, 0.14)',
        fill: true,
        tension: 0.35,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { min: 50, max: 100 } },
    },
  });
}

renderShowcaseCharts('week');
document.querySelectorAll('[data-showcase-range]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-showcase-range]').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    renderShowcaseCharts(btn.dataset.showcaseRange);
  });
});

// Audience Tabs ("For Who")
const AUDIENCE = {
  students: [
    { title: 'Exam & Course Balance', desc: 'Track Study vs Personal hours so you never cram at the last minute.' },
    { title: 'Pomodoro Deep Focus', desc: 'Built-in 25/5 focus sessions keep distractions away during problem sets.' },
    { title: 'Streak Motivation', desc: 'Visual 30-day heatmaps and badges celebrate consistent daily study.' },
  ],
  freelancers: [
    { title: 'Clean Client Timesheets', desc: 'Filter by date and category, then export a client-ready CSV in seconds.' },
    { title: 'Zero Overlap Logging', desc: 'Manual entry validation prevents double-booked hours automatically.' },
    { title: 'Peak Hour Discovery', desc: 'Schedule creative billable work when your focus score is highest.' },
  ],
  teams: [
    { title: 'Configurable Benchmarks', desc: 'Admins set daily targets, overtime thresholds, and score weights.' },
    { title: 'Burnout Prevention', desc: 'Smart rules flag sustained overtime and missed break intervals early.' },
    { title: 'Full Audit Trail', desc: 'Every user and settings change is logged for transparent governance.' },
  ],
};

const audienceContainer = document.getElementById('audienceCards');
function renderAudience(key) {
  if (!audienceContainer) return;
  audienceContainer.innerHTML = '';
  AUDIENCE[key].forEach((item) => {
    const card = document.createElement('article');
    card.className = 'card fade-in';
    const h = document.createElement('h3');
    h.textContent = item.title;
    const p = document.createElement('p');
    p.className = 'muted mt-2';
    p.textContent = item.desc;
    card.append(h, p);
    audienceContainer.appendChild(card);
  });
}
renderAudience('students');
document.querySelectorAll('[data-audience]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-audience]').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    renderAudience(btn.dataset.audience);
  });
});

// FAQ Accordion
document.querySelectorAll('.faq-item__trigger').forEach((trigger) => {
  trigger.addEventListener('click', () => {
    const item = trigger.closest('.faq-item');
    const wasOpen = item.classList.contains('is-open');
    document.querySelectorAll('.faq-item').forEach((i) => i.classList.remove('is-open'));
    if (!wasOpen) item.classList.add('is-open');
  });
});
