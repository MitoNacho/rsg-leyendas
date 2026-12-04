/**
 * Motor de juego de "Sporting Higher or Lower".
 *
 * Diseñado para funcionar igual en el navegador y en Node (tests). No depende
 * del DOM, de la red ni de Bootstrap. Toda la aleatoriedad pasa por un RNG
 * inyectable para que las partidas puedan reproducirse en los tests.
 *
 * Reglas (modo clásico infinito):
 *  - Se muestra un jugador y el valor de una métrica (goles, partidos o
 *    temporadas) conseguido con el primer equipo del Real Sporting.
 *  - El jugador adivina si el siguiente futbolista tendrá un valor MÁS ALTO o
 *    MÁS BAJO.
 *  - Acierto: +1 punto y la racha sube. El siguiente pasa a ser el actual.
 *  - Fallo: fin de la partida. El siguiente pasa a ser el actual (se revela).
 *  - Empate: no suma ni resta y la racha se mantiene; se avanza de ronda.
 *  - Nunca se repite un par de jugadores (en ningún orden) mientras queden
 *    pares disponibles. Si se agotan, se reinicia el registro de pares para
 *    que la partida pueda continuar indefinidamente.
 */

export const METRICS = Object.freeze({
  goals: Object.freeze({
    key: 'goals',
    label: 'Goles',
    singular: 'gol',
    plural: 'goles',
    description: 'Goles oficiales con el primer equipo en todas las competiciones.',
  }),
  matches: Object.freeze({
    key: 'matches',
    label: 'Partidos',
    singular: 'partido',
    plural: 'partidos',
    description: 'Partidos oficiales con el primer equipo en todas las competiciones.',
  }),
  seasons: Object.freeze({
    key: 'seasons',
    label: 'Temporadas',
    singular: 'temporada',
    plural: 'temporadas',
    description: 'Temporadas disputadas con el primer equipo.',
  }),
});

export const METRIC_KEYS = Object.freeze(Object.keys(METRICS));

/** RNG determinista (mulberry32). Devuelve un número en [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clave estable para un par no ordenado de ids. */
export function pairKey(a, b) {
  const x = String(a);
  const y = String(b);
  return x < y ? `${x}|${y}` : `${y}|${x}`;
}

/** Devuelve el valor numérico de una métrica, o null si no es válido. */
export function metricValue(player, metric) {
  if (!player || !Object.prototype.hasOwnProperty.call(player, metric)) return null;
  const value = player[metric];
  return Number.isInteger(value) && value >= 0 ? value : null;
}

function displayNameOf(player) {
  return player.displayName || player.nickname || player.name || String(player.id);
}

function publicPlayer(player) {
  if (!player) return null;
  return {
    id: String(player.id),
    displayName: displayNameOf(player),
    name: player.name || null,
    nickname: player.nickname || null,
    seasons: Number.isInteger(player.seasons) ? player.seasons : null,
    sourceUrl: player.sourceUrl || null,
  };
}

export class SportingHigherLower {
  /**
   * @param {Array<Record<string, any>>} players
   * @param {{ metric?: string, rng?: () => number, seed?: number }} [options]
   */
  constructor(players, options = {}) {
    if (!Array.isArray(players)) {
      throw new TypeError('players debe ser un array de jugadores');
    }
    this.players = players
      .filter((p) => p && p.id !== undefined && p.id !== null)
      .map((p) => ({ ...p, id: String(p.id) }));
    this.byId = new Map(this.players.map((p) => [p.id, p]));
    if (this.players.length < 2) {
      throw new Error('Se necesitan al menos 2 jugadores para jugar');
    }
    this.rng =
      typeof options.rng === 'function'
        ? options.rng
        : mulberry32(options.seed ?? (Date.now() >>> 0));
    const initialMetric = METRICS[options.metric] ? options.metric : 'goals';
    this.reset(initialMetric);
  }

  /** Reinicia marcadores y estado, respetando el RNG actual. */
  reset(metric = this.metric) {
    this.metric = METRICS[metric] ? metric : 'goals';
    this.status = 'idle';
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.correctGuesses = 0;
    this.ties = 0;
    this.round = 0;
    this.currentId = null;
    this.nextId = null;
    this.usedPairs = new Set();
    this.revealed = null;
    this.pairsExhausted = false;
    return this;
  }

