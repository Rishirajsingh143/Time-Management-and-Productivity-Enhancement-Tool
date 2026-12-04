/**
 * Shared formatting, date/time, productivity score, and suggestion rule utilities.
 */

export const CATEGORY_COLORS = {
  Study: '#5B5BF0',
  Work: '#2E90FA',
  Exercise: '#12B76A',
  Personal: '#F79009',
  Other: '#98A2B3',
};

/**
 * Get the CSS color hex for a category name.
 * @param {string} category
 * @returns {string}
 */
export function getCategoryColor(category) {
  return CATEGORY_COLORS[category] || CATEGORY_COLORS.Other;
}

/**
 * Escape HTML special characters for safe rendering.
 * @param {string} str
 * @returns {string}
 */
export function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = String(str ?? '');
  return div.innerHTML;
}

/**
 * Create a DOM element with attributes and children safely.
 * @param {string} tag
 * @param {Record<string, any>} [attrs]
 * @param {Array<Node|string>} [children]
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('data-')) node.setAttribute(k, String(v));
    else if (k in node) node[k] = v;
    else node.setAttribute(k, String(v));
  });
  children.forEach((c) => {
    if (c === null || c === undefined) return;
    node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  });
  return node;
}

/**
 * Format YYYY-MM-DD for a Date object in local time.
 * @param {Date} [d]
 * @returns {string}
 */
export function toISODate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Format duration in minutes as "2h 15m" or "45m".
 * @param {number} minutes
 * @returns {string}
 */
