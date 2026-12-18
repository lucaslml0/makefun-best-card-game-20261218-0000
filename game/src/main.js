// Lantern Duel: The Ember Court — orchestration.
// Owns the state, turn timing (Fox plays one card at a time so her turn is
// readable), sound triggers, and translation of state.events into floaters.

import { newMatch, startDuel, playCard, strike, beginTurn, nextDuel, canPlay } from './state.js';
import { chooseFoxCard } from './ai.js';
import { render, fitStage, spawnFloater } from './render.js';
import { attachInput } from './input.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';
import { cardById, SUITS } from './deck.js';
import { stageShot } from './shots.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1;
const shot = params.get('shot');

let state = newMatch({ seed, difficulty: 'fox' });
// Title-screen fan: one showpiece per suit plus a mid Ember card.
const previewCards = ['ember-10', 'tide-7', 'grove-8', 'gale-9', 'ember-5'].map(cardById);
let busy = false; // true while strike/AI animation runs
let timers = [];

if (shot) {
  stageShot(state, shot);
}

function later(fn, ms) {
  const id = setTimeout(fn, ms);
  timers.push(id);
  return id;
}
function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

function draw() {
  render(app, state, previewCards);
}

// Turn state.events into floaters + sounds, then clear them.
function consumeEvents() {
  for (const ev of state.events) {
    if (ev.kind === 'damage' && ev.amount > 0) {
      spawnFloater(app, ev.side, `−${ev.amount} ♥`, 'dmg');
      if (!ev.source) sfx.strike(ev.amount);
      else sfx.spark();
    } else if (ev.kind === 'heal') {
      spawnFloater(app, ev.side, `+${ev.amount} ♥`, 'heal');
      sfx.heal();
    } else if (ev.kind === 'blocked') {
      spawnFloater(app, ev.side, 'WARDED! 🛡', 'info');
      sfx.blocked();
    } else if (ev.kind === 'play') {
      sfx.play(SUITS[ev.suitIndex].note, ev.value);
    } else if (ev.kind === 'gust') {
      spawnFloater(app, ev.side, 'SNUFFED! 💨', 'info');
      sfx.gust();
    } else if (ev.kind === 'kindle') {
      spawnFloater(app, ev.side, '+2 embers 🔥', 'info');
    } else if (ev.kind === 'draw') {
      sfx.draw();
    } else if (ev.kind === 'match-win') {
      sfx.win();
    } else if (ev.kind === 'match-lose') {
      sfx.lose();
    }
  }
  state.events = [];
}

function refresh() {
  draw();
  consumeEvents();
}

function startMatch(difficulty) {
  clearTimers();
  busy = false;
  state = newMatch({ seed: (seed + Math.floor(Math.random() * 100000)) >>> 0, difficulty });
  if (shot) state.seed = seed;
  state.screen = 'playing';
  sfx.turn();
  refresh();
}

function doPlayCard(index) {
  ensureAudio();
  if (state.screen !== 'playing' || state.turn !== 'player' || state.phase !== 'play' || busy || state.paused || state.helpOpen) return;
  const check = canPlay(state, 'player', index);
  if (!check.ok) {
    sfx.denied();
    state.log.push(check.reason);
    refresh();
    return;
  }
  playCard(state, 'player', index);
  if (state.selected >= state.player.hand.length) state.selected = Math.max(0, state.player.hand.length - 1);
  refresh();
}

function doEndTurn() {
  ensureAudio();
  if (state.screen !== 'playing' || state.turn !== 'player' || state.phase !== 'play' || busy || state.paused || state.helpOpen) return;
  busy = true;
  state.phase = 'striking';
  strike(state, 'player');
  refresh();
  if (state.screen !== 'playing') { busy = false; return; }
  later(() => foxTurn(), 950);
}

function foxTurn() {
  if (state.screen !== 'playing') { busy = false; return; }
  beginTurn(state, 'fox');
  refresh();
  later(() => foxStep(), 700);
}