  setMetric(metric) {
    if (!METRICS[metric]) throw new Error(`Métrica desconocida: ${metric}`);
    this.metric = metric;
    return this;
  }

  /** Lista de jugadores con un valor válido para la métrica actual. */
  eligiblePlayers() {
    return this.players.filter((p) => metricValue(p, this.metric) !== null);
  }

  valueOf(player) {
    return metricValue(player, this.metric);
  }

  _pick(list) {
    if (!list.length) throw new Error('No hay candidatos disponibles');
    const index = Math.floor(this.rng() * list.length);
    return list[Math.min(index, list.length - 1)];
  }

  _drawNext(pool) {
    const current = this.byId.get(this.currentId);
    let candidates = pool.filter(
      (p) => p.id !== current.id && !this.usedPairs.has(pairKey(current.id, p.id)),
    );

    if (!candidates.length) {
      // El jugador actual ya ha jugado contra todos. Buscamos otro actual con
      // al menos un rival sin repetir; si no existe, reiniciamos los pares.
      const altCurrents = pool.filter((p) =>
        pool.some(
          (q) => q.id !== p.id && !this.usedPairs.has(pairKey(p.id, q.id)),
        ),
      );
      if (altCurrents.length) {
        this.currentId = this._pick(altCurrents).id;
        const newCurrent = this.byId.get(this.currentId);
        candidates = pool.filter(
          (p) =>
            p.id !== newCurrent.id &&
            !this.usedPairs.has(pairKey(newCurrent.id, p.id)),
        );
      } else {
        this.pairsExhausted = true;
        this.usedPairs.clear();
        candidates = pool.filter((p) => p.id !== this.currentId);
      }
    }

    if (!candidates.length) {
      throw new Error('No se pudo encontrar un rival válido');
    }
    this.nextId = this._pick(candidates).id;
  }

  /**
   * Comienza una partida nueva.
   * @returns {ReturnType<SportingHigherLower['view']>}
   */
  start() {
    const pool = this.eligiblePlayers();
    if (pool.length < 2) {
      throw new Error('No hay suficientes jugadores con datos para esta métrica');
    }
    this.status = 'playing';
    this.score = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.correctGuesses = 0;
    this.ties = 0;
    this.round = 0;
    this.usedPairs = new Set();
    this.revealed = null;
    this.pairsExhausted = false;
    this.currentId = this._pick(pool).id;
    this._drawNext(pool);
    return this.view();
  }

  /**
   * Registra una apuesta.
   * @param {'higher'|'lower'} direction
   */
  guess(direction) {
    if (this.status !== 'playing') {
      throw new Error('La partida no está en curso');
    }
    if (direction !== 'higher' && direction !== 'lower') {
      throw new Error(`Dirección inválida: ${direction}`);
    }
    const current = this.byId.get(this.currentId);
    const next = this.byId.get(this.nextId);
    const currentValue = this.valueOf(current);
    const nextValue = this.valueOf(next);

    if (currentValue === null || nextValue === null) {
      throw new Error('El jugador no tiene un valor válido para esta métrica');
    }

    let outcome;
    if (nextValue === currentValue) {
      outcome = 'tie';
    } else if (
      (direction === 'higher' && nextValue > currentValue) ||
      (direction === 'lower' && nextValue < currentValue)
    ) {
      outcome = 'correct';
    } else {
      outcome = 'wrong';
    }

    this.usedPairs.add(pairKey(current.id, next.id));
    this.round += 1;

    if (outcome === 'correct') {
      this.score += 1;
      this.correctGuesses += 1;
      this.streak += 1;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
    } else if (outcome === 'tie') {
      // Empate técnico: no suma, no rompe la racha.
      this.ties += 1;
    } else {
      this.streak = 0;
    }

    this.revealed = {
      direction,
      outcome,
      currentValue,
      nextValue,
      currentId: current.id,
      nextId: next.id,
      metric: this.metric,
    };
    this.status = 'revealed';
    return this.view();
  }

