// DOM rendering for Lantern Duel. render(state, handlers) rebuilds the
// stage from state; floating combat numbers are spawned from state.events
// by main.js via spawnFloater so they survive re-renders briefly.

import { SUITS, POWERS, effectiveAttack, effectiveGuard } from './deck.js';
import { DIFFICULTIES, DUELS_TO_WIN } from './config.js';
import { rowAttack, rowGuard, canPlay } from './state.js';
import { isMuted } from './audio.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Original fox motif, drawn from simple shapes: ears, face, muzzle, tails.
export function foxSvg(cls = '') {
  return `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">
    <path d="M14 88 Q2 58 22 40 Q10 70 30 84 Z" fill="#e06a1e" opacity=".85"/>
    <path d="M86 88 Q98 58 78 40 Q90 70 70 84 Z" fill="#e06a1e" opacity=".85"/>
    <path d="M26 34 L20 8 L44 24 Z" fill="#f08a24"/><path d="M74 34 L80 8 L56 24 Z" fill="#f08a24"/>
    <path d="M29 30 L26 16 L40 25 Z" fill="#5e2a4a"/><path d="M71 30 L74 16 L60 25 Z" fill="#5e2a4a"/>
    <path d="M50 90 Q24 74 24 48 Q24 26 50 24 Q76 26 76 48 Q76 74 50 90 Z" fill="#ffb84d"/>
    <path d="M50 90 Q34 78 33 60 Q42 70 50 70 Q58 70 67 60 Q66 78 50 90 Z" fill="#fff3cf"/>
    <circle cx="38" cy="48" r="4" fill="#2c1c10"/><circle cx="62" cy="48" r="4" fill="#2c1c10"/>
    <path d="M45 66 Q50 62 55 66 Q50 72 45 66 Z" fill="#2c1c10"/>
    <path d="M50 24 Q54 14 62 12 Q56 20 56 26 Z" fill="#ffd166"/>
  </svg>`;
}

