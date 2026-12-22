const dot = document.createElement('div');
dot.className = 'cursor-follower';
dot.setAttribute('aria-hidden', 'true');
dot.dataset.visible = 'false';
document.body.append(dot);

const allowed = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)');
const outro = document.querySelector('#about');
const portal = document.querySelector('#outro-portal');
let active = false, initialized = false, frame = 0, last = 0;
let x = 0, y = 0, targetX = 0, targetY = 0;

function paint() {
  dot.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
}
function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  last = 0;
}
function updateVisibility() {
  const target = active ? document.elementFromPoint(targetX, targetY) : null;
  const pastOutro = portal && !portal.hidden && targetY >= portal.getBoundingClientRect().top;
  const blocked = pastOutro || target?.closest('.site-header-shell, .site-footer') || outro?.dataset.reveal === 'full';
  const visible = allowed.matches && active && !document.hidden && !blocked;
  dot.dataset.visible = String(visible);
  if (!visible) {
    stop();
    if (active) { x = targetX; y = targetY; paint(); }
  }
  return visible;
}
function tick(now) {
  frame = 0;
  if (!updateVisibility()) return;
  const delta = last ? Math.min((now - last) / 1000, .05) : 1 / 60;
  last = now;
  const follow = 1 - Math.exp(-14 * delta);
  x += (targetX - x) * follow;
  y += (targetY - y) * follow;
  const moving = Math.hypot(targetX - x, targetY - y) > .1;
  if (!moving) { x = targetX; y = targetY; last = 0; }
  paint();
  if (moving) frame = requestAnimationFrame(tick);
}
function refresh() {
  if (!updateVisibility()) return;
  if (!frame) frame = requestAnimationFrame(tick);
}
function reset() {
  active = false;
  initialized = false;
  dot.dataset.visible = 'false';
  stop();
}
document.addEventListener('pointermove', event => {
  if (!allowed.matches || event.pointerType !== 'mouse') { reset(); return; }
  active = true;
  targetX = event.clientX;
  targetY = event.clientY;
  if (!initialized) {
    x = targetX; y = targetY; initialized = true; paint();
  }
  refresh();
}, { passive: true });
document.addEventListener('pointerout', event => { if (!event.relatedTarget) reset(); });
document.addEventListener('pointerdown', event => { if (event.pointerType !== 'mouse') reset(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
addEventListener('blur', reset);
addEventListener('scroll', refresh, { passive: true, capture: true });
addEventListener('resize', refresh, { passive: true });
allowed.addEventListener('change', reset);
if (outro) new MutationObserver(refresh).observe(outro, { attributes: true, attributeFilter: ['data-reveal'] });
