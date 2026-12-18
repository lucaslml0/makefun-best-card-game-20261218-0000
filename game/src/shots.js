// Deterministic staged scenes for screenshots (?shot=play|title|strike|win).
// These set up real game state through the same structures normal play uses,
// so what the camera sees is exactly what a player sees.

import { cardById } from './deck.js';

function lit(id, burns = 2, extra = {}) {
  const card = cardById(id);
  card.burns = burns;
  Object.assign(card, extra);
  return card;
}

function hand(ids) {
  return ids.map((id) => cardById(id));
}

// Mid-duel cover: both rows lit, readable 5-card hand, Fox hand backs,
// life totals, embers, log — the whole loop in one frame.
export function stagePlay(state) {
  state.screen = 'playing';
  state.duel = 2;
  state.score = { player: 1, fox: 0 };
  state.round = 4;
  state.turn = 'player';
  state.phase = 'play';
  state.player.life = 22;
  state.fox.life = 17;
  state.player.embers = 4; state.player.maxEmbers = 6;
  state.fox.embers = 0; state.fox.maxEmbers = 6;
  state.player.row = [lit('ember-7', 2, { blazing: true }), lit('tide-5', 1), lit('grove-4', 2, { bonusGuard: 1 })];
  state.fox.row = [lit('gale-8', 1), lit('ember-6', 2), lit('tide-3', 2)];
  state.player.hand = hand(['gale-9', 'ember-2', 'grove-10', 'tide-6', 'gale-4']);
  state.fox.hand = hand(['ember-9', 'tide-8', 'grove-6', 'gale-2']);
  state.player.deck = state.player.deck.slice(0, 21);
  state.fox.deck = state.fox.deck.slice(0, 19);
  state.selected = 0;
  state.log = [
    'Fox lights Zephyr Oracle (7) — Foxfire: attack = last card played.',
    'You light Cinder Oracle (7) — Blaze: double attack this strike!',
    'Round 4 — your turn (6 embers).',
    'Your strike preview: 23 attack − 6 guard = 17. Lethal if it lands!',
  ];
  return state;
}

// Fox mid-strike: fuller board, damage about to land, banner on her turn.
export function stageStrike(state) {
  state.screen = 'playing';
  state.duel = 1;
  state.score = { player: 0, fox: 1 };
  state.round = 6;
  state.turn = 'fox';
  state.phase = 'ai';
  state.player.life = 30;
  state.fox.life = 24;
  state.player.embers = 1; state.player.maxEmbers = 8;
  state.fox.embers = 2; state.fox.maxEmbers = 8;
  state.player.row = [lit('tide-9', 1), lit('grove-7', 2), lit('ember-5', 1), lit('gale-6', 2)];
  state.fox.row = [lit('ember-10', 2, { blazing: true }), lit('gale-7', 2), lit('grove-8', 1), lit('tide-4', 2, { bonusGuard: 2 })];
  state.player.hand = hand(['ember-3', 'tide-2', 'grove-9', 'gale-5', 'ember-8', 'tide-7']);
  state.fox.hand = hand(['gale-10', 'ember-4', 'grove-2']);
  state.player.deck = state.player.deck.slice(0, 14);
  state.fox.deck = state.fox.deck.slice(0, 12);
  state.log = [
    'You strike: 27 attack − 11 guard = 16 damage!',
    'Fox lights Cinder Star (10) — Blaze: double attack this strike!',
    'The Cinder Fox plays (8 embers).',
    'Her row glows: 39 attack against your 10 guard…',
  ];
  // A frozen damage floater is added by main.js for this shot.
  state.shotFloater = { side: 'player', text: '−29 ♥', kind: 'dmg' };
  return state;
}

// Match win screen over the final table.
export function stageWin(state) {
  stagePlay(state);
  state.screen = 'match-over';
  state.winner = 'player';
  state.score = { player: 2, fox: 1 };
  state.duel = 3;
  state.fox.life = 0;
  state.player.life = 11;
  state.phase = 'over';
  state.log = [
    'You strike: 23 attack − 6 guard = 17 damage!',
    'The Cinder Fox wins the duel.',
    'You win the duel!',
    'Match point converted — the Ember Court is yours.',
  ];
  // Fix the log so it reads as a win, not a mixed result.
  state.log[1] = 'Cinder Oracle blazes through her guard!';
  return state;
}

export function stageShot(state, shot) {
  if (shot === 'play') return stagePlay(state);
  if (shot === 'strike') return stageStrike(state);
  if (shot === 'win') return stageWin(state);
  state.screen = 'title';
  return state;
}
