/**
 * Form & time-entry validation helpers.
 */

import { toISODate } from './utils.js';

/**
 * Validate an email address.
 * @param {string} email
 * @returns {string|null} Error message or null if valid.
 */
export function validateEmail(email) {
  const v = String(email || '').trim();
  if (!v) return 'Email is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid email address.';
  return null;
}

/**
 * Evaluate password strength (0-4) and rule checklist.
 * @param {string} password
 * @returns {{ score: number, rules: { length: boolean, upper: boolean, number: boolean, symbol: boolean } }}
 */
export function checkPasswordStrength(password) {
  const p = String(password || '');
  const rules = {
    length: p.length >= 8,
    upper: /[A-Z]/.test(p),
    number: /[0-9]/.test(p),
    symbol: /[^A-Za-z0-9]/.test(p),
  };
  const score = Object.values(rules).filter(Boolean).length;
  return { score, rules };
}

/**
 * Validate a required non-empty text field.
 * @param {string} value
 * @param {string} label
 * @returns {string|null}
 */
export function validateRequired(value, label) {
  if (!String(value || '').trim()) return `${label} is required.`;
  return null;
}

/**
 * Validate manual time entry: end > start, not future date, no overlap with existing entries.
 * @param {{ date: string, startTime: string, endTime: string, id?: string }} candidate
 * @param {Array} existingEntries
 * @returns {{ valid: boolean, error: string|null, overlappingEntry: Object|null }}
 */
export function validateTimeEntry(candidate, existingEntries = []) {
  const { date, startTime, endTime, id } = candidate;
  if (!date || !startTime || !endTime) {
    return { valid: false, error: 'Date, start time, and end time are required.', overlappingEntry: null };
  }

  const today = toISODate();
  if (date > today) {
    return { valid: false, error: 'Date cannot be in the future.', overlappingEntry: null };
  }

  if (endTime <= startTime) {
    return { valid: false, error: 'End time must be after start time.', overlappingEntry: null };
  }

  const overlap = existingEntries.find((e) => {
    if (id && e.id === id) return false;
    if (e.date !== date) return false;
    return startTime < e.endTime && endTime > e.startTime;
  });

  if (overlap) {
    return {
      valid: false,
      error: `Overlaps with "${overlap.task}" (${overlap.startTime}–${overlap.endTime}).`,
      overlappingEntry: overlap,
    };
  }

  return { valid: true, error: null, overlappingEntry: null };
}
