const segments = 8;
const length = 42;
const originX = 32;

export function mountCord(grip, toggle) {
  const cord = grip.parentElement;
  const rope = cord.querySelector('.cord-rope');
  const bead = cord.querySelector('.cord-bead');
  const desktop = matchMedia('(min-width: 601px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const points = Array.from({ length: segments + 1 }, (_, i) => ({
    x: originX, y: length * i / segments, lastX: originX, lastY: length * i / segments
  }));
  const tip = points[segments];
  let frame = 0, lastTime = 0, lastStep = 1 / 60;
  let drag = null, suppressUntil = 0;
  const phase = Math.random() * 2 * Math.PI;

  function draw() {
    let path = 'M32 0';
    for (let i = 1; i < segments; i++) {
      const p = points[i], next = points[i + 1];
      path += ' Q' + p.x + ' ' + p.y + ' ' + (p.x + next.x) / 2 + ' ' + (p.y + next.y) / 2;
    }
    rope.setAttribute('d', path + ' L' + tip.x + ' ' + tip.y);
    bead.setAttribute('cx', tip.x);
    bead.setAttribute('cy', tip.y);
    grip.style.transform = 'translate(' + (tip.x - 23) + 'px,' + (tip.y - 23) + 'px)';
  }

  function step(now) {
    const dt = lastTime ? Math.max(.004, Math.min(.04, (now - lastTime) / 1000)) : 1 / 60;
    const damping = dt / lastStep * .94 ** (dt * 60);
    const time = now / 1000 + phase;
    const wind = drag ? 0 : 185 * (.55 + .45 * Math.sin(time * .37 + .8)) *
      (.52 * Math.sin(time * 1.45) + .33 * Math.sin(time * .83 + 1.9) + .15 * Math.sin(time * 2.35 + .5));
    lastTime = now;
    lastStep = dt;
    for (let i = 1; i <= segments; i++) {
      const p = points[i];
      if (p === tip && drag) continue;
      const vx = (p.x - p.lastX) * damping, vy = (p.y - p.lastY) * damping;
      p.lastX = p.x;
      p.lastY = p.y;
      p.x += vx + wind * i / segments * dt * dt;
      p.y += vy + 1250 * dt * dt;
    }
    for (let pass = 0; pass < 20; pass++) {
      for (let i = 1; i <= segments; i++) {
        const a = points[i - 1], b = points[i];
        const dx = b.x - a.x, dy = b.y - a.y;
        const error = .5 * (1 - length / segments / (Math.hypot(dx, dy) || .001));
        if (i > 1) { a.x += dx * error; a.y += dy * error; }
        if (b !== tip || !drag) { b.x -= dx * error; b.y -= dy * error; }
      }
    }
    draw();
    frame = requestAnimationFrame(step);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    lastTime = 0;
    lastStep = 1 / 60;
    drag = null;
    points.forEach((p, i) => {
      p.x = p.lastX = originX;
      p.y = p.lastY = length * i / segments;
    });
    draw();
    if (desktop.matches && !document.hidden && !reduced.matches) frame = requestAnimationFrame(step);
  }

  function tap() {
    toggle();
    if (!reduced.matches) { tip.lastY -= 14; tip.lastX -= 1.8; }
  }

  grip.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    event.preventDefault();
    cord.classList.remove('is-dropping');
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: tip.x, startY: tip.y, moved: 0, fired: false };
    grip.setPointerCapture(event.pointerId);
  });
  grip.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    const x = drag.startX - originX + dx, y = Math.max(0, drag.startY + dy);
    const distance = Math.hypot(x, y);
    const scale = Math.min(1, (length + 22) / (distance || 1));
    tip.x = tip.lastX = originX + x * scale;
    tip.y = tip.lastY = y * scale;
    if (reduced.matches) {
      points.forEach((p, i) => {
        p.x = originX + x * scale * i / segments;
        p.y = y * scale * i / segments;
      });
    }
    draw();
    if (!drag.fired && distance >= length + 16) drag.fired = true;
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    const shouldToggle = event.type === 'pointerup' && drag.fired;
    const isTap = event.type === 'pointerup' && !drag.fired && drag.moved < 8;
    drag = null;
    suppressUntil = performance.now() + 400;
    if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId);
    if (shouldToggle) toggle();
    else if (isTap) tap();
    if (reduced.matches) syncMotion();
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) grip.addEventListener(type, release);
  grip.addEventListener('click', event => {
    if (!event.detail || performance.now() >= suppressUntil) tap();
  });
  for (const query of [desktop, reduced]) query.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  cord.addEventListener('animationend', () => {
    cord.classList.remove('is-dropping');
    if (!drag) { tip.lastX -= 3.5; tip.lastY -= 8; }
  }, { once: true });
  cord.hidden = false;
  cord.classList.add('is-dropping');
  syncMotion();
}
