import { claimMobilePreview, mobilePreview, registerMobilePreview } from './mobile-preview.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const cards = [...document.querySelectorAll('.roll-band')];
const demos = [...document.querySelectorAll('[data-demo]')];
const progressBar = document.querySelector('.reading-progress i');
const progressLabel = document.querySelector('.reading-progress span');
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smoothstep = value => value * value * (3 - 2 * value);
let scrollFrame = 0;

// Measure natural border boxes before applying a shared height. offsetHeight
// excludes the scroll and hover transforms on the card and its wrapper.
const portfolioCards = [...document.querySelectorAll('.plist > .card-hitbox > .pcard')];
const portfolioRoot = document.querySelector('main');
export function matchCardHeights() {
  if (document.documentElement.dataset.view === 'carousel') {
    portfolioRoot.style.removeProperty('--portfolio-card-height');
    return;
  }
  // Reserve the current document height while measuring the natural cards.
  // Otherwise mobile browsers clamp scrollY when the last skill is selected.
  portfolioRoot.style.minHeight = portfolioRoot.offsetHeight + 'px';
  portfolioRoot.style.removeProperty('--portfolio-card-height');
  const height = Math.max(...portfolioCards.map(card => card.offsetHeight));
  portfolioRoot.style.setProperty('--portfolio-card-height', `${height}px`);
  portfolioRoot.style.removeProperty('min-height');
}
if (portfolioCards.length) {
  matchCardHeights();
  const contentObserver = new ResizeObserver(matchCardHeights);
  for (const card of portfolioCards) {
    for (const part of card.querySelectorAll(':scope > .stage, :scope > .pinfo')) {
      contentObserver.observe(part);
    }
  }
}

// Oil's observed scroll-position mapping. The outer wrapper rolls; the inner card lifts.
function renderScroll() {
  scrollFrame = 0;
  const height = innerHeight;
  const bands = document.documentElement.dataset.view === 'carousel' ? [] : cards;
  for (const card of bands) {
    const parent = card.offsetParent;
    if (!parent) continue;
    const top = card.offsetTop + parent.getBoundingClientRect().top;
    const local = clamp((height - top) / (height + card.offsetHeight));
    const entering = smoothstep(clamp((0.3 - local) / 0.3));
    const leaving = smoothstep(clamp((local - 0.7) / 0.3));
    const style = card.style;
    style.setProperty('--roll-origin-y', entering > 0 ? '4%' : leaving > 0 ? '96%' : '50%');
    style.setProperty('--roll-angle', `${-14 * entering + 28 * leaving}deg`);
    style.setProperty('--roll-angle-mobile', `${-9 * entering + 18 * leaving}deg`);
    style.setProperty('--roll-y', `${6 * entering - 10 * leaving}px`);
    style.setProperty('--roll-opacity', 1 - 0.1 * entering - 0.14 * leaving);
    card.classList.toggle('is-scroll-active', top < height * 2 && top + card.offsetHeight > -height);
  }
  const progress = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - height));
  progressBar.style.transform = `scaleY(${progress})`;
  progressLabel.textContent = String(Math.round(progress * 100)).padStart(2, '0');
}
function scheduleScroll() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(renderScroll);
}
addEventListener('scroll', scheduleScroll, { passive: true });
addEventListener('resize', scheduleScroll, { passive: true });
new ResizeObserver(scheduleScroll).observe(document.body);

const labels = {
  collage: ['01 / 照片片段', '02 / 找到语义锚点', '03 / 完成手绘拼贴'],
  blue: ['01 / 提炼观点', '02 / 找到物理动作', '03 / 让观点成为画面'],
};
const states = new Map(demos.map(element => [element, {
  elapsed: 0, visible: false, last: 0, frame: 0, step: -1, mobileRunning: false,
}]));
function drawDemo(element, state, now) {
  state.frame = 0;
  if (!state.visible || document.hidden || reduceMotion.matches) return;
  if (state.last) state.elapsed += Math.min(now - state.last, 100);
  if (state.elapsed >= 12000 && element.hasAttribute('data-process')) {
    element.removeAttribute('data-process');
    syncDemo(element);
    return;
  }
  state.last = now;
  const progress = (state.elapsed % 12000) / 12000;
  const step = progress < 0.2 ? 0 : progress < 0.48 ? 1 : 2;
  element.style.setProperty('--demo-progress', clamp(progress / 0.65));
  if (step !== state.step) {
    element.dataset.step = step;
    element.querySelector('.demo-step').textContent = labels[element.dataset.demo][step];
    state.step = step;
  }
  if (mobilePreview.matches && state.elapsed >= 9000) {
    element.dataset.active = 'false';
    return;
  }
  state.frame = requestAnimationFrame(time => drawDemo(element, state, time));
}
function syncDemo(element) {
  const state = states.get(element);
  const playing = mobilePreview.matches ? state.mobileRunning && state.elapsed < 9000
    : document.documentElement.dataset.view !== 'carousel' || element.hasAttribute('data-process');
  const active = state.visible && playing && !document.hidden && !reduceMotion.matches;
  element.dataset.active = String(active);
  cancelAnimationFrame(state.frame);
  state.frame = 0;
  state.last = 0;
  if (reduceMotion.matches) {
    element.dataset.step = '2';
    element.querySelector('.demo-step').textContent = labels[element.dataset.demo][2];
  } else if (active) {
    state.frame = requestAnimationFrame(time => drawDemo(element, state, time));
  }
}
const observer = new IntersectionObserver(entries => {
  entries.forEach(({ target, isIntersecting }) => {
    states.get(target).visible = isIntersecting;
    syncDemo(target);
  });
});
for (const element of demos) {
  element.dataset.active = 'false';
  observer.observe(element);
  element.addEventListener('railchange', () => {
    element.removeAttribute('data-process');
    syncDemo(element);
  });
  const state = states.get(element);
  const resetProgress = () => {
    state.elapsed = 0;
    state.step = -1;
    element.dataset.step = '0';
    element.querySelector('.demo-step').textContent = labels[element.dataset.demo][0];
    element.style.setProperty('--demo-progress', 0);
    element.getAnimations({ subtree: true }).forEach(animation => { animation.currentTime = 0; });
  };
  const replay = () => {
    if (document.documentElement.dataset.view === 'carousel') {
      element.setAttribute('data-process', '');
      element.style.setProperty('--process-scale', Math.min(1.6, element.clientWidth / 360, (element.clientHeight - 64) / 232));
    }
    if (mobilePreview.matches) {
      state.mobileRunning = true;
      resetProgress();
    } else {
      state.elapsed = 0;
      state.step = -1;
      element.getAnimations({ subtree: true }).forEach(animation => { animation.currentTime = 0; });
    }
    syncDemo(element);
  };
  registerMobilePreview(element, {
    start: replay,
    stop() {
      state.mobileRunning = false;
      resetProgress();
      element.removeAttribute('data-process');
      syncDemo(element);
    },
  });
  mobilePreview.addEventListener('change', syncDemo.bind(null, element));
  element.querySelector('.replay').addEventListener('click', () => {
    claimMobilePreview(element, true);
    replay();
  });
}
document.addEventListener('visibilitychange', () => demos.forEach(syncDemo));
reduceMotion.addEventListener('change', () => {
  demos.forEach(element => {
    states.get(element).elapsed = 0;
    states.get(element).step = -1;
    syncDemo(element);
  });
  scheduleScroll();
});
renderScroll();

