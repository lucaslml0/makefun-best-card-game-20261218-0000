// Match state and rules for Lantern Duel.
// Pure logic: no DOM here. main.js drives timing/animation and calls in;
// every mutation appends to state.log and state.events for the renderer
// (floating damage numbers, flashes) to consume.

import {
  DIFFICULTIES, START_LIFE, START_HAND, HAND_LIMIT, ROW_LIMIT,
  EMBER_BASE, EMBER_CAP, LANTERN_BURNS, DUELS_TO_WIN, makeRng, clamp,
} from './config.js';
import { buildDeck, POWERS, effectiveAttack, effectiveGuard } from './deck.js';

export function newMatch({ seed = 1, difficulty = 'fox' } = {}) {
  const state = {
    screen: 'title', // title | playing | duel-over | match-over
    seed,
    difficulty,
    rng: makeRng(seed),
    duel: 1,
    score: { player: 0, fox: 0 },
    round: 1,
    turn: 'player', // whose move it is
    phase: 'play', // play | striking | ai | over
    paused: false,
    helpOpen: false,
    selected: 0, // highlighted hand index (keyboard)
    lastPlayedValue: 0,
    log: [],
    events: [], // {kind, side, amount, text} consumed by render
    winner: null, // 'player' | 'fox' for the finished duel/match
    player: null,
    fox: null,
  };
  startDuel(state);
  return state;
}

function makeSide(name, life) {
  return {
    name, life, maxLife: life,
    hand: [], row: [], deck: [], discard: [],
    embers: 0, maxEmbers: 0,
  };
}

export function startDuel(state) {
  const diff = DIFFICULTIES[state.difficulty];
  state.player = makeSide('You, the Lantern Keeper', START_LIFE);
  state.fox = makeSide('The Cinder Fox', diff.foxLife);
  state.player.deck = buildDeck(state.rng);
  state.fox.deck = buildDeck(state.rng);
  state.round = 1;
  state.turn = 'player';
  state.phase = 'play';
  state.winner = null;
  state.lastPlayedValue = 0;
  state.selected = 0;
  for (let i = 0; i < START_HAND; i++) drawCard(state, 'player', true);
  for (let i = 0; i < diff.foxHand; i++) drawCard(state, 'fox', true);
  refillEmbers(state, 'player');
  refillEmbers(state, 'fox');
  state.log = [`Duel ${state.duel} begins. Light lanterns, then END TURN to strike.`];
  state.events = [];
  return state;
}

export function other(side) { return side === 'player' ? 'fox' : 'player'; }

export function refillEmbers(state, side) {
  const diff = DIFFICULTIES[state.difficulty];
  const mod = side === 'fox' ? diff.emberMod : 0;
  const s = state[side];
  s.maxEmbers = clamp(EMBER_BASE + state.round + mod, 1, EMBER_CAP + Math.max(0, mod));
  s.embers = s.maxEmbers;
}

export function drawCard(state, side, silent = false) {
  const s = state[side];
  if (s.deck.length === 0) return null;
  if (s.hand.length >= HAND_LIMIT) {
    const burned = s.deck.pop();
    s.discard.push(burned);
    if (!silent) pushLog(state, `${s.name} hand is full — ${burned.name} burns away.`);
    return null;
  }
  const card = s.deck.pop();
  s.hand.push(card);
  if (!silent) state.events.push({ kind: 'draw', side });
  return card;
}

