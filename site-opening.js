import { drawOpeningHill, pauseHero, releaseHero } from './hero.js';
import { el, fade, clamp, mix } from './opening/easing.js';
import { mountClimb } from './opening/mood.js';
import { paintPen, penReady } from './opening/pen.js';

const root = document.documentElement;
if (root.dataset.opening === 'pending') start();

function start() {
  const layer = el('.site-opening');
  const canvas = el('#desk');
  const context = canvas.getContext('2d');
  const grain = el('.paper-grain');
  const header = el('.site-header-shell');
  const hero = el('#hero');
  const content = el('.col');
  const explore = el('.opening-explore');
  const skip = el('.opening-skip');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const options = {signal:events.signal};
  const climb = mountClimb(el('.paper-climb'), options);
  const images = {ready:0};
  let scene, writing, width, height, startY, frame, previous = 0;
  let t = 0, inkTime = 0, reveal = 0, progress = 0, target = 0, auto = null;
  let mx = 0, my = 0, px = 0, py = 0;
  let anchor, lastDistance, lastProgress, ready = false, active = true;
  let lastScroll = -Infinity;
  let velocity = 0;
  const resizeObserver = new ResizeObserver(resize);
  const timeout = setTimeout(() => finish(false), 10000);
  root.dataset.opening = 'loading';
  scrollTo({top:0, behavior:'instant'});
  content.inert = header.inert = true;

  function finish(markSeen = true) {
    if (!active) return;
    active = false;
    velocity = 0;
    auto = null;
    resizeObserver.disconnect();
    if (!markSeen || !ready) events.abort();
    climb.release();
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    content.inert = header.inert = false;
    delete root.dataset.opening;
    root.removeAttribute('data-night-reveal');
    header.style.removeProperty('opacity');
    header.style.removeProperty('--header-shade');
    for (const name of ['--copy-rise','--copy-in','--tag-in','--hill-in','--hill-offset']) {
      hero.style.removeProperty(name);
    }
    releaseHero(previous);
    canvas.width = canvas.height = 1;
    grain.style.removeProperty('background-image');
    if (markSeen) {
      try { sessionStorage.setItem('rhein-opening-seen', '1'); } catch {}
    }
  }

  function resize() {
    if (!active) return;
    width = layer.clientWidth;
    height = layer.clientHeight;
    const density = Math.min(2, devicePixelRatio || 1, Math.sqrt(1750000 / (width * height)));
    if (canvas.width !== Math.round(width * density)) canvas.width = Math.round(width * density);
    if (canvas.height !== Math.round(height * density)) canvas.height = Math.round(height * density);
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    hero.style.setProperty('--hill-offset', '0px');
    if (!scene) return;
    // Project the resting nib onto the rotated torn edge, in viewport pixels.
    const cover = scene.turningPage(1, 0);
    const tip = drawOpeningHill(0, cover);
    const edge = height * cover.sheetY + (tip.x - width / 2) * Math.tan(cover.tilt * Math.PI / 180);
    startY = edge + Math.min(24, height * .026) - tip.y;
    anchor = null;
    positionHill(scene.turningPage(reveal, progress));
  }

  function positionHill(page, dt = 0) {
    if (anchor && lastDistance === page.distance && lastProgress === progress) return;
    hero.style.setProperty('--hill-offset', startY * (1 - page.align) + 'px');
    anchor = drawOpeningHill(progress, page, climb, dt);
    lastDistance = page.distance;
    lastProgress = progress;
  }

  function draw(now) {
    const dt = previous ? Math.max(0, Math.min(.04, (now - previous) / 1000)) : 0;
    previous = now;
    if (ready) t += dt;
    const follow = 1 - Math.exp(-dt * 11);
    mx = mix(mx, px, follow * .58);
    my = mix(my, py, follow * .58);
    const requestedTime = writing.writeEnd * fade(target, 0, .15);
    inkTime = Math.max(t, mix(inkTime, requestedTime, follow));
    const nextReveal = Math.max(fade(t, writing.writeEnd + .08, writing.coverAt), fade(target, .15, .29));
    reveal = Math.max(reveal, mix(reveal, nextReveal, follow));
    if (reveal > .999) reveal = 1;
    if (auto && reveal > .965) {
      // Smooth velocity instead of restarting a second ease after wheel inertia.
      velocity = mix(velocity, auto.speed, 1 - Math.exp(-dt * 13));
      progress = clamp(progress + dt * velocity);
      if (progress === auto.end) {
        velocity = 0;
        auto = null;
        if (progress === 1) { finish(); return; }
      }
    }
    const page = scene.turningPage(reveal, progress);
    const atRest = reveal >= .965 && progress < .01 && !auto;
    if (climb.update(atRest, dt, reveal, progress)) anchor = null;
    positionHill(page, velocity > 0 ? dt : 0);
    const time = reveal === 1 ? Math.max(t, writing.coverAt) : inkTime;
    const pose = scene.drawSpread(context, images, width, height, time, reveal, progress, mx, my, anchor);
    if (ready) paintPen(pose, t, dt, atRest);
    const paperGrain = root.dataset.theme === 'dark' ? .19 : .32;
    grain.style.opacity = mix(1, paperGrain, fade(progress, .01, .62));
    layer.style.opacity = 1 - fade(progress, .74, 1);
    const dark = root.dataset.theme === 'dark' ? fade(progress, .22, .48) : 0;
    layer.style.setProperty('--paper-in', 1 - dark);
    root.toggleAttribute('data-night-reveal', dark > .5);
    header.style.opacity = pose.header;
    header.style.setProperty('--header-shade', fade(progress, .16, .5));
    header.inert = pose.header < .7;
    hero.style.setProperty('--hill-in', fade(pose.land, .995, 1));
    hero.style.setProperty('--copy-in', page.title);
    hero.style.setProperty('--copy-rise', height * .18 * (1 - fade(progress, .32, .84)) + 'px');
    hero.style.setProperty('--tag-in', fade(progress, .62, .88));
    explore.style.opacity = pose.cue;
    explore.inert = pose.cue < .5;
    explore.toggleAttribute('data-resting', atRest);
    skip.hidden = pose.cue >= .5 || progress > .02;
    frame = requestAnimationFrame(render);
  }

  function render(now) {
    try {
      draw(now);
    } catch (error) {
      finish(false);
      console.error('Opening animation failed', error);
    }
  }

  function glide(end, speed) {
    target = .29;
    auto = { end, speed:end ? speed : -speed };
  }

  function returnToCover() {
    if (active || !ready || reduce.matches || scrollY > 0 || document.querySelector('dialog[open], .winter-diary-card-image-open')) return;
    active = true;
    pauseHero();
    root.dataset.opening = 'playing';
    content.inert = header.inert = true;
    t = inkTime = writing.coverAt;
    previous = 0;
    reveal = progress = target = 1;
    grain.style.backgroundImage = 'url("' + images.grain.src + '")';
    resize();
    resizeObserver.observe(hero);
    glide(0, .69);
    render(performance.now());
  }

  function advance(amount) {
    if (!ready) {
      if (amount > 0) finish();
      return;
    }
    if (!amount) return;
    if (reveal < .965 && !auto) {
      target = clamp(target + amount / (height * 1.45));
      // A light scroll while writing reveals the finished quote first.
      if (target < .39) {
        target = Math.min(.29, target);
        return;
      }
    }
    const end = amount > 0 ? 1 : 0;
    if (!auto && progress === end) return;
    if (auto?.end === end) return;
    glide(end, .64 + .14 * clamp(Math.abs(amount) / (height * .64)));
  }
  function enter() {
    if (!ready) { finish(); return; }
    glide(1, .61);
  }
  skip.addEventListener('click', () => finish(), options);
  explore.addEventListener('click', enter, options);
  header.addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]')) finish();
  }, options);
  window.addEventListener('scroll', () => {
    if (!active) lastScroll = performance.now();
    else if (scrollY) scrollTo({top:0, behavior:'instant'});
  }, {...options, passive:true});
  window.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if (!active) {
      if (event.deltaY < -1 && performance.now() - lastScroll > 180 && !event.defaultPrevented) returnToCover();
      return;
    }
    event.preventDefault();
    advance(event.deltaY * (event.deltaMode === 1 ? 16 : 1));
  }, {...options, passive:false});
  let touchY, touchX, atTop;
  window.addEventListener('touchstart', event => {
    touchY = event.touches[0].clientY;
    touchX = event.touches[0].clientX;
    atTop = scrollY <= 0;
  }, {...options, passive:true});
  window.addEventListener('touchmove', event => {
    if (event.touches.length !== 1) return;
    const {clientY:y, clientX:x} = event.touches[0];
    if (!active) {
      if (atTop && y - touchY > Math.max(24, Math.abs(x - touchX))) {
        returnToCover();
        touchY = y;
      }
    } else {
      advance((touchY - y) * 2.1);
      touchY = y;
    }
  }, {...options, passive:true});
  window.addEventListener('keydown', event => {
    if (!active) {
      if (!event.defaultPrevented && ['ArrowUp','PageUp'].includes(event.code)) returnToCover();
      return;
    }
    if (event.key === 'Escape') finish();
    if (event.target.closest('button,a') || event.defaultPrevented) return;
    if (['Space','PageDown','ArrowDown','End'].includes(event.code)) {
      event.preventDefault();
      if (reveal < .95) finish();
      else enter();
    }
  }, options);
  window.addEventListener('pointermove', event => {
    if (!active || event.pointerType === 'touch') return;
    px = event.clientX / width * 2 - 1;
    py = event.clientY / height * 2 - 1;
  }, options);
  root.addEventListener('pointerleave', () => { px = py = 0; }, options);
  window.addEventListener('hashchange', () => finish(), options);
  window.addEventListener('pagehide', () => finish(), options);
  document.addEventListener('visibilitychange', () => { previous = 0; }, options);
  reduce.addEventListener('change', () => finish(), options);
  window.addEventListener('resize', resize, options);
  resize();

  async function load() {
    const assets = ['portrait', 'fibers', 'tape', 'stamp', 'grain'].map(name => {
      const image = new Image();
      images[name] = image;
      image.src = 'assets/opening/' + name + '.webp';
      return image.decode();
    });
    assets.push(penReady, document.fonts.load('14px Manrope'));
    const loaded = Promise.all(assets.map(task => task.then(() => { images.ready += 1 / assets.length; })));
    const modules = Promise.all([import('./opening/scene.js'), import('./opening/writing.js')]);
    modules.then(([art, type]) => {
      if (events.signal.aborted) return;
      scene = art;
      writing = type;
      resize();
      resizeObserver.observe(hero);
      frame = requestAnimationFrame(render);
    }, () => {});
    await Promise.all([loaded, modules]);
    if (events.signal.aborted) return;
    clearTimeout(timeout);
    grain.style.backgroundImage = 'url("' + images.grain.src + '")';
    root.dataset.opening = 'playing';
    ready = true;
  }
  load().catch(() => finish(false));
}
