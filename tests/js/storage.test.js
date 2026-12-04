import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STORAGE_KEY,
  defaultState,
  loadState,
  recordGame,
  resetStats,
  sanitizeState,
  saveGame,
  saveState,
} from '../../js/storage.js';

class MemoryStorage {
  constructor(initial = {}) {
    this.map = new Map(Object.entries(initial));
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
}

test('loadState devuelve el estado por defecto sin datos', () => {
  const state = loadState(new MemoryStorage());
  assert.deepEqual(state, defaultState());
});

test('loadState tolera JSON corrupto', () => {
  const storage = new MemoryStorage({ [STORAGE_KEY]: '{no es json' });
  assert.deepEqual(loadState(storage), defaultState());
});

test('saveState y loadState hacen round-trip', () => {
  const storage = new MemoryStorage();
  const state = defaultState();
  state.stats.bestScore = 12;
  state.settings.metric = 'matches';
  assert.equal(saveState(state, storage), true);
  const loaded = loadState(storage);
  assert.equal(loaded.stats.bestScore, 12);
  assert.equal(loaded.settings.metric, 'matches');
});

test('sanitizeState corrige tipos y métricas inválidas', () => {
  const clean = sanitizeState({
    stats: { gamesPlayed: -3, bestScore: 'x', bestStreak: 4.5 },
    settings: { metric: 'inventada' },
    savedGame: 'no',
  });
  assert.equal(clean.stats.gamesPlayed, 0);
  assert.equal(clean.stats.bestScore, 0);
  assert.equal(clean.stats.bestStreak, 0);
  assert.equal(clean.settings.metric, 'goals');
  assert.equal(clean.savedGame, null);
});

test('recordGame actualiza máximos y acumulados', () => {
  let state = defaultState();
  state = recordGame(state, {
    score: 4,
    bestStreak: 4,
    correctGuesses: 4,
    ties: 1,
  });
  state = recordGame(state, {
    score: 2,
    bestStreak: 2,
    correctGuesses: 2,
    ties: 0,
  });
  assert.equal(state.stats.gamesPlayed, 2);
  assert.equal(state.stats.bestScore, 4);
  assert.equal(state.stats.bestStreak, 4);
  assert.equal(state.stats.correctGuesses, 6);
  assert.equal(state.stats.ties, 1);
});

test('resetStats conserva ajustes y borra estadísticas', () => {
  let state = defaultState();
  state.settings.metric = 'seasons';
  state.stats.bestScore = 20;
  state = resetStats(state);
  assert.equal(state.stats.bestScore, 0);
  assert.equal(state.settings.metric, 'seasons');
});

test('saveGame y clearSavedGame gestionan la partida guardada', () => {
  let state = defaultState();
  state = saveGame(state, { metric: 'goals', score: 3 });
  assert.equal(state.savedGame.score, 3);
  state = saveGame(state, null);
  assert.equal(state.savedGame, null);
});

test('saveState no lanza si el almacenamiento falla', () => {
  const broken = {
    setItem() {
      throw new Error('cuota llena');
    },
  };
  assert.equal(saveState(defaultState(), broken), false);
});
