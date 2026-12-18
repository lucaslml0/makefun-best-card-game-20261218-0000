// Keyboard + mouse wiring (click covers touch taps too). All decisions live
// in main.js handlers; this module only translates DOM events into calls.

export function attachInput(app, handlers) {
  app.addEventListener('click', (event) => {
    const slot = event.target.closest('[data-hand-index]');
    if (slot) {
      handlers.playCard(Number(slot.dataset.handIndex));
      return;
    }
    const btn = event.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    handlers.action(btn.dataset.action, btn.dataset);
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === ' ' || key === 'ArrowLeft' || key === 'ArrowRight') event.preventDefault();
    if (event.repeat) return;
    handlers.key(key);
  });

  window.addEventListener('resize', () => handlers.resize());
}
