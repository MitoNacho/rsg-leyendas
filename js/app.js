/**
 * Sporting Higher or Lower · capa de interfaz.
 *
 * Carga el dataset estático, conecta el motor (`engine.js`) con el DOM y
 * persiste estadísticas/partida en LocalStorage (`storage.js`).
 * Sin llamadas de red durante la partida: el JSON se carga una sola vez.
 */

import { METRICS, SportingHigherLower } from './engine.js';
import {
  clearSavedGame,
  loadState,
  recordGame,
  resetStats,
  saveGame,
  saveState,
} from './storage.js';

const SCREENS = ['loading', 'error', 'start', 'game', 'gameover'];

const app = {
  data: null,
  players: [],
  game: null,
  storage: loadState(),
  screen: 'loading',
};

const el = {};

function cacheElements() {
  for (const id of [
    'loading-screen',
    'error-screen',
    'error-message',
    'start-screen',
    'game-screen',
    'gameover-screen',
    'hero-title',
    'start-btn',
    'continue-btn',
    'continue-score',
    'dataset-note',
    'dataset-detail',
    'footer-updated',
    'mini-best',
    'mini-streak',
    'mini-games',
    'hud-score',
    'hud-streak',
    'hud-round',
    'hud-best',
    'restart-btn',
    'metric-chip',
    'current-avatar',
    'current-name',
    'current-fullname',
    'current-meta',
    'current-value',
    'current-label',
    'current-source',
    'next-card',
    'next-avatar',
    'next-name',
    'next-fullname',
    'next-meta',
    'next-value',
    'next-label',
    'next-source',
    'reveal-badge',
    'guess-panel',
    'guess-question',
    'question-metric',
    'guess-higher',
    'guess-lower',
    'result-panel',
    'result-banner',
    'result-detail',
    'next-btn',
    'live-region',
    'gameover-title',
    'gameover-message',
    'final-score',
    'final-streak',
    'final-rounds',
    'final-best',
    'play-again-btn',
    'home-btn',
    'share-btn',
    'share-feedback',
    'stat-games',
    'stat-best',
    'stat-streak',
    'stat-correct',
    'stat-ties',
    'reset-stats-btn',
  ]) {
    el[id] = document.getElementById(id);
  }
}

/* ------------------------------ utilidades ------------------------------ */

function currentMetric() {
  const checked = document.querySelector('input[name="metric"]:checked');
  return checked && METRICS[checked.value] ? checked.value : 'goals';
}

function formatNumber(value) {
  return new Intl.NumberFormat('es-ES').format(value ?? 0);
}

function formatDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function initials(name) {
  const cleaned = String(name || '?')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function showScreen(name) {
  app.screen = name;
  for (const key of SCREENS) {
    const node = el[`${key}-screen`];
    if (node) node.hidden = key !== name;
  }
}

function focusElement(node) {
  if (!node) return;
  try {
    node.focus({ preventScroll: false });
  } catch {
    /* ignore */
  }
}

function openDialog(id) {
  const dialog = document.getElementById(id);
  if (!dialog) return;
  const headerMenu = document.getElementById('header-menu');
  if (headerMenu?.open) {
    headerMenu.open = false;
    headerMenu.querySelector('summary')?.focus();
  }
  if (id === 'stats-dialog') renderStats();
  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

function closeDialog(dialog) {
  if (!dialog) return;
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

/* ------------------------------ arranque ------------------------------ */

async function init() {
  cacheElements();
  bindEvents();

  try {
    await loadDataset();
  } catch (error) {
    console.error('No se pudo cargar el dataset', error);
    el['error-message'].textContent =
      error instanceof Error ? error.message : 'Error desconocido al cargar los datos.';
    showScreen('error');
    return;
  }

  applyStoredSettings();
  updateMiniStats();
  updateDatasetNotes();
  updateContinueButton();
  renderStats();
  showScreen('start');
}

async function loadDataset() {
  let response;
  try {
    response = await fetch('data/players.json', { cache: 'no-cache' });
  } catch {
    throw new Error(
      'No se pudo leer data/players.json. Sirve la carpeta por HTTP (por ejemplo, "python -m http.server 8000"); abrir index.html con file:// no permite cargar datos.',
    );
  }
  if (!response.ok) {
    throw new Error(`El servidor respondió ${response.status} al cargar data/players.json.`);
  }
  const data = await response.json();
  if (!data || !Array.isArray(data.players) || data.players.length < 2) {
    throw new Error('El dataset no contiene suficientes jugadores.');
  }
  app.data = data;
  app.players = data.players.filter(
    (player) =>
      player &&
      player.id !== undefined &&
      player.id !== null &&
      (Number.isInteger(player.goals) ||
        Number.isInteger(player.matches) ||
        Number.isInteger(player.seasons)),
  );
  if (app.players.length < 2) {
    throw new Error('No hay jugadores con estadísticas válidas en el dataset.');
  }
}

/* ------------------------------ eventos ------------------------------ */

function bindEvents() {
  el['start-btn'].addEventListener('click', () => {
    startNewGame(currentMetric());
  });

  el['continue-btn'].addEventListener('click', () => {
    resumeSavedGame();
  });

  for (const button of document.querySelectorAll('[data-open-dialog]')) {
    button.addEventListener('click', () => openDialog(button.dataset.openDialog));
  }

  const headerMenu = document.getElementById('header-menu');
  if (headerMenu) {
    document.addEventListener('click', (event) => {
      if (headerMenu.open && !headerMenu.contains(event.target)) {
        headerMenu.open = false;
      }
    });
    headerMenu.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && headerMenu.open) {
        headerMenu.open = false;
        headerMenu.querySelector('summary')?.focus();
      }
    });
  }
  for (const button of document.querySelectorAll('[data-close-dialog]')) {
    button.addEventListener('click', () => closeDialog(button.closest('dialog')));
  }
  for (const dialog of document.querySelectorAll('dialog.app-dialog')) {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) closeDialog(dialog);
    });
  }

  for (const radio of document.querySelectorAll('input[name="metric"]')) {
    radio.addEventListener('change', () => {
      if (!METRICS[radio.value]) return;
      app.storage = { ...app.storage, settings: { metric: radio.value } };
      saveState(app.storage);
    });
  }

  el['guess-higher'].addEventListener('click', () => makeGuess('higher'));
  el['guess-lower'].addEventListener('click', () => makeGuess('lower'));
  el['next-btn'].addEventListener('click', () => advanceGame());
  el['restart-btn'].addEventListener('click', restartGame);
  el['play-again-btn'].addEventListener('click', () => {
    const metric = app.game?.metric ?? currentMetric();
    startNewGame(metric);
  });
  el['home-btn'].addEventListener('click', () => goHome());
  el['share-btn'].addEventListener('click', shareResult);
  el['reset-stats-btn'].addEventListener('click', () => {
    if (!window.confirm('¿Seguro que quieres borrar todas tus estadísticas? Esta acción no se puede deshacer.')) {
      return;
    }
    app.storage = resetStats(app.storage);
    saveState(app.storage);
    updateMiniStats();
    renderStats();
  });

  document.addEventListener('keydown', (event) => {
    if (app.screen !== 'game' || !app.game) return;
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.querySelector('dialog[open]')) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      makeGuess('higher');
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      makeGuess('lower');
    }
  });
}

/* ------------------------------ configuración ------------------------------ */

function applyStoredSettings() {
  const metric = METRICS[app.storage.settings.metric]
    ? app.storage.settings.metric
    : 'goals';
  const radio = document.querySelector(`input[name="metric"][value="${metric}"]`);
  if (radio) radio.checked = true;
}

