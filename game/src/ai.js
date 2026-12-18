// The Cinder Fox's brain: a readable heuristic, tuned per difficulty.
// Returns the hand index to play next, or -1 to end the turn.
// She re-decides after every card, so powers (Kindle, Draw) chain naturally.

import { canPlay, rowAttack, rowGuard } from './state.js';
import { effectiveAttack } from './deck.js';

function scoreCard(state, card) {
  const fox = state.fox;
  const player = state.player;
  const playerThreat = Math.max(0, rowAttack(player) - rowGuard(fox));
  let score = card.value * 2 + card.guard * 1.5 - card.cost;

  switch (card.power) {
    case 'gust':
      // Removal is gold when the Keeper's row is about to hit hard.
      score += player.row.length ? 4 + playerThreat * 0.9 : -6;
      break;
    case 'mend':
      score += fox.life <= 12 ? 14 : fox.life <= 20 ? 6 : -3;
      break;
    case 'spark':
      score += player.life <= 8 ? 12 : 5; // lethal reach
      break;
    case 'ward':
      score += fox.row.length * 2.2 + (playerThreat > 4 ? 5 : 0);
      break;
    case 'blaze':
      score += card.value * 0.9;
      break;
    case 'foxfire':
      score += Math.max(0, state.lastPlayedValue - card.value) * 1.6;
      break;
    case 'kindle':
      // Worth more early in the turn, when the embers can still be spent.
      score += fox.hand.length > 2 ? 6 : 1;
      break;
    case 'draw':
      score += fox.hand.length <= 2 ? 7 : 3;
      break;
    default:
      break;
  }
  // Finishing blow: if this card makes the strike lethal, take it.
  const projected = rowAttack(fox) + effectiveAttack(card) - rowGuard(player);
  if (projected >= player.life && player.life > 0) score += 40;
  // Desperate defence: guard up when the incoming strike would kill.
  if (playerThreat >= fox.life) score += card.guard * 6;
  return score;
}

export function chooseFoxCard(state) {
  const fox = state.fox;
  const playable = [];
  for (let i = 0; i < fox.hand.length; i++) {
    if (canPlay(state, 'fox', i).ok) playable.push(i);
  }
  if (playable.length === 0) return -1;

  if (state.difficulty === 'cub') {
    // The cub plays the cheapest thing she can and sometimes just stops.
    if (state.rng() < 0.15 && fox.row.length > 0) return -1;
    playable.sort((a, b) => fox.hand[a].cost - fox.hand[b].cost || fox.hand[b].value - fox.hand[a].value);
    return playable[0];
  }

  let best = -1;
  let bestScore = -Infinity;
  for (const i of playable) {
    let s = scoreCard(state, fox.hand[i]);
    if (state.difficulty === 'fox') s += state.rng() * 2.5; // a little fox-like whimsy
    if (s > bestScore) { bestScore = s; best = i; }
  }
  // Don't waste a huge lantern for a tiny strike when already far ahead?
  // The Fox is proud: she always plays something if she can.
  return best;
}
