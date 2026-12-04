/**
 * Safe localStorage wrapper with JSON serialization and corruption recovery.
 */

const PREFIX = 'cadence_';

/**
 * Read and parse a JSON value from localStorage.
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {T}
 */
export function getStore(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`[storage] Failed reading "${key}", returning fallback.`, err);
    return fallback;
  }
}

/**
 * Serialize and save a value to localStorage.
 * @param {string} key
 * @param {*} value
 * @returns {boolean}
 */
export function setStore(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error(`[storage] Failed writing "${key}".`, err);
    return false;
  }
}

/**
 * Remove a key from localStorage.
 * @param {string} key
 */
export function removeStore(key) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch (err) {
    console.warn(`[storage] Failed removing "${key}".`, err);
  }
}

/**
 * Clear all Cadence keys from localStorage.
 */
export function clearAllStore() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch (err) {
    console.error('[storage] Failed clearing store.', err);
  }
}
