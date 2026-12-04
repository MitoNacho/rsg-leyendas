/**
 * Test de integración estático: comprueba que el HTML, los assets locales,
 * el dataset y el motor encajan entre sí. No necesita navegador ni servidor.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SportingHigherLower, pairKey } from '../../js/engine.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const HTML = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const APP_JS = readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');
const DATASET_PATH = path.join(ROOT, 'data', 'players.json');

test('index.html está en español y es responsive', () => {
  assert.match(HTML, /<html lang="es">/);
  assert.match(HTML, /name="viewport"/);
  assert.match(HTML, /<title>[^<]*(Leyendas|Sporting)[^<]*<\/title>/i);
  assert.match(HTML, /class="header-nav"/);
  assert.match(HTML, /class="header-menu"/);
});

test('no hay dependencias externas en CSS/JS de la partida', () => {
  assert.doesNotMatch(HTML, /<script[^>]+src="https?:\/\//i);
  assert.doesNotMatch(HTML, /<link[^>]+href="https?:\/\/(?!www\.bdfutbol\.com)/i);
  assert.match(HTML, /assets\/vendor\/bootstrap\.min\.css/);
  assert.doesNotMatch(HTML, /cdn\./i);
});

test('todos los assets locales referenciados existen', () => {
  const refs = new Set();
  for (const match of HTML.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    const value = match[1];
    if (/^(https?:|mailto:|data:)/i.test(value)) continue;
    refs.add(value);
  }
  refs.add('js/app.js');
  refs.add('js/engine.js');
  refs.add('js/storage.js');
  for (const ref of refs) {
    const clean = ref.replace(/^\.\//, '').split('?')[0];
    if (!clean || clean.endsWith('/')) continue;
    const full = path.join(ROOT, clean);
    assert.ok(existsSync(full), `asset inexistente: ${ref}`);
    assert.ok(statSync(full).isFile(), `no es un archivo: ${ref}`);
  }
});

test('los ids que usa app.js existen en index.html', () => {
  const block = APP_JS.match(/for \(const id of \[([\s\S]*?)\]\) \{/);
  assert.ok(block, 'no se encontró la lista de ids en app.js');
  const ids = [...block[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(ids.length > 40);
  for (const id of ids) {
    assert.ok(HTML.includes(`id="${id}"`), `falta id="${id}" en index.html`);
  }
});

test('el botón de continuar usa una partida guardada en LocalStorage', () => {
  assert.match(APP_JS, /loadState/);
  assert.match(APP_JS, /saveState/);
  assert.match(APP_JS, /saveGame/);
  assert.match(APP_JS, /recordGame/);
});

test('el dataset existe y cumple el esquema', () => {
  assert.ok(existsSync(DATASET_PATH), 'falta data/players.json; ejecuta scripts/build_dataset.py');
  const data = JSON.parse(readFileSync(DATASET_PATH, 'utf8'));
  assert.equal(data.schemaVersion, 1);
  assert.ok(Array.isArray(data.players));
  assert.ok(data.players.length >= 100, `solo ${data.players.length} jugadores`);
  assert.ok(data.source && data.source.name === 'BDFutbol');

  const ids = new Set();
  for (const player of data.players) {
    assert.ok(player.id && !ids.has(player.id), `id duplicado: ${player.id}`);
    ids.add(player.id);
    assert.ok(player.displayName && player.displayName.length > 0);
    assert.ok(Number.isInteger(player.matches) && player.matches > 0);
    assert.ok(player.goals === null || (Number.isInteger(player.goals) && player.goals >= 0));
    assert.ok(player.seasons === null || (Number.isInteger(player.seasons) && player.seasons >= 0));
    assert.ok(['verified', 'partial'].includes(player.verification));
    assert.match(player.sourceUrl, /^https:\/\/www\.bdfutbol\.com\/es\/j\/j\d+\.html\?p=stats$/);
  }
});

test('anclaje histórico: Quini suma 272 goles y 521 partidos con el Sporting', () => {
  const data = JSON.parse(readFileSync(DATASET_PATH, 'utf8'));
  const quini = data.players.find((p) => p.id === '3268');
  assert.ok(quini, 'Quini debe estar en el dataset');
  assert.equal(quini.displayName, 'Quini');
  assert.equal(quini.goals, 272);
  assert.equal(quini.matches, 521);
  assert.equal(quini.seasons, 15);
});

test('el motor aguanta 300 rondas seguidas con las tres métricas', () => {
  const data = JSON.parse(readFileSync(DATASET_PATH, 'utf8'));
  for (const metric of ['goals', 'matches', 'seasons']) {
    const game = new SportingHigherLower(data.players, { metric, seed: 4242 });
    game.start();
    const seen = new Set();
    for (let i = 0; i < 300; i += 1) {
      const current = game.byId.get(game.currentId);
      const next = game.byId.get(game.nextId);
      assert.notEqual(current.id, next.id);
      const key = pairKey(current.id, next.id);
      assert.equal(seen.has(key), false, `par repetido en ${metric}: ${key}`);
      seen.add(key);
      const currentValue = game.valueOf(current);
      const nextValue = game.valueOf(next);
      const direction = nextValue >= currentValue ? 'higher' : 'lower';
      game.guess(direction);
      game.advance();
      assert.equal(game.status, 'playing');
    }
    assert.equal(game.round, 300);
    assert.ok(game.score > 0, 'debería haber acertado al menos una vez');
  }
});