function keeperSvg() {
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <rect x="34" y="18" width="32" height="8" rx="3" fill="#7a2d08"/>
    <ellipse cx="50" cy="52" rx="27" ry="30" fill="#ffd98a"/>
    <ellipse cx="50" cy="52" rx="27" ry="30" fill="none" stroke="#e06a1e" stroke-width="2"/>
    <path d="M32 30 Q50 40 68 30 M29 52 Q50 62 71 52 M34 74 Q50 82 66 74" stroke="#e06a1e" stroke-width="2" fill="none" opacity=".65"/>
    <circle cx="50" cy="52" r="9" fill="#fff3cf"/>
    <rect x="38" y="82" width="24" height="7" rx="3" fill="#7a2d08"/>
    <path d="M50 89 L46 98 M50 89 L54 98" stroke="#d9a441" stroke-width="3"/>
  </svg>`;
}

// Per-suit lantern art: a glowing paper lantern with a suit motif inside.
function lanternArt(card) {
  const suit = SUITS[card.suitIndex];
  const motif = {
    ember: '<path d="M50 30 Q62 46 56 60 Q50 70 44 60 Q38 46 50 30 Z" fill="#e8432d"/><path d="M50 44 Q57 53 53 61 Q50 66 47 61 Q43 53 50 44 Z" fill="#ffd166"/>',
    tide: '<path d="M28 52 Q39 40 50 52 Q61 64 72 52" stroke="#0a7a9e" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M32 66 Q43 56 54 66 Q63 74 70 67" stroke="#4fd8e8" stroke-width="5" fill="none" stroke-linecap="round"/>',
    grove: '<path d="M50 72 L50 48 M50 56 Q36 54 32 40 Q47 40 50 52 M50 50 Q64 48 68 34 Q53 34 50 46" stroke="#1d7a2a" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="50" cy="30" r="6" fill="#8fe388"/>',
    gale: '<path d="M26 44 Q52 34 66 44 Q76 52 66 58 M30 64 Q54 56 70 62" stroke="#7a4ac9" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M70 30 l3 7 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 Z" fill="#d9b8ff"/>',
  }[card.suit];
  return `<svg viewBox="0 0 100 92" aria-hidden="true">
    <rect x="38" y="4" width="24" height="6" rx="2" fill="${suit.deep}"/>
    <ellipse cx="50" cy="48" rx="34" ry="38" fill="#fff3cf" opacity=".92"/>
    <ellipse cx="50" cy="48" rx="34" ry="38" fill="none" stroke="${suit.color}" stroke-width="3"/>
    <path d="M24 30 Q50 42 76 30 M18 48 Q50 60 82 48 M26 68 Q50 78 74 68" stroke="${suit.color}" stroke-width="2" fill="none" opacity=".55"/>
    ${motif}
    <rect x="40" y="86" width="20" height="5" rx="2" fill="${suit.deep}"/>
  </svg>`;
}

export function cardHtml(card, { keyHint = null, classes = '', title = '' } = {}) {
  const suit = SUITS[card.suitIndex];
  const atk = effectiveAttack(card);
  const grd = effectiveGuard(card);
  const burns = card.burns > 0 ? `<div class="burns" title="Strikes left">${'●'.repeat(card.burns)}${'○'.repeat(Math.max(0, 2 - card.burns))}</div>` : '';
  return `<div class="card ${classes}${card.blazing ? ' blazing' : ''}${card.bonusGuard > 0 ? ' warded' : ''}"
    style="--suit-color:${suit.color};--suit-deep:${suit.deep};--suit-glow:${suit.color}55"
    data-card-id="${card.id}" title="${esc(title || `${card.name} — ${POWERS[card.power].text}`)}">
    <div class="corner"><div class="val">${card.value}</div><div class="glyph">${suit.glyph}</div></div>
    <div class="cost" title="Ember cost">${card.cost}</div>
    <div class="art">${lanternArt(card)}</div>
    <div class="cname">${esc(card.name)}</div>
    <div class="power">${esc(POWERS[card.power].text)}</div>
    ${burns}
    ${keyHint !== null ? `<div class="key-hint">${keyHint}</div>` : ''}
    <div class="stats"><span class="atk" title="Attack">ATK ${atk}</span><span class="grd" title="Guard">GRD ${grd}</span></div>
  </div>`;
}

function emberPips(sideState) {
  let html = '<span class="label">Embers</span>';
  const total = Math.max(sideState.maxEmbers, sideState.embers);
  for (let i = 0; i < total; i++) {
    html += `<span class="ember-pip${i < sideState.embers ? '' : ' spent'}"></span>`;
  }
  return html;
}

function scorePips(state, side) {
  let html = '';
  for (let i = 0; i < DUELS_TO_WIN; i++) {
    html += `<span class="pip${i < state.score[side] ? ' won' : ''}"></span>`;
  }
  return html;
}

function hudHtml(state, side) {
  const s = state[side];
  const isFox = side === 'fox';
  const pct = Math.max(0, Math.min(100, (s.life / s.maxLife) * 100));
  return `
    <div class="portrait">${isFox ? foxSvg() : keeperSvg()}</div>
    <div class="who"><div class="name">${isFox ? 'The Cinder Fox' : 'You · Lantern Keeper'}</div>
      <div class="sub">${isFox ? `${DIFFICULTIES[state.difficulty].label} · Duel ${state.duel}` : `Round ${state.round} · First to ${DUELS_TO_WIN} duels`}</div></div>
    <div class="life-wrap">
      <div class="life-num">♥ ${s.life} <small>/ ${s.maxLife} life</small></div>
      <div class="life-bar"><div class="life-fill" style="width:${pct}%"></div></div>
    </div>
    <div class="embers">${emberPips(s)}</div>
    <div class="deck-count">Deck <b>${s.deck.length}</b> · Hand <b>${s.hand.length}</b></div>
    <div class="score-pips">${isFox ? 'Fox' : 'You'} ${scorePips(state, side)}</div>`;
}

function rowHtml(state, side) {
  const s = state[side];
  if (s.row.length === 0) {
    return `<div class="row"><div class="row-empty">${side === 'fox' ? 'No fox lanterns lit yet' : 'Light lanterns from your hand — they strike when you end your turn'}</div></div>`;
  }
  return `<div class="row">${s.row.map((c) => cardHtml(c)).join('')}</div>`;
}

function tableHtml(state, handlers) {
  const p = state.player;
  const f = state.fox;
  const myTurn = state.screen === 'playing' && state.turn === 'player' && state.phase === 'play' && !state.paused;
  const banner = state.screen !== 'playing' ? ''
    : state.turn === 'player' ? '✦ YOUR TURN ✦' : '🦊 CINDER FOX PLAYS…';
  const incoming = Math.max(0, rowAttack(f) - rowGuard(p));
  const outgoing = Math.max(0, rowAttack(p) - rowGuard(f));
  const logLines = state.log.slice(-4).map((l) => `<div>${esc(l)}</div>`).join('');
  const handCards = p.hand.map((card, i) => {
    const afford = canPlay(state, 'player', i).ok;
    return `<div class="hand-slot" data-hand-index="${i}">${cardHtml(card, {
      keyHint: i + 1,
      classes: `${i === state.selected && myTurn ? 'selected' : ''} ${afford ? '' : 'unaffordable'}`,
    })}</div>`;
  }).join('');

  return `
  <div class="hanging" style="left:176px"><div class="cord"></div><div class="globe"></div></div>
  <div class="hanging" style="right:52px"><div class="cord"></div><div class="globe"></div></div>
  <div class="hud top">${hudHtml(state, 'fox')}
    <button class="icon-btn" data-action="help" title="Help (H)">?</button>
    <button class="icon-btn" data-action="mute" title="Mute (M)">${isMuted() ? '✕' : '♪'}</button>
  </div>
  <div class="fox-hand">${f.hand.map(() => '<div class="card-back"></div>').join('')}
    <span class="fox-hand-count">Fox hand: ${f.hand.length} cards</span></div>
  <div class="row-zone fox">
    <div class="row-label">Cinder Fox lanterns · ATK <b>${rowAttack(f)}</b> · GRD <b>${rowGuard(f)}</b></div>
    ${rowHtml(state, 'fox')}
  </div>
  <div class="mid-strip">
    <div class="log">${logLines}</div>
    <div class="banner ${state.turn === 'fox' ? 'fox-turn' : ''}" style="position:absolute;left:50%;top:0;transform:translateX(-50%)">${banner}</div>
    <div class="strike-preview">Your strike <b>${outgoing}</b><span class="vs">—</span>Fox strike <b>${incoming}</b></div>
    <button class="end-turn" data-action="end-turn" ${myTurn ? '' : 'disabled'}>END TURN<small>strike! · Space / E</small></button>
  </div>
  <div class="row-zone player">
    <div class="row-label">Your lanterns · ATK <b>${rowAttack(p)}</b> · GRD <b>${rowGuard(p)}</b></div>
    ${rowHtml(state, 'player')}
  </div>
  <div class="hand-zone"><div class="hand">${handCards || '<div class="row-empty">Your hand is empty</div>'}</div></div>
  <div class="hud bottom">${hudHtml(state, 'player')}
    <button class="icon-btn" data-action="pause" title="Pause (P)">⏸</button>
    <button class="icon-btn" data-action="restart" title="Restart duel (R)">↻</button>
  </div>`;
}

function titleHtml(state, previewCards) {
  const diffs = Object.values(DIFFICULTIES).map((d) => `
    <button class="diff-btn${state.difficulty === d.id ? ' chosen' : ''}" data-action="difficulty" data-diff="${d.id}">
      <div class="d-name">${d.id === 'cub' ? '🦊' : d.id === 'fox' ? '🦊🦊' : '🦊🦊🦊'} ${d.label}</div>
      <div class="d-blurb">${d.blurb}</div>
    </button>`).join('');
  return `<div class="overlay">
    <h1>🏮 LANTERN DUEL</h1>
    <h2>The Ember Court</h2>
    <div class="tagline">Out-light the Cinder Fox. Play lantern cards to your row, then END TURN —
      your lanterns strike for their attack minus her guard. First to 0 life falls; win 2 duels to take the court.</div>
    <div class="title-fan">${previewCards.map((c) => cardHtml(c)).join('')}</div>
    <div class="diff-row">${diffs}</div>
    <button class="big-btn" data-action="start">▶ BEGIN THE DUEL</button>
    <div class="howto"><b>How to play:</b> click a hand card (or keys <b>1–7</b>) to light it if you can pay its
      <b>ember cost</b> (flame, top-right). Value = <b>ATK</b>, shield = <b>GRD guard</b> against her strike.
      Powers fire when lit. Lanterns burn for <b>2 strikes</b>. Embers refill and grow each round.
      <b>Space</b> ends your turn and strikes.</div>
    <div class="keys-line">Mouse click · 1–7 play card · ←/→ select · Enter play · Space/E end turn · P pause · R restart · H help · M mute</div>
  </div>`;
}

function endHtml(state) {
  const matchOver = state.screen === 'match-over';
  const won = state.winner === 'player';
  const title = matchOver
    ? (won ? '🏆 YOU TAKE THE EMBER COURT!' : '🦊 THE CINDER FOX KEEPS HER COURT')
    : (won ? '🏮 DUEL WON!' : '🌑 DUEL LOST');
  const sub = matchOver
    ? (won ? 'Every lantern in the court bows to the Keeper.' : 'Her tails flicker with stolen fire. Duel her again?')
    : (won ? 'The Fox shakes sparks from her tails…' : 'The Fox grins through the smoke…');
  return `<div class="overlay">
    ${foxSvg('fox-hero')}
    <h1 style="font-size:52px">${title}</h1>
    <div class="tagline">${sub}</div>
    <div class="end-score">You ${state.score.player} — ${state.score.fox} Fox</div>
    <div class="tagline">Life: you ♥ ${state.player.life} · Fox ♥ ${state.fox.life} · Duel ${state.duel} · ${DIFFICULTIES[state.difficulty].label}</div>
    <button class="big-btn" data-action="${matchOver ? 'rematch' : 'next-duel'}">${matchOver ? '↻ REMATCH' : '▶ NEXT DUEL'}</button>
    <div class="keys-line">Enter / Space to continue · R for a fresh match</div>
  </div>`;
}

function helpHtml() {
  return `<div class="overlay">
    <h1 style="font-size:48px">🏮 HOW TO DUEL</h1>
    <div class="howto" style="text-align:left">
      <b>Goal:</b> drop the Cinder Fox to 0 life; win 2 duels to take the match.<br>
      <b>Your turn:</b> light lanterns from your hand by paying their ember cost (flame, top-right).
      Embers refill each turn and grow +1 per round (cap 8). You draw 1 card per turn.<br>
      <b>Strike:</b> END TURN — your row deals total ATK minus her total GRD guard to her life.
      Then she plays and strikes back the same way. Lanterns burn out after 2 strikes.<br>
      <b>Powers</b> fire when a lantern is lit: <b>Spark</b> deal 2 · <b>Mend</b> heal 3 · <b>Draw</b> draw 1 ·
      <b>Ward</b> all your lanterns +1 guard · <b>Gust</b> snuff her weakest lantern ·
      <b>Blaze</b> double attack this strike · <b>Kindle</b> +2 embers ·
      <b>Foxfire</b> attack equals the last card played.<br>
      <b>Suits:</b> ◆ Ember · ● Tide · ♣ Grove · ✦ Gale — same values, different powers per suit.
      Deck-out: higher life wins the duel.
    </div>
    <button class="big-btn" data-action="help">✕ CLOSE (H)</button>
  </div>`;
}

function pauseHtml() {
  return `<div class="overlay">
    <h1 style="font-size:56px">⏸ PAUSED</h1>
    <div class="tagline">The lanterns hold their breath.</div>
    <button class="big-btn" data-action="pause">▶ RESUME (P)</button>
  </div>`;
}

export function render(app, state, previewCards) {
  let overlay = '';
  if (state.screen === 'title') overlay = titleHtml(state, previewCards);
  else if (state.screen === 'duel-over' || state.screen === 'match-over') overlay = endHtml(state);
  if (state.helpOpen) overlay += helpHtml();
  else if (state.paused && state.screen === 'playing') overlay += pauseHtml();
  app.innerHTML = `<div class="stage" id="stage">${tableHtml(state)}${overlay}</div>`;
  fitStage(app);
  const status = document.getElementById('status');
  if (status) {
    status.textContent = state.screen === 'title' ? 'Lantern Duel title screen'
      : `You ${state.player.life} life, Fox ${state.fox.life} life, ${state.turn} turn, round ${state.round}`;
  }
}

export function fitStage(app) {
  const stage = app.querySelector('.stage');
  if (!stage) return;
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}

// Floating combat text anchored over a side's HUD / row.
export function spawnFloater(app, side, text, kind = 'dmg') {
  const stage = app.querySelector('.stage');
  if (!stage) return;
  const el = document.createElement('div');
  el.className = `floater ${kind}`;
  el.textContent = text;
  el.style.left = side === 'fox' ? '640px' : '640px';
  el.style.top = side === 'fox' ? '150px' : '470px';
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1550);
  if (kind === 'dmg') {
    stage.classList.remove('shake');
    void stage.offsetWidth;
    stage.classList.add('shake');
  }
}