function foxStep() {
  if (state.screen !== 'playing') { busy = false; refresh(); return; }
  if (state.paused) { later(() => foxStep(), 300); return; }
  const index = chooseFoxCard(state);
  if (index === -1) {
    state.phase = 'striking';
    strike(state, 'fox');
    refresh();
    if (state.screen !== 'playing') { busy = false; return; }
    later(() => {
      state.round += 1;
      beginTurn(state, 'player');
      busy = false;
      sfx.turn();
      refresh();
    }, 1000);
    return;
  }
  playCard(state, 'fox', index);
  refresh();
  if (state.screen !== 'playing') { busy = false; return; }
  later(() => foxStep(), 780);
}

const handlers = {
  playCard: doPlayCard,
  resize: () => fitStage(app),
  action(name, data) {
    ensureAudio();
    if (name === 'start') startMatch(state.difficulty);
    else if (name === 'difficulty') { state.difficulty = data.diff; sfx.click(); refresh(); }
    else if (name === 'end-turn') doEndTurn();
    else if (name === 'next-duel') { nextDuel(state); busy = false; sfx.turn(); refresh(); }
    else if (name === 'rematch') startMatch(state.difficulty);
    else if (name === 'restart') {
      clearTimers(); busy = false;
      const diff = state.difficulty;
      state = newMatch({ seed: (seed + Math.floor(Math.random() * 100000)) >>> 0, difficulty: diff });
      state.screen = 'playing';
      refresh();
    } else if (name === 'pause') {
      if (state.screen === 'playing') { state.paused = !state.paused; refresh(); }
    } else if (name === 'help') {
      state.helpOpen = !state.helpOpen;
      refresh();
    } else if (name === 'mute') {
      toggleMute();
      refresh();
    }
  },
  key(key) {
    ensureAudio();
    const k = key.toLowerCase();
    if (k === 'm') { toggleMute(); refresh(); return; }
    if (k === 'h') { state.helpOpen = !state.helpOpen; refresh(); return; }
    if (state.helpOpen) { if (key === 'Escape') { state.helpOpen = false; refresh(); } return; }
    if (k === 'p' || key === 'Escape') {
      if (state.screen === 'playing') { state.paused = !state.paused; refresh(); }
      return;
    }
    if (state.paused) return;
    if (k === 'r') { handlers.action('restart'); return; }
    if (state.screen === 'title') {
      if (key === 'Enter' || key === ' ') startMatch(state.difficulty);
      else if (key === '1') { state.difficulty = 'cub'; refresh(); }
      else if (key === '2') { state.difficulty = 'fox'; refresh(); }
      else if (key === '3') { state.difficulty = 'elder'; refresh(); }
      return;
    }
    if (state.screen === 'duel-over' || state.screen === 'match-over') {
      if (key === 'Enter' || key === ' ') {
        handlers.action(state.screen === 'match-over' ? 'rematch' : 'next-duel');
      }
      return;
    }
    if (state.turn !== 'player' || state.phase !== 'play' || busy) return;
    if (/^[1-7]$/.test(key)) {
      const index = Number(key) - 1;
      if (index < state.player.hand.length) { state.selected = index; doPlayCard(index); }
    } else if (key === 'ArrowLeft') {
      state.selected = Math.max(0, state.selected - 1);
      sfx.flip();
      refresh();
    } else if (key === 'ArrowRight') {
      state.selected = Math.min(state.player.hand.length - 1, state.selected + 1);
      sfx.flip();
      refresh();
    } else if (key === 'Enter') {
      doPlayCard(state.selected);
    } else if (key === ' ' || k === 'e') {
      doEndTurn();
    }
  },
};

attachInput(app, handlers);
draw();
if (state.shotFloater) {
  const f = state.shotFloater;
  // Static floater for the strike screenshot (no animation dependency).
  const stage = app.querySelector('.stage');
  const el = document.createElement('div');
  el.className = `floater ${f.kind}`;
  el.textContent = f.text;
  el.style.left = '640px';
  el.style.top = f.side === 'fox' ? '150px' : '452px';
  el.style.animation = 'none';
  el.style.transform = 'translate(-50%, -30px) scale(1.15)';
  el.style.opacity = '1';
  stage.appendChild(el);
}

// Exposed for headless play-tests; harmless in normal play.
window.__lantern = { get state() { return state; }, handlers, doPlayCard, doEndTurn };
