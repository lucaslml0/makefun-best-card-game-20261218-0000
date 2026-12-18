// The 40-card Ember Court deck: four suits, values 1-10.
// Every card is a paper lantern: its value is its attack, it carries a
// guard value that blunts the rival's strike, costs embers to light, and
// most carry one of eight court powers that fire when the lantern is lit.

import { shuffle } from './config.js';

export const SUITS = [
  { id: 'ember', name: 'Ember', glyph: '◆', color: '#ff9a3d', deep: '#7a2d08', note: 0 },
  { id: 'tide',  name: 'Tide',  glyph: '●', color: '#4fd8e8', deep: '#0a4a5e', note: 3 },
  { id: 'grove', name: 'Grove', glyph: '♣', color: '#8fe388', deep: '#1d5c22', note: 5 },
  { id: 'gale',  name: 'Gale',  glyph: '✦', color: '#d9b8ff', deep: '#4a2a7a', note: 7 },
];

export const POWERS = {
  spark:   { name: 'Spark',   text: 'Spark: deal 2 to rival' },
  mend:    { name: 'Mend',    text: 'Mend: heal 3 life' },
  draw:    { name: 'Draw',    text: 'Draw: draw 1 card' },
  ward:    { name: 'Ward',    text: 'Ward: all lanterns +1 guard' },
  gust:    { name: 'Gust',    text: 'Gust: snuff weakest foe' },
  blaze:   { name: 'Blaze',   text: 'Blaze: double attack now' },
  kindle:  { name: 'Kindle',  text: 'Kindle: gain 2 embers' },
  foxfire: { name: 'Foxfire', text: 'Foxfire: atk = last played' },
};

// Rank titles, shared across suits; the suit prefix makes each name unique.
const TITLES = [
  'Sprite', 'Page', 'Dancer', 'Keeper', 'Herald',
  'Warden', 'Oracle', 'Champion', 'Sovereign', 'Star',
];
const PREFIX = { ember: 'Cinder', tide: 'Moonpool', grove: 'Thistledown', gale: 'Zephyr' };

// Power by value, rotated per suit so the same value plays differently
// in each suit. 1s and 10s are pure muscle in two suits.
const POWER_ROTATION = [
  'kindle', 'spark', 'draw', 'ward', 'gust',
  'mend', 'blaze', 'foxfire', 'spark', 'blaze',
];

export function costFor(value) {
  if (value <= 3) return 1;
  if (value <= 6) return 2;
  if (value <= 8) return 3;
  return 4;
}

export function guardFor(value) {
  return Math.floor((value + 2) / 3); // 1->1 ... 10->4
}

export function makeCard(suitIndex, value) {
  const suit = SUITS[suitIndex];
  const power = POWER_ROTATION[(value - 1 + suitIndex * 3) % POWER_ROTATION.length];
  return {
    id: `${suit.id}-${value}`,
    suit: suit.id,
    suitIndex,
    value,
    name: `${PREFIX[suit.id]} ${TITLES[value - 1]}`,
    cost: costFor(value),
    attack: value,
    guard: guardFor(value),
    power,
    // Runtime fields, reset when a card changes zones.
    burns: 0,      // strikes remaining once lit
    bonusGuard: 0, // from Ward
    blazing: false,
    foxfireValue: 0,
  };
}

export function buildDeck(rng) {
  const cards = [];
  for (let s = 0; s < SUITS.length; s++) {
    for (let v = 1; v <= 10; v++) cards.push(makeCard(s, v));
  }
  return shuffle(cards, rng);
}

// Look up a pristine card by "suit-value" id (used by staged shots).
export function cardById(id) {
  const [suitId, v] = id.split('-');
  const suitIndex = SUITS.findIndex((s) => s.id === suitId);
  return makeCard(suitIndex, Number(v));
}

export function effectiveAttack(card) {
  let atk = card.power === 'foxfire' && card.foxfireValue > 0 ? card.foxfireValue : card.attack;
  if (card.blazing) atk *= 2;
  return atk;
}

export function effectiveGuard(card) {
  return card.guard + card.bonusGuard;
}
