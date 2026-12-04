/**
 * Chart.js wrapper helpers with theme-aware colors and clean teardown.
 */

import { CATEGORY_COLORS } from '../core/utils.js';

const chartRegistry = new Map();

function destroyExisting(canvas) {
  const prev = chartRegistry.get(canvas);
  if (prev) {
    prev.destroy();
    chartRegistry.delete(canvas);
  }
}

function getGridColor() {
  return document.documentElement.getAttribute('data-theme') === 'dark'
    ? 'rgba(255,255,255,0.08)'
    : 'rgba(11,18,32,0.07)';
}

/**
 * Render a doughnut chart of category hours.
 */
export function renderCategoryDonut(canvas, breakdownMinutes) {
  if (!window.Chart || !canvas) return;
  destroyExisting(canvas);
  const labels = Object.keys(breakdownMinutes);
  const data = Object.values(breakdownMinutes).map((m) => Number((m / 60).toFixed(1)));
  const colors = labels.map((l) => CATEGORY_COLORS[l] || CATEGORY_COLORS.Other);

  const chart = new window.Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: labels.length ? labels : ['No data'],
      datasets: [{
        data: data.length ? data : [1],
        backgroundColor: colors.length ? colors : ['#E4E8F1'],
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: {
        legend: { position: 'bottom', labels: { boxWidth: 10, padding: 14 } },
      },
    },
  });
  chartRegistry.set(canvas, chart);
}

/**
 * Render a bar chart (e.g. weekly hours with optional target line).
 */
export function renderBarChart(canvas, labels, values, { label = 'Hours', targetValue = null, color = '#5B5BF0' } = {}) {
  if (!window.Chart || !canvas) return;
  destroyExisting(canvas);

  const datasets = [{
    label,
    data: values,
    backgroundColor: color,
    borderRadius: 6,
    maxBarThickness: 32,
  }];

  if (targetValue !== null) {
    datasets.push({
      label: 'Daily Target',
      data: labels.map(() => targetValue),
      type: 'line',
      borderColor: '#12B76A',
      borderDash: [5, 5],
      pointRadius: 0,
      borderWidth: 2,
    });
  }

  const chart = new window.Chart(canvas, {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: targetValue !== null, position: 'bottom' } },
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, grid: { color: getGridColor() } },
      },
    },
  });
  chartRegistry.set(canvas, chart);
}

/**
 * Render a smooth area/line chart.
 */
export function renderLineChart(canvas, labels, values, { label = 'Score', color = '#5B5BF0', min = 0, max = undefined } = {}) {
  if (!window.Chart || !canvas) return;
  destroyExisting(canvas);

  const chart = new window.Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label,
        data: values,
        borderColor: color,
        backgroundColor: 'rgba(91, 91, 240, 0.14)',
        fill: true,
        tension: 0.35,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false } },
        y: { min, max, grid: { color: getGridColor() } },
      },
    },
  });
  chartRegistry.set(canvas, chart);
}

/**
 * Render a stacked bar chart for weekday vs category.
 */
export function renderStackedBarChart(canvas, labels, datasets) {
  if (!window.Chart || !canvas) return;
  destroyExisting(canvas);

  const chart = new window.Chart(canvas, {
    type: 'bar',
    data: { labels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { boxWidth: 10 } } },
      scales: {
        x: { stacked: true, grid: { display: false } },
        y: { stacked: true, beginAtZero: true, grid: { color: getGridColor() } },
      },
    },
  });
  chartRegistry.set(canvas, chart);
}
