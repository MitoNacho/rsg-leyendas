import test from 'node:test';
import assert from 'node:assert/strict';
import {
  METRICS,
  SportingHigherLower,
  metricValue,
  mulberry32,
  pairKey,
} from '../../js/engine.js';

const PLAYERS = [
  { id: 'a', displayName: 'A', matches: 100, goals: 40, seasons: 5 },
  { id: 'b', displayName: 'B', matches: 80, goals: 60, seasons: 4 },
  { id: 'c', displayName: 'C', matches: 120, goals: 10, seasons: 8 },
  { id: 'd', displayName: 'D', matches: 60, goals: 30, seasons: 3 },
  { id: 'e', displayName: 'E', matches: 90, goals: 50, seasons: 6 },
];

function newGame(options = {}) {
  return new SportingHigherLower(PLAYERS, { seed: 12345, ...options });
}

test('pairKey no depende del orden', () => {
  assert.equal(pairKey('a', 'b'), pairKey('b', 'a'));
  assert.notEqual(pairKey('a', 'b'), pairKey('a', 'c'));
});

test('metricValue valida enteros no negativos', () => {
  assert.equal(metricValue({ goals: 10 }, 'goals'), 10);
  assert.equal(metricValue({ goals: 0 }, 'goals'), 0);
  assert.equal(metricValue({ goals: -1 }, 'goals'), null);
  assert.equal(metricValue({ goals: 1.5 }, 'goals'), null);
  assert.equal(metricValue({}, 'goals'), null);
  assert.equal(metricValue(null, 'goals'), null);
});

test('mulberry32 es determinista', () => {
  const a = mulberry32(99);
  const b = mulberry32(99);
  for (let i = 0; i < 20; i += 1) assert.equal(a(), b());
});

test('start elige jugadores distintos y estado limpio', () => {
  const game = newGame();
  const view = game.start();
  assert.equal(view.status, 'playing');
  assert.equal(view.score, 0);
  assert.equal(view.round, 0);
  assert.equal(view.canGuess, true);
  assert.notEqual(view.current.id, view.next.id);
  assert.ok(Number.isInteger(view.current.value));
  assert.equal(view.next.value, null, 'el valor del siguiente debe estar oculto');
});

test('acertar suma punto y racha', () => {
  const game = newGame();
  game.start();
  game.currentId = 'a'; // 40 goles
  game.nextId = 'b'; // 60 goles
  const view = game.guess('higher');
  assert.equal(view.revealed.outcome, 'correct');
  assert.equal(view.score, 1);
  assert.equal(view.streak, 1);
  assert.equal(view.bestStreak, 1);
  assert.equal(view.next.value, 60, 'al revelar se muestra el valor');
  assert.equal(view.status, 'revealed');
});

test('fallar termina la partida al avanzar', () => {
  const game = newGame();
  game.start();
  game.currentId = 'a'; // 40
  game.nextId = 'b'; // 60
  const revealed = game.guess('lower');
  assert.equal(revealed.revealed.outcome, 'wrong');
  assert.equal(revealed.streak, 0);
  const over = game.advance();
  assert.equal(over.status, 'gameover');
  assert.equal(over.isOver, true);
  assert.equal(over.score, 0);
});

test('empate no suma, mantiene racha y avanza', () => {
  const tiePlayers = [
    { id: 'x', displayName: 'X', matches: 10, goals: 5, seasons: 2 },
    { id: 'y', displayName: 'Y', matches: 10, goals: 10, seasons: 2 },
    { id: 'z', displayName: 'Z', matches: 10, goals: 10, seasons: 2 },
  ];
  const game = new SportingHigherLower(tiePlayers, { seed: 7 });
  game.start();
  game.currentId = 'y'; // 10
  game.nextId = 'z'; // 10
  const view = game.guess('lower');
  assert.equal(view.revealed.outcome, 'tie');
  assert.equal(view.score, 0);
  assert.equal(view.streak, 0);
  assert.equal(view.ties, 1);
  assert.equal(view.status, 'revealed');
  const next = game.advance();
  assert.equal(next.status, 'playing');
  assert.equal(next.current.id, 'z');
});

