const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
export const carousel = () => root.dataset.view === 'carousel';
const modulo = (value, length) => ((value % length) + length) % length;
const distanceTo = (index, position, size) => modulo(index - position + size / 2, size) - size / 2;

export function createRail(section, queueNavigation) {
  const list = section.querySelector('.plist');
  const cards = [...list.querySelectorAll('article')];
  const captions = cards.map(card => card.querySelector('.pinfo'));
  const frames = cards.map(card => {
    const frame = card.querySelector('.stage');
    frame.classList.add('rail-frame');
    frame.dataset.project = card.id.replace(/-card$/, '');
    return frame;
  });
  const visuals = frames.map(frame => frame.querySelector('.rail-art, .work-film-frame'));
  const counter = section.querySelector('.rail-counter b');
  const size = frames.length;
  let target = 0;
  let position = target;
  let animation = 0;
  let drag = null;
  let blockClick = false;
  let wheelEnd = 0;
  let wheelStart = null;
  let stride = 0;
  const current = () => modulo(target, size);

  // With just two Skills, the facing edges of the other print are visible on both sides.
  const echoes = size === 2 ? frames.map(frame => {
    const echo = document.createElement('div');
    echo.className = 'rail-frame echo';
    echo.dataset.project = frame.dataset.project;
    echo.setAttribute('aria-hidden','true');
    echo.append(frame.querySelector('.rail-art').cloneNode(true));
    list.append(echo);
    return echo;
  }) : [];

  function place(frame, visual, offset) {
    const fraction = Math.min(1, Math.abs(offset));
    frame.style.translate = `calc(${offset * 100}% + var(--rail-gap) * ${offset}) 0`;
    frame.style.opacity = String(1 - fraction * .23);
    visual.style.transform = `translate3d(calc(${offset} * var(--rail-shift, -3.5%)),0,0) scale(${1 + fraction * .075})`;
    const side = Math.abs(offset) < .5 ? 0 : Math.sign(offset);
    if (frame.dataset.direction !== String(side)) frame.dataset.direction = String(side);
  }

  function paint() {
    const centered = modulo(Math.round(position), size);
    const number = String(centered + 1).padStart(2, '0');
    if (counter.textContent !== number) counter.textContent = number;
    frames.forEach((frame, index) => {
      const offset = distanceTo(index, position, size);
      place(frame, visuals[index], offset);
      // Move each folder with its print, including during an unfinished drag.
      const caption = captions[index];
      caption.style.translate = frame.style.translate;
      caption.style.opacity = String(Math.min(1, Math.max(0, (1 - Math.abs(offset)) * 1.7)));
      if (echoes.length) {
        const opposite = offset >= 0 ? offset - size : offset + size;
        place(echoes[index], echoes[index].firstElementChild, opposite);
      }
    });
  }

  function selectCard(animate) {
    const selected = current();
    cards.forEach((card, index) => {
      const active = selected === index;
      const hidden = carousel() && !active;
      card.classList.toggle('current', active);
      captions[index].inert = hidden;
      if (hidden) frames[index].setAttribute('aria-hidden', 'true');
      else frames[index].removeAttribute('aria-hidden');
      for (const child of frames[index].children) child.inert = hidden;
      frames[index].dispatchEvent(new Event('railchange'));
      if (!active || !animate || reduce.matches) return;
      const ink = card.querySelector('.work-title-ink, .skill-title-copy h3');
      ink?.animate([
        {backgroundSize:'0% 42%'},
        {backgroundSize:'100% 42%', offset:.48},
        {backgroundSize:'100% 42%', offset:.66},
        {}
      ], {duration:620, easing:'ease-in-out'});
    });
  }

  function freeze() {
    cancelAnimationFrame(animation);
    clearTimeout(wheelEnd);
    wheelStart = null;
    frames.forEach(frame => frame.dispatchEvent(new Event('railstop')));
    list.classList.remove('moving','dragging');
  }

  function settle(next) {
    freeze();
    const previous = current();
    target = next;
    const from = position;
    const delta = target - from;
    const duration = reduce.matches || Math.abs(delta) < .001 ? 0 : Math.min(670, 290 + Math.abs(delta) * 315);
    const start = performance.now();
    list.classList.add('moving');
    const transferFocus = list.contains(document.activeElement);
    selectCard(previous !== current());
    queueNavigation();
    if (transferFocus) cards[current()].querySelector('.pinfo-main').focus({preventScroll:true});

    function slide(now) {
      const t = duration ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
      position = from + delta * (1 - (1 - t) ** 4);
      if (t === 1) {
        position = target;
        list.classList.remove('moving');
      } else animation = requestAnimationFrame(slide);
      paint();
      if (t === 1) frames[current()].dispatchEvent(new Event('railsettled'));
    }
    slide(start);
  }

  function move(step) {
    if (!carousel() || drag || root.classList.contains('switching')) return;
    settle(target + step);
  }

  function arrange(selected = current()) {
    freeze();
    drag = null;
    position = target = selected;
    selectCard(false);
    if (carousel()) {
      paint();
      frames[current()].dispatchEvent(new Event('railsettled'));
      return;
    }
    frames.forEach((frame, index) => {
      captions[index].style.removeProperty('translate');
      captions[index].style.removeProperty('opacity');
      frame.style.removeProperty('translate');
      frame.style.removeProperty('opacity');
      frame.dataset.direction = '0';
      visuals[index].style.removeProperty('transform');
    });
  }

  function measure() {
    const width = list.getBoundingClientRect().width;
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    stride = width + gap;
  }
  new ResizeObserver(measure).observe(list);

  list.addEventListener('click', event => {
    if (!carousel() || event.target.closest('[popover]')) return;
    const frame = event.target.closest('.rail-frame');
    if (!frame) return;
    const step = Number(frame.dataset.direction);
    const busy = blockClick || list.classList.contains('moving') || root.classList.contains('switching');
    if (busy || step) {
      event.preventDefault();
      event.stopPropagation();
      if (!busy) move(step);
    }
  }, true);

  list.addEventListener('pointerdown', event => {
    if (!carousel() || !event.isPrimary || event.button !== 0 || event.ctrlKey || event.metaKey) return;
    if (!event.target.closest('.rail-frame') || event.target.closest('button, [popover]') || root.classList.contains('switching')) return;
    blockClick = false;
    measure();
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, time:event.timeStamp, active:false};
  });
  list.addEventListener('dragstart', event => {
    if (carousel() && event.target.closest('.rail-frame')) event.preventDefault();
  });
  window.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (!drag.active) {
      if (Math.abs(dx) < 6) return;
      if (Math.abs(dx) <= Math.abs(event.clientY - drag.y)) { drag = null; return; }
      freeze();
      list.setPointerCapture(event.pointerId);
      list.classList.add('dragging');
      drag.active = true;
      drag.origin = position;
      blockClick = true;
    }
    position = drag.origin - dx / stride;
    paint();
  });

  function release(event) {
    if (drag?.id !== event.pointerId) return;
    const gesture = drag;
    drag = null;
    if (!gesture.active) return;
    const dx = gesture.x - event.clientX;
    const speed = Math.abs(dx) / Math.max(1, event.timeStamp - gesture.time);
    const commit = Math.abs(dx) > Math.min(stride * .16, 75) || (Math.abs(dx) > 14 && speed > .38);
    const advance = Math.sign(dx) * Math.max(1, Math.round(Math.abs(dx / stride)));
    settle(event.type === 'pointerup' && commit ? Math.round(gesture.origin) + advance : target);
    setTimeout(() => { blockClick = false; }, 0);
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  // Touch starts with implicit capture on the child. Ignore its release
  // when the gallery takes over the same gesture.
  list.addEventListener('lostpointercapture', event => {
    if (event.target === list) release(event);
  });

  list.addEventListener('wheel', event => {
    if (!carousel() || event.target.closest('[popover]') || drag || event.ctrlKey || root.classList.contains('switching')) return;
    const delta = event.shiftKey ? event.deltaY || event.deltaX : event.deltaX;
    if (!delta || (!event.shiftKey && Math.abs(delta) <= Math.abs(event.deltaY))) return;
    event.preventDefault();
    if (wheelStart === null) {
      freeze();
      measure();
      wheelStart = Math.round(position);
      list.classList.add('dragging');
    }
    const amount = delta * (event.deltaMode === 1 ? 16 : 1) / stride;
    position = Math.max(wheelStart - 1, Math.min(wheelStart + 1, position + amount));
    paint();
    clearTimeout(wheelEnd);
    wheelEnd = setTimeout(() => {
      const change = position - wheelStart;
      settle(wheelStart + (Math.abs(change) * stride > 38 ? Math.sign(change) : 0));
    }, 110);
  }, {passive:false});

  return {section, list, cards, frames, echoes, arrange, move, current};
}