function updateDatasetNotes() {
  const totals = app.data?.totals ?? {};
  const count = totals.players ?? app.players.length;
  const date = formatDate(app.data?.generatedAt);
  const source = app.data?.source?.name ?? 'BDFutbol';

  el['dataset-note'].textContent = `${formatNumber(count)} futbolistas · todas las competiciones oficiales · Fuente: ${source}`;
  el['dataset-detail'].textContent = date
    ? `Actualizado el ${date}. Cifras agregadas de liga, copa y competiciones europeas.`
    : 'Cifras agregadas de liga, copa y competiciones europeas.';
  if (el['footer-updated']) {
    el['footer-updated'].textContent = date ? `Última actualización: ${date}.` : '';
  }
}

function updateMiniStats() {
  const stats = app.storage.stats;
  el['mini-best'].textContent = formatNumber(stats.bestScore);
  el['mini-streak'].textContent = formatNumber(stats.bestStreak);
  el['mini-games'].textContent = formatNumber(stats.gamesPlayed);
}

function updateContinueButton() {
  const saved = app.storage.savedGame;
  const resumable =
    saved &&
    (saved.status === 'playing' || saved.status === 'revealed') &&
    Number.isInteger(saved.score);
  el['continue-btn'].hidden = !resumable;
  if (resumable) {
    const metric = METRICS[saved.metric] ?? METRICS.goals;
    el['continue-btn'].firstChild.textContent = `Continuar partida · ${metric.label} `;
    el['continue-score'].textContent = formatNumber(saved.score);
  }
}

/* ------------------------------ partida ------------------------------ */

function startNewGame(metric) {
  try {
    const game = new SportingHigherLower(app.players, { metric });
    game.start();
    app.game = game;
    persistCurrentGame();
    updateContinueButton();
    showScreen('game');
    renderGame(game.view());
    focusElement(el['guess-higher']);
  } catch (error) {
    console.error(error);
    window.alert(error instanceof Error ? error.message : 'No se pudo empezar la partida.');
  }
}

function resumeSavedGame() {
  const saved = app.storage.savedGame;
  if (!saved) {
    updateContinueButton();
    return;
  }
  try {
    const game = SportingHigherLower.fromJSON(app.players, saved, {
      metric: saved.metric,
    });
    if (game.status === 'idle' || game.status === 'gameover') {
      app.storage = clearSavedGame(app.storage);
      saveState(app.storage);
      updateContinueButton();
      startNewGame(METRICS[saved.metric] ? saved.metric : 'goals');
      return;
    }
    app.game = game;
    const radio = document.querySelector(`input[name="metric"][value="${game.metric}"]`);
    if (radio) radio.checked = true;
    showScreen('game');
    renderGame(game.view());
    focusElement(game.status === 'revealed' ? el['next-btn'] : el['guess-higher']);
  } catch (error) {
    console.error(error);
    app.storage = clearSavedGame(app.storage);
    saveState(app.storage);
    updateContinueButton();
    window.alert('La partida guardada ya no es válida. Se empezará una nueva.');
    startNewGame(app.storage.settings.metric);
  }
}

function persistCurrentGame() {
  if (!app.game) return;
  app.storage = saveGame(app.storage, app.game.toJSON());
  saveState(app.storage);
}

function makeGuess(direction) {
  if (!app.game || app.game.status !== 'playing') return;
  let view;
  try {
    view = app.game.guess(direction);
  } catch (error) {
    console.error(error);
    return;
  }
  persistCurrentGame();
  renderGame(view);
  focusElement(el['next-btn']);
}

function advanceGame() {
  if (!app.game) return;
  let view;
  try {
    view = app.game.advance();
  } catch (error) {
    console.error(error);
    return;
  }
  if (view.status === 'gameover') {
    finishGame(view);
  } else {
    persistCurrentGame();
    renderGame(view);
    focusElement(el['guess-higher']);
  }
}

function finishGame(view) {
  app.storage = recordGame(app.storage, {
    score: view.score,
    bestStreak: view.bestStreak,
    correctGuesses: view.correctGuesses,
    ties: view.ties,
  });
  saveState(app.storage);
  updateMiniStats();
  updateContinueButton();
  renderStats();
  renderGameOver(view);
  showScreen('gameover');
  focusElement(el['play-again-btn']);
}

