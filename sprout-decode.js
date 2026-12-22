const hint = document.querySelector('#sprout-hint');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789/+';
const duration = 780;

if (hint) {
  const text = hint.textContent.trim();
  const source = document.createElement('span');
  source.className = 'decode-source';
  source.textContent = text;
  const overlay = document.createElement('span');
  overlay.className = 'decode-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  hint.replaceChildren(source, overlay);
  hint.classList.add('decode-ready');

  let frame = 0;
  let timer = 0;
  let visible = false;
  let played = false;

  function finish() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = 0;
    timer = 0;
    hint.dataset.decoding = 'false';
    overlay.replaceChildren();
  }

  function play() {
    timer = 0;
    if (frame || !visible || document.hidden || reduced.matches) return;
    // Measure each original letter once; scrambled glyphs cannot move the text.
    const origin = hint.getBoundingClientRect().left;
    const range = document.createRange();
    const cells = [];
    let offset = 0;
    for (const character of text) {
      range.setStart(source.firstChild, offset);
      range.setEnd(source.firstChild, offset + character.length);
      offset += character.length;
      const box = range.getBoundingClientRect();
      const cell = document.createElement('span');
      cell.className = 'decode-cell';
      cell.style.left = `${box.left - origin}px`;
      cell.style.width = `${box.width}px`;
      cell.textContent = character;
      overlay.append(cell);
      cells.push({ cell, character });
    }
    played = true;
    hint.dataset.decoding = 'true';
    const start = performance.now();
    let previousStep = -1;

    function tick(now) {
      const elapsed = now - start;
      if (elapsed >= duration) { finish(); return; }
      const step = Math.floor(elapsed / 55);
      if (step !== previousStep) {
        previousStep = step;
        const resolved = Math.floor(Math.max(0, elapsed - 90) / (duration - 90) * cells.length);
        cells.forEach(({ cell, character }, index) => {
          const keep = index < resolved || /\s|[.!?,]/.test(character);
          cell.textContent = keep ? character : alphabet[Math.floor(Math.random() * alphabet.length)];
        });
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  function schedule() {
    if (!played && !timer && !frame && visible && !reduced.matches && !document.hidden) {
      timer = setTimeout(play, 180);
    }
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .8;
    if (visible) schedule();
    else finish();
  }, { threshold: .8 }).observe(hint);

  hint.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    clearTimeout(timer);
    play();
  });
  reduced.addEventListener('change', () => { finish(); schedule(); });
  document.addEventListener('visibilitychange', () => { finish(); schedule(); });
  addEventListener('resize', finish, { passive: true });
  addEventListener('pagehide', finish);
}
