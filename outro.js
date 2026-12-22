const section = document.querySelector('#about');
const portal = document.querySelector('#outro-portal');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 760px)');
const contrast = matchMedia('(forced-colors: active)');

async function initOutro() {
  if (!section || !portal) return;
  await document.fonts.load('500 100px "Josefin Sans"');
  const wordmark = portal.querySelector('.outro-wordmark');
  const source = portal.querySelector('.outro-source');
  const reveal = portal.querySelector('.outro-reveal');
  const trigger = document.createElement('span');
  trigger.className = 'outro-entrance-trigger';
  trigger.setAttribute('aria-hidden', 'true');
  portal.append(trigger);
  let visible = false, entranceVisible = false, full = false;
  let entrance = null, entranceStarted = false;
  let frame = 0, last = 0, x = 0, y = 0, radius = 0, targetX = 0, targetY = 0, targetRadius = 0;
  const phase = value => { section.dataset.phase = value; };

  function fitLettering() {
    wordmark.style.fontSize = '100px';
    const width = source.getBoundingClientRect().width;
    const edge = Math.min(32, Math.max(14, innerWidth * .018));
    wordmark.style.fontSize = `${100 * (portal.clientWidth - edge * 2 - 1) / width}px`;
    const bounds = wordmark.getBoundingClientRect();
    portal.style.setProperty('--outro-ink-height', `${bounds.height}px`);
    const frame = portal.getBoundingClientRect();
    const chinese = reveal.querySelector('.outro-chinese');
    chinese.style.removeProperty('font-size');
    const chineseSize = parseFloat(getComputedStyle(chinese).fontSize);
    const naturalWidth = chinese.getBoundingClientRect().width;
    const availableWidth = frame.width - edge * 2;
    if (naturalWidth > availableWidth) chinese.style.fontSize = `${chineseSize * (availableWidth - 24) / (naturalWidth - 24)}px`;
    const chineseHeight = chinese.getBoundingClientRect().height;
    const center = bounds.top + bounds.height / 2 - frame.top;
    const alignedCenter = Math.max(chineseHeight / 2 + 8, Math.min(center, frame.height - chineseHeight / 2 - 8));
    reveal.style.setProperty('--outro-text-center', `${alignedCenter}px`);
  }
  function finishEntrance() {
    entrance?.cancel();
    entrance = null;
    entranceStarted = true;
    section.dataset.entrance = 'ready';
    phase('ready');
  }
  function resetEntrance() {
    if (reduced.matches || contrast.matches) return;
    entrance?.cancel();
    entrance = null;
    entranceStarted = false;
    section.dataset.entrance = 'waiting';
    phase('waiting');
  }
  function beginEntrance() {
    if (entranceStarted) return;
    entranceStarted = true;
    if (reduced.matches || contrast.matches) {
      finishEntrance();
      return;
    }
    section.dataset.entrance = 'playing';
    phase('entering');
    const animation = portal.querySelector('.outro-english').animate([
      { opacity: 0, transform: 'translateY(30px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { duration: 1200, easing: 'cubic-bezier(.45, 0, .2, 1)' });
    entrance = animation;
    animation.finished.then(() => {
      if (entrance !== animation) return;
      entrance = null;
      section.dataset.entrance = 'ready';
      phase('ready');
    }).catch(() => {});
  }
  function paintReveal() {
    reveal.style.clipPath = `circle(${radius.toFixed(2)}px at ${x.toFixed(2)}px ${y.toFixed(2)}px)`;
    reveal.style.visibility = radius > 0 ? 'visible' : 'hidden';
  }
  function tick(now) {
    frame = 0;
    const delta = last ? Math.min((now - last) / 1000, .05) : 1 / 60;
    last = now;
    const follow = 1 - Math.exp(-28 * delta);
    x += (targetX - x) * follow;
    y += (targetY - y) * follow;
    radius += (targetRadius - radius) * (1 - Math.exp(-22 * delta));
    const unsettled = Math.hypot(targetX - x, targetY - y) > .1 || Math.abs(targetRadius - radius) > .1;
    if (!unsettled) { x = targetX; y = targetY; radius = targetRadius; last = 0; }
    paintReveal();
    if (unsettled && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (reduced.matches) {
      x = targetX; y = targetY; radius = targetRadius; paintReveal();
    } else if (!frame) frame = requestAnimationFrame(tick);
  }
  function closeReveal(immediate = false) {
    full = false;
    portal.setAttribute('aria-expanded', 'false');
    portal.setAttribute('aria-label', '查看中文寄语');
    section.dataset.reveal = 'closed';
    targetRadius = 0;
    if (immediate) {
      cancelAnimationFrame(frame); frame = 0; last = 0; radius = 0; paintReveal();
    } else wake();
  }
  function showFull() {
    if (contrast.matches) return;
    finishEntrance();
    const rect = portal.getBoundingClientRect();
    targetX = rect.width / 2; targetY = rect.height / 2;
    targetRadius = Math.hypot(rect.width, rect.height) / 2 + 2;
    if (!radius) { x = targetX; y = targetY; }
    full = true;
    portal.setAttribute('aria-expanded', 'true');
    portal.setAttribute('aria-label', '返回 Keep pushing');
    section.dataset.reveal = 'full';
    wake();
  }
  function showLocal(event) {
    if (section.dataset.phase !== 'ready' || reduced.matches || contrast.matches || full || event.buttons || event.pointerType === 'touch') return;
    const rect = portal.getBoundingClientRect();
    targetX = event.clientX - rect.left; targetY = event.clientY - rect.top;
    targetRadius = Math.max(80, Math.min(175, rect.width * .20, rect.height * .35));
    if (!radius) { x = targetX; y = targetY; }
    section.dataset.reveal = 'local';
    wake();
  }

  phase('waiting');
  section.dataset.entrance = 'waiting';
  section.dataset.reveal = 'closed';
  section.dataset.enhanced = 'true';
  portal.hidden = false;
  fitLettering();
  portal.addEventListener('pointermove', showLocal, { passive: true });
  portal.addEventListener('pointerleave', () => { if (!full) closeReveal(); });
  portal.addEventListener('click', () => { if (full) closeReveal(); else showFull(); });
  portal.addEventListener('keydown', event => { if (event.key === 'Escape') closeReveal(); });
  portal.addEventListener('blur', () => closeReveal());
  document.addEventListener('pointerdown', event => { if (full && !portal.contains(event.target)) closeReveal(); }, { passive: true });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .2;
    if (!visible) closeReveal(true);
  }, { threshold: [0, .2] }).observe(portal);
  new IntersectionObserver(([entry]) => {
    entranceVisible = entry.isIntersecting && entry.intersectionRatio >= .4;
    if (entranceVisible && !document.hidden) beginEntrance();
    else if (!entry.isIntersecting) { resetEntrance(); closeReveal(true); }
  }, { threshold: [0, .4] }).observe(trigger);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) closeReveal(true);
    else if (entranceVisible) beginEntrance();
  });
  addEventListener('blur', () => closeReveal(true));
  addEventListener('resize', () => {
    if (entrance) finishEntrance();
    fitLettering(); closeReveal(true);
  }, { passive: true });
  addEventListener('scroll', () => { if (!full && radius) closeReveal(true); }, { passive: true });
  compact.addEventListener('change', fitLettering);
  reduced.addEventListener('change', () => { if (reduced.matches) finishEntrance(); closeReveal(true); });
  contrast.addEventListener('change', () => { if (contrast.matches) finishEntrance(); closeReveal(true); });
  if (reduced.matches || contrast.matches) finishEntrance();
}

initOutro().catch(error => {
  delete section.dataset.enhanced;
  portal.hidden = true;
  console.warn('Outro uses its readable text fallback:', error.message);
});
