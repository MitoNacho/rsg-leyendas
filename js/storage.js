/**
 * Persistencia en LocalStorage para Sporting Higher or Lower.
 *
 * - Clave versionada para poder migrar sin romper partidas antiguas.
 * - Tolerante a JSON corrupto, almacenamiento deshabilitado o cuota llena.
 * - No depende del DOM: recibe el objeto `storage` (por defecto localStorage).
 */

export const STORAGE_KEY = 'sporting-higher-lower:v1';
export const STATE_VERSION = 1;

export function defaultState() {
  return {
    version: STATE_VERSION,
    stats: {
      gamesPlayed: 0,
      bestScore: 0,
      bestStreak: 0,
      correctGuesses: 0,
      ties: 0,
    },
    settings: {
      metric: 'goals',
    },
    savedGame: null,
  };
}

function safeInt(value, fallback = 0) {
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

/** Sanea cualquier objeto leído para que la app nunca reciba tipos raros. */
export function sanitizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;

  const stats = raw.stats && typeof raw.stats === 'object' ? raw.stats : {};
  const settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};

  const metric = ['goals', 'matches', 'seasons'].includes(settings.metric)
    ? settings.metric
    : base.settings.metric;

  return {
    version: STATE_VERSION,
    stats: {
      gamesPlayed: safeInt(stats.gamesPlayed),
      bestScore: safeInt(stats.bestScore),
      bestStreak: safeInt(stats.bestStreak),
      correctGuesses: safeInt(stats.correctGuesses),
      ties: safeInt(stats.ties),
    },
    settings: { metric },
    savedGame:
      raw.savedGame && typeof raw.savedGame === 'object' ? raw.savedGame : null,
  };
}

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Lee y sanea el estado. Nunca lanza. */
export function loadState(storage) {
  const store = resolveStorage(storage);
  if (!store) return defaultState();
  let raw;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return defaultState();
  }
  if (!raw) return defaultState();
  try {
    return sanitizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

/** Guarda el estado. Devuelve false si no se pudo (modo privado, cuota…). */
export function saveState(state, storage) {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Aplica el resultado de una partida terminada a las estadísticas globales. */
export function recordGame(state, result) {
  const next = sanitizeState(state);
  const score = safeInt(result?.score);
  const bestStreak = safeInt(result?.bestStreak);
  const correct = safeInt(result?.correctGuesses);
  const ties = safeInt(result?.ties);
  next.stats.gamesPlayed += 1;
  next.stats.bestScore = Math.max(next.stats.bestScore, score);
  next.stats.bestStreak = Math.max(next.stats.bestStreak, bestStreak);
  next.stats.correctGuesses += correct;
  next.stats.ties += ties;
  next.savedGame = null;
  return next;
}

/** Borra solo las estadísticas, conservando ajustes. */
export function resetStats(state) {
  const next = sanitizeState(state);
  next.stats = defaultState().stats;
  return next;
}

/** Guarda la partida en curso dentro del estado. */
export function saveGame(state, gameJson) {
  const next = sanitizeState(state);
  next.savedGame = gameJson ?? null;
  return next;
}

/** Elimina la partida guardada (p. ej. al empezar una nueva). */
export function clearSavedGame(state) {
  const next = sanitizeState(state);
  next.savedGame = null;
  return next;
}
