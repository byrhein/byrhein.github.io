import { dockPen, penReady } from './opening/pen.js';
import { fade, mix } from './opening/easing.js';
import { poseAt, advanceMotion } from './hero-model.js';
import { createFigureRenderer } from './hero-art.js';
import { bindPushInput } from './hero-input.js';
import { createInkParticles } from './hero-particles.js';
import { createSprouts } from './hero-growth.js';
import { createSketchRoute, coverOrigin } from './hero-route.js';
import { groundAt } from './hero-ground.js';
import { createMountains } from './hero-mountains.js';

const stage = document.querySelector('.sisyphus-stage');
const svg = stage.querySelector('svg');
const slope = stage.querySelector('.slope-frame');
const world = stage.querySelector('.journey-world');
const traveller = stage.querySelector('.traveller');
const button = stage.querySelector('.journey-interaction');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const nib = stage.querySelector('.drawing-pen');
let opening = document.documentElement.hasAttribute('data-opening');
let renderPen;
const state = { distance: opening ? 658 : 0, effort: 0 };
let last = null, frame = 0, visible = false, assisting = false;
let elapsed = opening ? 3 : 0, camera = 0;
let hoveredSprout = null, focusedSprout = null;
const entrance = 2.8;
const origin = -380;
const drawFigure = createFigureRenderer(stage);
const ink = createInkParticles(traveller, x => groundAt(x + origin));
const sprouts = createSprouts(traveller, x => groundAt(x + origin), -origin);
const mountains = createMountains(svg);
const route = createSketchRoute(stage.querySelector('.terrain'), stage.querySelector('.drawing-pen'));
slope.setAttribute('transform', 'translate(40 390) rotate(-18) scale(1.15)');

const input = bindPushInput(button, {
  canStart: () => visible && elapsed >= entrance && !reduced.matches && !document.hidden,
  onHold: value => {
    assisting = value;
    stage.dataset.assisting = String(value);
    button.setAttribute('aria-pressed', String(value));
  },
  onTap: () => { state.effort = Math.max(.45, state.effort); },
});

function followWalker(distance, dt, still) {
  const trailRoom = still ? 80 : 80 * Math.max(0, Math.min(1, (distance - 730) / 250));
  const target = (innerWidth <= 760 ? 230 : 270) + trailRoom;
  const goal = Math.max(0, distance + origin - target);
  if (still) camera = goal;
  else camera += (goal - camera) * (1 - Math.exp(-9 * dt));
  return goal;
}

function render(dt = 0) {
  if (opening) return;
  const still = reduced.matches;
  const distance = still ? 760 : state.distance;
  const entered = still || elapsed >= entrance;
  const blank = !still && elapsed <= .2;
  const actorX = distance + origin;
  const goal = followWalker(distance, dt, still);
  mountains.render(camera, elapsed, still);
  world.setAttribute('transform', `translate(${-camera} 0)`);
  traveller.setAttribute('transform', `translate(${actorX} 0)`);
  traveller.setAttribute('visibility', blank ? 'hidden' : 'visible');
  const tip = route.render(Math.max(0, distance - 40), camera, blank, still);
  renderPen?.(dt);
  const pose = poseAt(distance, state.effort, x => groundAt(actorX + x));
  const stone = drawFigure(pose);
  if (entered) {
    sprouts.update(dt, distance, pose, still, camera - origin);
    if (dt > 0 && !still) ink.update(dt, distance, pose, stone, state.effort);
  }
  stage.dataset.phase = still ? 'still' : blank ? 'blank' : !entered ? 'drawing' : goal > 0 ? 'following' : 'entering';
  stage.dataset.distance = state.distance.toFixed(3);
  stage.dataset.effort = state.effort.toFixed(4);
  stage.dataset.camera = camera.toFixed(3);
  stage.dataset.frontier = tip.x.toFixed(3);
  stage.dataset.gap = (tip.x - actorX).toFixed(3);
}

