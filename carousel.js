import { matchCardHeights } from './motion.js?v=mobile-preview';
import { carousel, createRail } from './carousel-rail.js?v=work-sync';

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const ease = 'cubic-bezier(.18,.78,.18,1)';
const rails = [...document.querySelectorAll('#video, #work, #skills')].map(section => createRail(section, queueNavigation));
const header = document.querySelector('.site-header');
const dock = document.querySelector('.view-switch');
const modes = [...dock.querySelectorAll('[data-mode]')];
const arrows = [...dock.querySelectorAll('[data-step]')];
const main = document.querySelector('main');
for (const icon of main.querySelectorAll('.pcard .go .arr')) {
  icon.setAttribute('aria-hidden', 'true');
}
const headerHeight = () => header.getBoundingClientRect().height;
const pageCenter = () => (innerHeight + headerHeight() - dock.offsetHeight) / 2;
let scrollFrame;
let switchAnimation;

function visibleRail() {
  return rails.find(rail => rail.section.getBoundingClientRect().bottom > pageCenter()) || rails.at(-1);
}

function closestCard(rail) {
  const center = pageCenter();
  const distances = rail.cards.map(card => {
    const rect = card.getBoundingClientRect();
    return Math.abs((rect.top + rect.bottom) / 2 - center);
  });
  return distances.indexOf(Math.min(...distances));
}

function updateNavigation() {
  scrollFrame = 0;
  const center = pageCenter();
  const outside = rails[0].section.getBoundingClientRect().top > center
    || rails.at(-1).section.getBoundingClientRect().bottom < center;
  dock.classList.toggle('off', outside);
  dock.inert = outside;
}

function queueNavigation() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateNavigation);
}

function alignView(rail, index) {
  const sectionTop = rail.section.getBoundingClientRect().top;
  // Use layout coordinates before the next scroll frame updates the 3D tilt.
  const box = rail.cards[index].parentElement;
  const y = carousel() ? sectionTop - headerHeight()
    : box.offsetParent.getBoundingClientRect().top + box.offsetTop + box.offsetHeight / 2 - pageCenter();
  scrollBy({top:y, behavior:'instant'});
}

function applyView(view, anchor) {
  root.dataset.view = view;
  for (const button of modes) {
    button.setAttribute('aria-pressed', String(view === button.dataset.mode));
  }
  for (const arrow of arrows) arrow.inert = !carousel();
  for (const rail of rails) rail.arrange(rail === anchor?.rail ? anchor.index : rail.current());
  matchCardHeights();
  if (anchor) alignView(anchor.rail, anchor.index);
  updateNavigation();
}

// A two-project rail shows each edge of the other cover. Both edges return
// to the same print when the list opens.
function measureCovers(rail) {
  const frames = [...rail.frames, ...rail.echoes];
  return frames.map((frame, index) => {
    const shown = frame.getBoundingClientRect().width > 0;
    const source = shown ? frame : rail.frames[index % rail.frames.length];
    // Transfer the portrait itself, independently of the wide paper mount.
    const portrait = source.classList.contains('work-film-portrait');
    const visual = source.querySelector('.rail-art, .work-film-frame');
    const bounds = portrait ? visual : source;
    const rect = bounds.getBoundingClientRect();
    const visible = rect.right > 0 && rect.left < innerWidth && rect.top < innerHeight && rect.bottom > 0;
    return {
      rect, visible, shown,
      opacity: Number(source.style.opacity || 1),
      crop: portrait ? 'none' : visual.style.transform || 'none'
    };
  });
}