function restartGame() {
  if (!app.game) return;
  if (
    app.game.score > 0 &&
    !window.confirm('¿Reiniciar la partida? Perderás los puntos y la racha actuales.')
  ) {
    return;
  }
  startNewGame(app.game.metric);
}

function goHome() {
  if (app.game && (app.game.status === 'playing' || app.game.status === 'revealed')) {
    persistCurrentGame();
  }
  updateContinueButton();
  showScreen('start');
  focusElement(el['start-btn']);
}

/* ------------------------------ render ------------------------------ */

function renderGame(view) {
  const metric = METRICS[view.metric] ?? METRICS.goals;
  const current = view.current;
  const next = view.next;
  const revealed = view.revealed;

  el['hud-score'].textContent = formatNumber(view.score);
  el['hud-streak'].textContent = formatNumber(view.streak);
  el['hud-round'].textContent = formatNumber(view.round + 1);
  el['hud-best'].textContent = formatNumber(view.bestStreak);
  el['metric-chip'].textContent =
    metric.key === 'seasons'
      ? 'Temporadas · primer equipo'
      : `${metric.label} oficiales · todas las competiciones`;
  el['question-metric'].textContent = metric.plural;

  renderCard('current', current, view.current?.value, metric, true);
  renderCard('next', next, revealed ? revealed.nextValue : null, metric, Boolean(revealed));

  const nextCard = el['next-card'];
  nextCard.classList.remove(
    'player-card--revealed',
    'player-card--correct',
    'player-card--wrong',
    'player-card--tie',
  );

  if (revealed) {
    nextCard.classList.add('player-card--revealed');
    nextCard.classList.add(`player-card--${revealed.outcome}`);
    el['guess-panel'].hidden = true;
    el['result-panel'].hidden = false;

    const badge = el['reveal-badge'];
    badge.hidden = false;
    badge.dataset.outcome = revealed.outcome;
    if (revealed.outcome === 'tie') {
      badge.textContent = '＝ Empate';
    } else if (revealed.outcome === 'correct') {
      badge.textContent = revealed.direction === 'higher' ? '▲ Más alto · acierto' : '▼ Más bajo · acierto';
    } else {
      badge.textContent = revealed.direction === 'higher' ? '▲ Más alto · fallo' : '▼ Más bajo · fallo';
    }

    const banner = el['result-banner'];
    banner.dataset.outcome = revealed.outcome;
    if (revealed.outcome === 'correct') {
      banner.textContent = '¡Correcto!';
    } else if (revealed.outcome === 'tie') {
      banner.textContent = 'Empate';
    } else {
      banner.textContent = '¡Fallaste!';
    }

    const currentName = current?.displayName ?? 'El jugador actual';
    const nextName = next?.displayName ?? 'el siguiente';
    if (revealed.outcome === 'tie') {
      el['result-detail'].textContent = `${currentName} y ${nextName} suman ${formatNumber(revealed.currentValue)} ${metric.plural}. No hay puntos, pero la racha se mantiene.`;
    } else {
      el['result-detail'].textContent = `${currentName}: ${formatNumber(revealed.currentValue)} ${metric.plural}. ${nextName}: ${formatNumber(revealed.nextValue)} ${metric.plural}.`;
    }

    el['next-btn'].textContent =
      revealed.outcome === 'wrong' ? 'Ver resultado final' : 'Siguiente jugador';

    const announcement =
      revealed.outcome === 'tie'
        ? `Empate a ${revealed.currentValue} ${metric.plural}. La racha se mantiene.`
        : `${revealed.outcome === 'correct' ? 'Correcto' : 'Fallaste'}. ${nextName} tiene ${revealed.nextValue} ${metric.plural}, frente a ${revealed.currentValue} de ${currentName}.`;
    el['live-region'].textContent = announcement;
  } else {
    el['guess-panel'].hidden = false;
    el['result-panel'].hidden = true;
    el['reveal-badge'].hidden = true;
    el['reveal-badge'].textContent = '';
    el['result-banner'].textContent = '';
    el['result-banner'].removeAttribute('data-outcome');
    el['result-detail'].textContent = '';
    el['next-btn'].textContent = 'Siguiente jugador';
    el['live-region'].textContent = `Turno de ${next?.displayName ?? 'el siguiente jugador'}. ¿Más alto o más bajo que ${current?.displayName ?? 'el actual'}?`;
  }
}