test('el empate conserva una racha previa', () => {
  const game = new SportingHigherLower(
    [
      { id: 'p', displayName: 'P', goals: 5, matches: 1, seasons: 1 },
      { id: 'q', displayName: 'Q', goals: 10, matches: 1, seasons: 1 },
      { id: 'r', displayName: 'R', goals: 10, matches: 1, seasons: 1 },
    ],
    { seed: 3 },
  );
  game.start();
  game.currentId = 'p';
  game.nextId = 'q';
  assert.equal(game.guess('higher').score, 1);
  game.advance();
  game.currentId = 'q';
  game.nextId = 'r';
  const tied = game.guess('higher');
  assert.equal(tied.revealed.outcome, 'tie');
  assert.equal(tied.score, 1);
  assert.equal(tied.streak, 1);
  assert.equal(tied.bestStreak, 1);
});

test('no repite pares de jugadores en una cadena larga', () => {
  const game = newGame({ seed: 2024 });
  game.start();
  const seen = new Set();
  for (let i = 0; i < 8; i += 1) {
    const current = game.byId.get(game.currentId);
    const next = game.byId.get(game.nextId);
    const key = pairKey(current.id, next.id);
    assert.equal(seen.has(key), false, `par repetido: ${key}`);
    seen.add(key);
    const direction =
      game.valueOf(next) >= game.valueOf(current) ? 'higher' : 'lower';
    game.guess(direction);
    game.advance();
    assert.equal(game.status, 'playing');
  }
  assert.equal(game.round, 8);
});

test('con pocos jugadores reinicia pares y sigue en modo infinito', () => {
  const game = new SportingHigherLower(
    [
      { id: 'a', displayName: 'A', goals: 1, matches: 1, seasons: 1 },
      { id: 'b', displayName: 'B', goals: 2, matches: 2, seasons: 2 },
    ],
    { seed: 1 },
  );
  game.start();
  // Elige el sentido correcto para no terminar.
  const direction =
    game.valueOf(game.byId.get(game.nextId)) >
    game.valueOf(game.byId.get(game.currentId))
      ? 'higher'
      : 'lower';
  game.guess(direction);
  game.advance();
  assert.equal(game.status, 'playing');
  assert.equal(game.pairsExhausted, true);
  assert.ok(game.usedPairs.size <= 1);
});

test('view oculta el valor del siguiente hasta revelar', () => {
  const game = newGame();
  game.start();
  assert.equal(game.view().next.value, null);
  game.currentId = 'a';
  game.nextId = 'b';
  const view = game.guess('higher');
  assert.equal(view.next.value, 60);
  assert.equal(view.current.value, 40);
});

test('serialización y restauración conservan la partida', () => {
  const game = newGame({ seed: 555 });
  game.start();
  game.currentId = 'a';
  game.nextId = 'b';
  game.guess('higher');
  const saved = JSON.parse(JSON.stringify(game.toJSON()));

  const restored = SportingHigherLower.fromJSON(PLAYERS, saved, { seed: 555 });
  assert.equal(restored.status, 'revealed');
  assert.equal(restored.score, 1);
  assert.equal(restored.currentId, 'a');
  assert.equal(restored.nextId, 'b');
  assert.equal(restored.revealed.outcome, 'correct');
  const advanced = restored.advance();
  assert.equal(advanced.status, 'playing');
  assert.equal(advanced.current.id, 'b');
});

test('fromJSON descarta partidas con ids inexistentes', () => {
  const restored = SportingHigherLower.fromJSON(
    PLAYERS,
    {
      version: 1,
      metric: 'goals',
      status: 'playing',
      currentId: 'fantasma',
      nextId: 'otro',
      score: 9,
      streak: 9,
      bestStreak: 9,
      usedPairs: [],
    },
    { seed: 1 },
  );
  assert.equal(restored.status, 'idle');
  assert.equal(restored.score, 0);
});

test('cambiar de métrica y empezar funciona', () => {
  const game = newGame();
  game.setMetric('matches');
  game.start();
  const view = game.view();
  assert.equal(view.metric, 'matches');
  assert.ok(view.current.value <= 120);
  assert.ok(METRICS.matches);
});