function pushLog(state, text) {
  state.log.push(text);
  // The table shows the last 4 lines; keep a little history for debugging.
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export function rowAttack(sideState) {
  return sideState.row.reduce((sum, c) => sum + effectiveAttack(c), 0);
}
export function rowGuard(sideState) {
  return sideState.row.reduce((sum, c) => sum + effectiveGuard(c), 0);
}

// Can `side` light hand card `index` right now?
export function canPlay(state, side, index) {
  const s = state[side];
  const card = s.hand[index];
  if (!card) return { ok: false, reason: 'No card there.' };
  if (s.row.length >= ROW_LIMIT) return { ok: false, reason: 'Your row is full (5 lanterns).' };
  if (card.cost > s.embers) return { ok: false, reason: `Needs ${card.cost} embers, you have ${s.embers}.` };
  return { ok: true };
}

// Light a lantern: pay cost, move to row, fire its power.
export function playCard(state, side, index) {
  const check = canPlay(state, side, index);
  if (!check.ok) return check;
  const s = state[side];
  const foe = state[other(side)];
  const [card] = s.hand.splice(index, 1);
  s.embers -= card.cost;
  card.burns = LANTERN_BURNS;
  card.bonusGuard = 0;
  card.blazing = false;
  card.foxfireValue = 0;
  s.row.push(card);
  const who = side === 'player' ? 'You light' : 'Fox lights';
  pushLog(state, `${who} ${card.name} (${card.value}) — ${POWERS[card.power].text}.`);
  state.events.push({ kind: 'play', side, cardId: card.id, suitIndex: card.suitIndex, value: card.value });

  switch (card.power) {
    case 'spark':
      damage(state, other(side), 2, 'Spark');
      break;
    case 'mend': {
      const healed = Math.min(3, s.maxLife - s.life);
      s.life += healed;
      if (healed > 0) state.events.push({ kind: 'heal', side, amount: healed });
      pushLog(state, `${s.name} mends ${healed} life.`);
      break;
    }
    case 'draw':
      drawCard(state, side);
      break;
    case 'ward':
      for (const c of s.row) c.bonusGuard += 1;
      pushLog(state, `Ward: ${s.name} lanterns gain +1 guard.`);
      state.events.push({ kind: 'ward', side });
      break;
    case 'gust': {
      if (foe.row.length > 0) {
        let weakest = 0;
        for (let i = 1; i < foe.row.length; i++) {
          if (effectiveAttack(foe.row[i]) < effectiveAttack(foe.row[weakest])) weakest = i;
        }
        const [snuffed] = foe.row.splice(weakest, 1);
        foe.discard.push(snuffed);
        pushLog(state, `Gust snuffs ${snuffed.name}!`);
        state.events.push({ kind: 'gust', side: other(side), cardId: snuffed.id });
      } else {
        pushLog(state, 'Gust finds no foe lantern to snuff.');
      }
      break;
    }
    case 'blaze':
      card.blazing = true;
      pushLog(state, `${card.name} blazes — double attack this strike!`);
      break;
    case 'kindle':
      s.embers = Math.min(s.embers + 2, s.maxEmbers + 2);
      state.events.push({ kind: 'kindle', side, amount: 2 });
      break;
    case 'foxfire':
      card.foxfireValue = state.lastPlayedValue > 0 ? state.lastPlayedValue : card.value;
      pushLog(state, `Foxfire: ${card.name} attacks as ${card.foxfireValue}.`);
      break;
    default:
      break;
  }
  state.lastPlayedValue = card.value;
  checkDuelEnd(state);
  return { ok: true, card };
}

export function damage(state, side, amount, source = '') {
  const s = state[side];
  s.life = Math.max(0, s.life - amount);
  state.events.push({ kind: 'damage', side, amount, source });
  if (source) pushLog(state, `${source} hits ${s.name} for ${amount}.`);
}

// End-of-turn strike: row attack minus rival row guard hits rival life.
// Lanterns burn down; spent ones go to discard. Returns damage dealt.
export function strike(state, side) {
  const s = state[side];
  const foeSide = other(side);
  const foe = state[foeSide];
  const atk = rowAttack(s);
  const grd = rowGuard(foe);
  const dealt = Math.max(0, atk - grd);
  if (atk === 0) {
    pushLog(state, `${s.name} has no lit lanterns — no strike.`);
  } else if (dealt === 0) {
    pushLog(state, `${s.name} strikes ${atk} — fully warded by ${grd} guard!`);
    state.events.push({ kind: 'blocked', side: foeSide, amount: atk });
  } else {
    pushLog(state, `${s.name} strikes: ${atk} attack − ${grd} guard = ${dealt} damage!`);
    damage(state, foeSide, dealt);
    state.events.push({ kind: 'strike', side, amount: dealt });
  }
  // Burn down the striking row.
  const survivors = [];
  for (const c of s.row) {
    c.burns -= 1;
    c.blazing = false;
    if (c.burns <= 0) {
      s.discard.push(c);
      pushLog(state, `${c.name} burns out.`);
      state.events.push({ kind: 'burnout', side, cardId: c.id });
    } else {
      survivors.push(c);
    }
  }
  s.row = survivors;
  checkDuelEnd(state);
  return dealt;
}

// Begin `side`'s turn: grow/refill embers, draw.
export function beginTurn(state, side, { draw = true } = {}) {
  state.turn = side;
  state.phase = side === 'player' ? 'play' : 'ai';
  refillEmbers(state, side);
  if (draw) drawCard(state, side);
  if (side === 'player') state.selected = 0;
  pushLog(state, side === 'player'
    ? `Round ${state.round} — your turn (${state.player.embers} embers).`
    : `The Cinder Fox plays (${state.fox.embers} embers).`);
}

export function checkDuelEnd(state) {
  if (state.screen !== 'playing') return false;
  const p = state.player.life;
  const f = state.fox.life;
  let winner = null;
  if (f <= 0 && p > 0) winner = 'player';
  else if (p <= 0 && f > 0) winner = 'fox';
  else if (p <= 0 && f <= 0) winner = 'fox'; // simultaneous: court favours the Fox
  else if (state.player.deck.length === 0 && state.player.hand.length === 0 && state.player.row.length === 0
        && state.fox.deck.length === 0 && state.fox.hand.length === 0 && state.fox.row.length === 0) {
    winner = p >= f ? 'player' : 'fox';
    pushLog(state, 'Both decks are spent — higher life wins the duel.');
  }
  if (!winner) return false;
  state.winner = winner;
  state.score[winner] += 1;
  state.phase = 'over';
  const matchDone = state.score[winner] >= DUELS_TO_WIN;
  state.screen = matchDone ? 'match-over' : 'duel-over';
  pushLog(state, winner === 'player' ? 'You win the duel!' : 'The Cinder Fox wins the duel.');
  state.events.push({ kind: matchDone ? (winner === 'player' ? 'match-win' : 'match-lose') : 'duel-end', side: winner });
  return true;
}

export function nextDuel(state) {
  state.duel += 1;
  state.screen = 'playing';
  startDuel(state);
}