function renderCard(prefix, player, value, metric, showSource = true) {
  if (!player) return;
  el[`${prefix}-avatar`].textContent = initials(player.displayName);
  el[`${prefix}-name`].textContent = player.displayName;
  const fullname = player.name && player.name !== player.displayName ? player.name : '';
  el[`${prefix}-fullname`].textContent = fullname || '\u00a0';
  el[`${prefix}-value`].textContent = value === null || value === undefined ? '?' : formatNumber(value);
  el[`${prefix}-label`].textContent = metric.plural;

  if (player.seasons && metric.key !== 'seasons') {
    el[`${prefix}-meta`].textContent = `${formatNumber(player.seasons)} ${
      player.seasons === 1 ? 'temporada' : 'temporadas'
    } con el primer equipo`;
  } else {
    el[`${prefix}-meta`].textContent = 'Real Sporting de Gijón · primer equipo';
  }

  const link = el[`${prefix}-source`];
  if (player.sourceUrl && showSource) {
    link.href = player.sourceUrl;
    link.hidden = false;
  } else {
    link.hidden = true;
    link.removeAttribute('href');
  }
}

function renderGameOver(view) {
  const best = app.storage.stats.bestScore;
  el['final-score'].textContent = formatNumber(view.score);
  el['final-streak'].textContent = formatNumber(view.bestStreak);
  el['final-rounds'].textContent = formatNumber(view.round);
  el['final-best'].textContent = formatNumber(best);

  let title = '¡Buen intento!';
  if (view.score === 0) title = 'Se acabó pronto';
  else if (view.score >= 10) title = '¡Modo leyenda!';
  else if (view.score >= 6) title = '¡Crack del Sporting!';
  else if (view.score >= 3) title = '¡Buen ojo!';
  el['gameover-title'].textContent = title;

  el['gameover-message'].textContent =
    view.score === 0
      ? 'La primera ronda es la más difícil. Prueba otra estadística y vuelve a intentarlo.'
      : `Encadenaste ${view.score} ${view.score === 1 ? 'acierto' : 'aciertos'} y una mejor racha de ${view.bestStreak}. ${
          view.score >= best ? '¡Has igualado o superado tu récord personal!' : `Tu récord sigue en ${best}.`
        }`;

  el['share-feedback'].textContent = '';
  el['share-btn'].dataset.metric = view.metric;
  el['share-btn'].dataset.score = String(view.score);
  el['share-btn'].dataset.streak = String(view.bestStreak);
}

function renderStats() {
  const stats = app.storage.stats;
  el['stat-games'].textContent = formatNumber(stats.gamesPlayed);
  el['stat-best'].textContent = formatNumber(stats.bestScore);
  el['stat-streak'].textContent = formatNumber(stats.bestStreak);
  el['stat-correct'].textContent = formatNumber(stats.correctGuesses);
  el['stat-ties'].textContent = formatNumber(stats.ties);
}

/* ------------------------------ compartir ------------------------------ */

async function shareResult() {
  const button = el['share-btn'];
  const score = button.dataset.score ?? '0';
  const streak = button.dataset.streak ?? '0';
  const metricKey = button.dataset.metric ?? 'goals';
  const metric = METRICS[metricKey] ?? METRICS.goals;
  const url = `${window.location.origin}${window.location.pathname}`;
  const text = `Sporting Higher or Lower ⚽\n${score} aciertos y ${streak} de mejor racha (${metric.label}).\n${url}`;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
    el['share-feedback'].textContent = 'Resultado copiado al portapapeles.';
  } catch {
    el['share-feedback'].textContent = 'No se pudo copiar automáticamente. Puedes compartir la página manualmente.';
  }
}

init();
