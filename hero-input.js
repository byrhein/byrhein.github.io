// Pointer capture handles release outside the drawing. Vertical touch scrolling stays native.
export function bindPushInput(button, { canStart, onHold, onTap }) {
  let pointer = null;
  const keys = new Set();
  let held = false;
  function notify() {
    const next = pointer !== null || keys.size > 0;
    if (next !== held) { held = next; onHold(held); }
  }
  function cancel() {
    const captured = pointer;
    pointer = null;
    keys.clear();
    if (captured !== null && button.hasPointerCapture(captured)) button.releasePointerCapture(captured);
    notify();
  }
  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || !canStart()) return;
    pointer = event.pointerId;
    button.setPointerCapture(pointer);
    notify();
  });
  const release = event => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
    notify();
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => button.addEventListener(type, release));
  button.addEventListener('keydown', event => {
    if (!['Space', 'Enter'].includes(event.code)) return;
    event.preventDefault();
    if (event.repeat || !canStart()) return;
    keys.add(event.code);
    notify();
  });
  button.addEventListener('keyup', event => {
    if (!['Space', 'Enter'].includes(event.code)) return;
    event.preventDefault();
    keys.delete(event.code);
    notify();
  });
  // Screen readers may activate a native button without pointer or key events.
  button.addEventListener('click', event => {
    if (event.detail === 0 && !held && canStart()) onTap();
  });
  button.addEventListener('blur', cancel);
  window.addEventListener('blur', cancel);
  return { cancel };
}