function moveCover(layer, frame, from, to, selected) {
  const first = from.rect;
  const last = to.rect;
  const width = Math.max(1, first.width, last.width);
  const portrait = frame.classList.contains('work-film-portrait');
  const height = width * (portrait ? 16 / 9 : 9 / 16);
  const copy = document.createElement('div');
  copy.className = 'rail-frame';
  copy.dataset.project = frame.dataset.project;
  const still = frame.querySelector('.rail-art');
  const visual = still ? still.cloneNode(true) : document.createElement('div');
  if (!still) {
    visual.className = 'rail-art';
    visual.append(frame.querySelector('.work-film-cover').cloneNode(false));
  }
  for (const image of visual.querySelectorAll('img')) image.loading = 'eager';
  copy.append(visual);
  copy.style.width = width + 'px';
  if (portrait) copy.style.aspectRatio = '9 / 16';
  copy.style.zIndex = selected ? '1' : '2';
  layer.append(copy);

  function keyframe({rect, opacity, shown}) {
    const scale = Math.max(.01, rect.width / width);
    return {
      transform:`translate3d(${rect.left}px,${rect.top}px,0) scale(${scale},${rect.height / height})`,
      borderRadius:`${Math.min(14, Math.max(7, innerWidth * .0085)) / scale}px`,
      opacity:shown ? opacity : 0
    };
  }
  const timing = {duration:550, easing:'cubic-bezier(.32,0,.13,1)', fill:'both'};
  const start = keyframe(from);
  const end = keyframe(to);
  const frames = [start];
  if (!from.shown) frames.push({opacity:1, offset:.12});
  if (!to.shown) frames.push({opacity:1, offset:.88});
  frames.push(end);
  visual.animate([{transform:from.crop},{transform:to.crop}], timing);
  return copy.animate(frames, timing);
}

function animateSwitch(rail, index, before) {
  const after = measureCovers(rail);
  const layer = document.createElement('div');
  layer.className = 'transfer';
  layer.setAttribute('aria-hidden','true');
  const moving = [];
  const frames = [...rail.frames, ...rail.echoes];
  frames.forEach((frame, i) => {
    if (!before[i].visible && !after[i].visible && i !== index) return;
    moving.push(moveCover(layer, frame, before[i], after[i], i === index));
  });
  document.body.append(layer);
  rail.list.classList.add('reflowing');
  const entering = carousel() ? '.current .pinfo, .rail-counter' : 'article';
  for (const part of rail.section.querySelectorAll(entering)) {
    const rise = carousel() ? 'translateY(9px)' : 'none';
    moving.push(part.animate([{opacity:0,transform:rise},{opacity:1,transform:'none'}],
      {duration:310, delay:235, easing:ease, fill:'backwards'}));
  }
  const finish = () => {
    if (switchAnimation !== finish) return;
    switchAnimation = null;
    layer.remove();
    rail.list.classList.remove('reflowing');
    root.classList.remove('switching');
    for (const animation of moving) animation.cancel();
  };
  switchAnimation = finish;
  moving[0].finished.then(finish, finish);
}

function switchTo(view) {
  if (view === root.dataset.view || dock.inert) return;
  switchAnimation?.();
  const rail = visibleRail();
  const index = carousel() ? rail.current() : closestCard(rail);
  if (reduce.matches) {
    applyView(view, {rail, index});
    return;
  }
  const before = measureCovers(rail);
  root.classList.add('switching');
  applyView(view, {rail, index});
  animateSwitch(rail, index, before);
}

for (const button of modes) button.addEventListener('click', () => switchTo(button.dataset.mode));
for (const arrow of arrows) arrow.addEventListener('click', () => visibleRail().move(Number(arrow.dataset.step)));
addEventListener('resize', () => switchAnimation?.());
addEventListener('wheel', event => {
  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) switchAnimation?.();
}, {passive:true});
addEventListener('touchmove', () => switchAnimation?.(), {passive:true});
reduce.addEventListener('change', () => switchAnimation?.());
document.addEventListener('keydown', event => {
  if (!carousel() || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || dock.inert || document.querySelector('dialog[open], [popover], .winter-diary-card-image-open')) return;
  if (!['ArrowRight','ArrowLeft'].includes(event.key)) return;
  event.preventDefault();
  const rail = rails.find(item => item.section.contains(event.target)) || visibleRail();
  rail.move(event.key === 'ArrowRight' ? 1 : -1);
});

function followLink() {
  if (!carousel()) return;
  const id = location.hash.slice(1);
  for (const rail of rails) {
    const index = rail.cards.findIndex(card => card.id === id);
    if (index < 0) continue;
    switchAnimation?.();
    rail.arrange(index);
    alignView(rail, index);
  }
}

const initial = new URLSearchParams(location.search).get('view');
applyView(initial === 'carousel' ? 'carousel' : 'cards');
followLink();
addEventListener('hashchange', followLink);
addEventListener('scroll', queueNavigation, {passive:true});
new ResizeObserver(queueNavigation).observe(main);
addEventListener('resize', queueNavigation);