  /**
   * Tras una revelación: avanza de ronda o termina la partida.
   * @returns {ReturnType<SportingHigherLower['view']>}
   */
  advance() {
    if (this.status !== 'revealed' || !this.revealed) {
      throw new Error('No hay una jugada que avanzar');
    }
    if (this.revealed.outcome === 'wrong') {
      this.status = 'gameover';
      return this.view();
    }
    this.currentId = this.nextId;
    this.revealed = null;
    this.status = 'playing';
    const pool = this.eligiblePlayers();
    this._drawNext(pool);
    return this.view();
  }

  /** Vista pública: oculta el valor del siguiente jugador hasta revelarlo. */
  view() {
    const current = this.byId.get(this.currentId) ?? null;
    const next = this.byId.get(this.nextId) ?? null;
    const revealed = this.revealed;
    const nextPublic = publicPlayer(next);
    if (nextPublic) {
      nextPublic.value =
        revealed && revealed.nextId === nextPublic.id && this.status === 'revealed'
          ? revealed.nextValue
          : null;
    }
    return {
      metric: this.metric,
      metricInfo: METRICS[this.metric],
      status: this.status,
      score: this.score,
      streak: this.streak,
      bestStreak: this.bestStreak,
      correctGuesses: this.correctGuesses,
      ties: this.ties,
      round: this.round,
      pairsExhausted: this.pairsExhausted,
      current: current
        ? { ...publicPlayer(current), value: this.valueOf(current) }
        : null,
      next: nextPublic,
      revealed: revealed ? { ...revealed } : null,
      canGuess: this.status === 'playing',
      isOver: this.status === 'gameover',
    };
  }

  /** Estado serializable para guardar la partida en LocalStorage. */
  toJSON() {
    return {
      version: 1,
      metric: this.metric,
      status: this.status,
      score: this.score,
      streak: this.streak,
      bestStreak: this.bestStreak,
      correctGuesses: this.correctGuesses,
      ties: this.ties,
      round: this.round,
      currentId: this.currentId,
      nextId: this.nextId,
      usedPairs: Array.from(this.usedPairs),
      revealed: this.revealed,
    };
  }

  /**
   * Reconstruye una partida guardada. Si los datos ya no son válidos,
   * devuelve una partida nueva sin lanzar una excepción.
   */
  static fromJSON(players, data, options = {}) {
    const game = new SportingHigherLower(players, {
      ...options,
      metric: data?.metric,
    });
    if (!data || typeof data !== 'object') return game;
    if (data.status !== 'playing' && data.status !== 'revealed') return game;

    const validIds = new Set(game.players.map((p) => p.id));
    if (
      !validIds.has(String(data.currentId)) ||
      !validIds.has(String(data.nextId))
    ) {
      return game;
    }

    game.metric = METRICS[data.metric] ? data.metric : 'goals';
    game.status = data.status;
    game.score = Number.isInteger(data.score) ? Math.max(0, data.score) : 0;
    game.streak = Number.isInteger(data.streak) ? Math.max(0, data.streak) : 0;
    game.bestStreak = Number.isInteger(data.bestStreak)
      ? Math.max(0, data.bestStreak)
      : game.streak;
    game.correctGuesses = Number.isInteger(data.correctGuesses)
      ? Math.max(0, data.correctGuesses)
      : game.score;
    game.ties = Number.isInteger(data.ties) ? Math.max(0, data.ties) : 0;
    game.round = Number.isInteger(data.round) ? Math.max(0, data.round) : 0;
    game.currentId = String(data.currentId);
    game.nextId = String(data.nextId);
    game.usedPairs = new Set(
      Array.isArray(data.usedPairs) ? data.usedPairs.filter((k) => typeof k === 'string') : [],
    );
    game.revealed =
      data.status === 'revealed' && data.revealed && typeof data.revealed === 'object'
        ? data.revealed
        : null;
    if (game.status === 'revealed' && !game.revealed) {
      game.status = 'playing';
    }
    // Los valores deben seguir siendo válidos para la métrica guardada.
    if (
      metricValue(game.byId.get(game.currentId), game.metric) === null ||
      metricValue(game.byId.get(game.nextId), game.metric) === null
    ) {
      return game.reset(game.metric);
    }
    return game;
  }
}

export default SportingHigherLower;
