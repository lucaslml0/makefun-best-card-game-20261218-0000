// Lantern Duel: The Ember Court — shared constants.
// A best-of-three lantern-card duel against the Cinder Fox.

export const GAME_TITLE = 'Lantern Duel';
export const GAME_SUBTITLE = 'The Ember Court';

export const START_LIFE = 30;
export const START_HAND = 5;
export const HAND_LIMIT = 7;
export const ROW_LIMIT = 5;
export const DUELS_TO_WIN = 2;
// Embers (the mana-like resource) refill every turn and grow each round.
export const EMBER_BASE = 2; // round 1 -> 3 embers
export const EMBER_CAP = 8;
// A lantern strikes on the turn it is played and the next one, then burns out.
// Two strikes keeps rows turning over: guard walls crumble, Blaze timing matters.
export const LANTERN_BURNS = 2;

export const DIFFICULTIES = {
  cub:   { id: 'cub',   label: 'Cub',       foxLife: 24, foxHand: 4, emberMod: -1, blurb: 'A young fox. 24 life, slower embers.' },
  fox:   { id: 'fox',   label: 'Fox',       foxLife: 30, foxHand: 5, emberMod: 0,  blurb: 'The Cinder Fox herself. 30 life, fair embers.' },
  elder: { id: 'elder', label: 'Elder Fox', foxLife: 36, foxHand: 6, emberMod: 1,  blurb: 'Nine tails of trouble. 36 life, +1 ember.' },
};

// Deterministic RNG (mulberry32) so ?seed= reproduces a match exactly.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rng) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