function tick(now) {
  const dt = last === null ? 0 : Math.min((now - last) / 1000, .05);
  last = now;
  const previous = elapsed;
  elapsed += dt;
  const travelDt = Math.max(0, elapsed - Math.max(previous, .2));
  if (travelDt > 0) advanceMotion(state, travelDt, assisting);
  render(dt);
  frame = requestAnimationFrame(tick);
}
function sync() {
  cancelAnimationFrame(frame);
  last = null;
  const inspecting = Boolean(hoveredSprout || focusedSprout);
  const active = !opening && visible && !inspecting && !document.hidden && !reduced.matches;
  stage.dataset.inspecting = String(inspecting);
  stage.dataset.active = String(active);
  button.disabled = reduced.matches || opening;
  if (!active) { input.cancel(); state.effort = 0; }
  if (reduced.matches) ink.clear();
  if (active) frame = requestAnimationFrame(tick);
  render();
}
function resizeScene() {
  svg.setAttribute('viewBox', innerWidth <= 760 ? '0 -60 880 500' : '0 -60 1000 500');
  render();
}
addEventListener('resize', resizeScene, { passive: true });
const sproutLink = target => target instanceof Element ? target.closest('.sprout-link[data-available="true"]') : null;
stage.addEventListener('pointerover', event => {
  if (event.pointerType === 'touch') return;
  const link = sproutLink(event.target);
  if (link && hoveredSprout !== link) { hoveredSprout = link; sync(); }
});
stage.addEventListener('pointerout', event => {
  if (hoveredSprout && !hoveredSprout.contains(event.relatedTarget)) { hoveredSprout = null; sync(); }
});
stage.addEventListener('focusin', event => { focusedSprout = sproutLink(event.target); sync(); });
stage.addEventListener('focusout', event => { focusedSprout = sproutLink(event.relatedTarget); sync(); });
stage.addEventListener('click', event => {
  const link = sproutLink(event.target);
  if (!link) return;
  const target = document.querySelector(link.getAttribute('href'));
  target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
  hoveredSprout = null; focusedSprout = null; sync();
});
addEventListener('blur', () => { hoveredSprout = null; sync(); });
resizeScene();
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(stage);
document.addEventListener('visibilitychange', sync);
reduced.addEventListener('change', () => { camera = 0; sprouts.reset(); sync(); });
stage.dataset.assisting = 'false';
sync();


// Keep the cover, scroll transition and free-running scene on the same SVG path.
export function pauseHero() {
  opening = true;
  sync();
  document.body.append(stage.querySelector('.pen-layer'));
}

export function drawOpeningHill(progress, page, climb, dt = 0) {
  const walkTime = dt * fade(progress, .79, .95);
  if (walkTime > 0) {
    advanceMotion(state, walkTime, false);
    followWalker(state.distance, walkTime, false);
  }
  const frontier = state.distance - 40;
  const start = coverOrigin(frontier);
  const view = mix(start, camera, page.travel);
  const landing = view + state.distance + origin - camera;
  const tilt = mix(-12, -18, page.align);
  slope.setAttribute('transform', 'translate(40 390) rotate(' + tilt + ') scale(1.15)');
  world.setAttribute('transform', 'translate(' + -view + ' 0)');
  mountains.render(view, fade(progress, .36, .83) * 1.5 + .2, false);
  traveller.setAttribute('visibility', 'visible');
  const tip = route.render(mix(start + page.distance, frontier, page.travel), view);
  const matrix = world.getScreenCTM();
  climb?.place(progress, landing, state.distance, groundAt, drawFigure, matrix);
  return new DOMPoint(tip.x, tip.y).matrixTransform(matrix);
}

export function releaseHero(now) {
  if (!opening) return;
  opening = false;
  slope.setAttribute('transform', 'translate(40 390) rotate(-18) scale(1.15)');
  traveller.style.removeProperty('opacity');
  if (renderPen) stage.append(document.querySelector('.pen-layer'));
  sync();
  if (frame && now) last = now;
  penReady.then(attachPen, () => {});
}

function attachPen() {
  if (opening || renderPen) return;
  renderPen = dockPen(stage, nib, reduced);
  render();
}
penReady.then(attachPen, () => {});
if (opening) {
  const observer = new MutationObserver(() => {
    if (document.documentElement.hasAttribute('data-opening')) return;
    observer.disconnect();
    releaseHero();
  });
  observer.observe(document.documentElement, { attributes:true, attributeFilter:['data-opening'] });
}
