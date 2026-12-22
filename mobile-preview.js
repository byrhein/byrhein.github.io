export const mobilePreview = matchMedia('(max-width: 760px) and (pointer: coarse) and (hover: none) and (any-hover: none)');

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
const previews = new Map();
const dwell = 600;
let active, dismissed, visible, timer, events, observer, resize;
let hasFocus = true, touching = false, manual = false;

function stopActive() {
  const previous = active;
  active = null;
  manual = false;
  if (previous) previews.get(previous).stop();
}

function selectedStage(preferred) {
  if (!hasFocus || document.hidden || root.hasAttribute('data-opening')
      || document.querySelector('dialog[open], .work-film-frame[popover], .winter-diary-card-image-open')) return null;
  const viewport = window.visualViewport;
  const top = Math.max(viewport?.offsetTop || 0, document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0);
  const bottom = (viewport?.offsetTop || 0) + (viewport?.height || innerHeight)
    - (document.querySelector('.view-switch:not(.off)')?.offsetHeight || 0);
  const center = (top + bottom) / 2;
  let closest = null;
  let distance = Infinity;
  for (const stage of previews.keys()) {
    if (stage.closest('.moving, .dragging, .switching') || stage.hasAttribute('aria-hidden')) continue;
    const rect = stage.getBoundingClientRect();
    const covered = Math.min(bottom, rect.bottom) - Math.max(top, rect.top);
    if (!rect.height || covered < rect.height * (stage === preferred ? .45 : .6)) continue;
    if (stage === preferred) return stage;
    const offset = Math.abs((rect.top + rect.bottom) / 2 - center);
    if (offset >= distance) continue;
    closest = stage;
    distance = offset;
  }
  return closest;
}

function refresh() {
  if (!mobilePreview.matches) return;
  clearTimeout(timer);
  visible = selectedStage(manual ? active : null);
  if (visible && dismissed && visible !== dismissed) dismissed = null;
  if (active && active !== visible) stopActive();
  if (touching || !visible || active || visible === dismissed || reduced.matches) return;
  const candidate = visible;
  timer = setTimeout(() => {
    if (candidate !== selectedStage() || candidate === dismissed || reduced.matches) return;
    active = candidate;
    previews.get(candidate).start();
  }, dwell);
}

export function registerMobilePreview(stage, preview) {
  previews.set(stage, preview);
  observer?.observe(stage);
  stage.addEventListener('railstop', () => {
    if (!mobilePreview.matches) return;
    clearTimeout(timer);
    if (active === stage) stopActive();
  });
  stage.addEventListener('railsettled', refresh);
  stage.addEventListener('railchange', refresh);
}

export function claimMobilePreview(stage, playing) {
  if (!mobilePreview.matches) return;
  clearTimeout(timer);
  if (playing) {
    if (active !== stage) stopActive();
    dismissed = null;
    manual = true;
    active = stage;
  } else {
    if (active === stage) {
      active = null;
      manual = false;
    }
    dismissed = stage;
  }
}

function configure() {
  clearTimeout(timer);
  events?.abort();
  observer?.disconnect();
  resize?.disconnect();
  touching = false;
  if (!mobilePreview.matches) {
    stopActive();
    visible = dismissed = null;
    observer = null;
    return;
  }
  events = new AbortController();
  const options = { signal: events.signal, passive: true };
  const trackTouch = event => {
    touching = event.touches.length > 0;
    refresh();
  };
  window.addEventListener('touchstart', trackTouch, options);
  window.addEventListener('touchend', trackTouch, options);
  window.addEventListener('touchcancel', trackTouch, options);
  window.addEventListener('scroll', refresh, options);
  window.addEventListener('resize', refresh, options);
  window.visualViewport?.addEventListener('resize', refresh, options);
  window.addEventListener('blur', () => { hasFocus = false; refresh(); }, options);
  window.addEventListener('focus', () => { hasFocus = true; refresh(); }, options);
  window.addEventListener('pagehide', () => { clearTimeout(timer); stopActive(); }, options);
  window.addEventListener('pageshow', refresh, options);
  document.addEventListener('visibilitychange', refresh, options);
  reduced.addEventListener('change', () => {
    stopActive();
    refresh();
  }, options);
  observer = new IntersectionObserver(refresh, { threshold: [0, .6, 1] });
  for (const stage of previews.keys()) observer.observe(stage);

  resize = new MutationObserver(refresh);
  resize.observe(root, { attributeFilter: ['class', 'data-opening', 'data-view'] });
  const overlayTriggers = new Map([
    ['#film-viewer', 'open'],
    ['#winter-diary-card', 'class'],
    ['[data-showroom-preview] .work-film-frame', 'popover'],
  ]);
  for (const [selector, attribute] of overlayTriggers) {
    const trigger = document.querySelector(selector);
    if (trigger) resize.observe(trigger, { attributeFilter: [attribute] });
  }
  refresh();
}

configure();
mobilePreview.addEventListener('change', configure);