export function formatDuration(minutes) {
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Format seconds as HH:MM:SS for timers.
 * @param {number} totalSeconds
 * @returns {string}
 */
export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = String(Math.floor(s / 3600)).padStart(2, '0');
  const mins = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const secs = String(s % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

/**
 * Format a date string (YYYY-MM-DD) nicely.
 * @param {string} dateStr
 * @returns {string}
 */
export function formatDateShort(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Format an ISO timestamp into relative or short datetime.
 * @param {string} iso
 * @returns {string}
 */
export function formatRelativeTime(iso) {
  if (!iso) return 'Never';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Compute initials from a full name.
 * @param {string} name
 * @returns {string}
 */
export function getInitials(name) {
  const parts = String(name || 'U').trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('') || 'U';
}

/**
 * Compute minutes between "HH:MM" start and end strings.
 * @param {string} startTime
 * @param {string} endTime
 * @returns {number}
 */
export function diffMinutes(startTime, endTime) {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  return (eh * 60 + em) - (sh * 60 + sm);
}

/**
 * Calculate Productivity Score (0-100) using admin settings weights:
 * default 60% (hours vs daily target) + 40% (share of time in productive categories).
 * @param {Array} entries
 * @param {Object} settings
 * @param {number} [daysCount=1]
 * @returns {{ score: number, hoursScore: number, categoryScore: number, totalHours: number, productiveShare: number }}
 */
export function computeProductivityScore(entries, settings, daysCount = 1) {
  const targetDaily = Number(settings?.dailyTargetHours) || 6;
  const hoursWeight = Number(settings?.scoreWeights?.hours ?? 60) / 100;
  const catWeight = Number(settings?.scoreWeights?.category ?? 40) / 100;
  const productiveCats = new Set(settings?.productiveCategories || ['Study', 'Work', 'Exercise']);

  const totalMinutes = entries.reduce((sum, e) => sum + (Number(e.durationMinutes) || 0), 0);
  const totalHours = totalMinutes / 60;

  if (totalMinutes === 0) {
    return { score: 0, hoursScore: 0, categoryScore: 0, totalHours: 0, productiveShare: 0 };
  }

  const productiveMinutes = entries
    .filter((e) => productiveCats.has(e.category))
    .reduce((sum, e) => sum + (Number(e.durationMinutes) || 0), 0);

  const avgDailyHours = totalHours / Math.max(1, daysCount);
  const hoursRatio = Math.min(1, avgDailyHours / targetDaily);
  const productiveShare = productiveMinutes / totalMinutes;

  const hoursScore = Math.round(hoursRatio * 100);
  const categoryScore = Math.round(productiveShare * 100);
  const score = Math.min(100, Math.round(hoursScore * hoursWeight + categoryScore * catWeight));

  return {
    score,
    hoursScore,
    categoryScore,
    totalHours: Number(totalHours.toFixed(1)),
    productiveShare: Math.round(productiveShare * 100),
  };
}

/**
 * Generate rule-based insights and smart improvement suggestions from entries & admin settings.
 * @param {Array} entries
 * @param {Object} settings
 * @returns {{ insights: Array<{title: string, detail: string, tone: string}>, ruleSuggestions: Array<{title: string, reason: string, priority: string}> }}
 */
export function evaluateProductivityRules(entries, settings) {
  const insights = [];
  const ruleSuggestions = [];
  if (!entries.length) {
    return {
      insights: [{ title: 'No data yet', detail: 'Log your first session to unlock personalized insights.', tone: 'info' }],
      ruleSuggestions: [],
    };
  }

  const totalMin = entries.reduce((s, e) => s + (e.durationMinutes || 0), 0);
  const byCat = {};
  const byDay = {};
  const byHour = new Array(24).fill(0);

  entries.forEach((e) => {
    byCat[e.category] = (byCat[e.category] || 0) + e.durationMinutes;
    byDay[e.date] = (byDay[e.date] || 0) + e.durationMinutes;
    const h = Number((e.startTime || '09:00').split(':')[0]);
    if (!Number.isNaN(h)) byHour[h] += e.durationMinutes;
  });

  // Top category
  const sortedCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  if (sortedCats.length) {
    const [topCat, topMin] = sortedCats[0];
    const pct = Math.round((topMin / totalMin) * 100);
    insights.push({
      title: `${pct}% of your time went to ${topCat}`,
      detail: `${formatDuration(topMin)} logged in ${topCat} during this period.`,
      tone: 'primary',
    });
  }

  // Best focus window
  let bestStart = 9;
  let bestSum = -1;
  for (let h = 0; h <= 21; h += 1) {
    const windowSum = byHour[h] + byHour[h + 1] + byHour[h + 2];
    if (windowSum > bestSum) {
      bestSum = windowSum;
      bestStart = h;
    }
  }
  const fmtHr = (h) => `${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}`;
  insights.push({
    title: `Best focus window ${fmtHr(bestStart)}–${fmtHr(bestStart + 3)}`,
    detail: `You complete the highest volume of deep work in this 3-hour window.`,
    tone: 'success',
  });

  // Overtime rule from admin settings
  const overtimeHours = Number(settings?.overtimeLimitHours || 9);
  const overtimeDays = Object.values(byDay).filter((m) => m / 60 > overtimeHours).length;
  if (overtimeDays > 0) {
    insights.push({
      title: `You exceeded ${overtimeHours} hours on ${overtimeDays} day${overtimeDays > 1 ? 's' : ''}`,
      detail: `Sustained overtime above ${overtimeHours}h/day can reduce next-day focus.`,
      tone: 'warning',
    });
    ruleSuggestions.push({
      title: `Cap daily work under ${overtimeHours} hours to prevent burnout`,
      reason: `Exceeded ${overtimeHours}h limit on ${overtimeDays} recent day(s)`,
      priority: 'High',
    });
  }

  // Long unbroken session vs minBreakInterval
  const minBreak = Number(settings?.minBreakIntervalMinutes || 90);
  const longSessions = entries.filter((e) => e.durationMinutes > minBreak).length;
  if (longSessions > 0) {
    ruleSuggestions.push({
      title: `Take a 10-minute break every ${minBreak} minutes`,
      reason: `Detected ${longSessions} session(s) longer than ${minBreak}m without a break`,
      priority: 'Medium',
    });
  }

  // Unproductive share check
  const prodSet = new Set(settings?.productiveCategories || ['Study', 'Work', 'Exercise']);
  const prodMin = entries.filter((e) => prodSet.has(e.category)).reduce((s, e) => s + e.durationMinutes, 0);
  const unprodPct = Math.round(((totalMin - prodMin) / totalMin) * 100);
  if (unprodPct > 30) {
    ruleSuggestions.push({
      title: 'Timebox Personal & Other tasks to under 25%',
      reason: `${unprodPct}% of recent time was outside productive categories`,
      priority: 'High',
    });
  }

  return { insights, ruleSuggestions };
}

/**
 * Trigger a real CSV file download via Blob.
 * @param {string} filename
 * @param {string[]} headers
 * @param {Array<Array<string|number>>} rows
 */
export function downloadCSV(filename, headers, rows) {
  const esc = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/**
 * Calculate consecutive day streak up to today.
 * @param {Array} entries
 * @returns {number}
 */
export function computeStreakDays(entries) {
  const dates = new Set(entries.map((e) => e.date));
  let streak = 0;
  const cursor = new Date();
  while (true) {
    const key = toISODate(cursor);
    if (dates.has(key)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (streak === 0) {
      // Allow checking yesterday if today has no entry yet
      cursor.setDate(cursor.getDate() - 1);
      if (dates.has(toISODate(cursor))) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    } else {
      break;
    }
  }
  return streak;
}

/**
 * Resolve path relative to project root regardless of current page depth.
 * @param {string} targetPath e.g. "pages/user/overview.html" or "index.html"
 * @returns {string}
 */
export function resolveAppPath(targetPath) {
  const path = window.location.pathname;
  if (path.includes('/pages/user/') || path.includes('/pages/admin/') || path.includes('/pages/auth/')) {
    return `../../${targetPath}`;
  }
  return `./${targetPath}`;
}
