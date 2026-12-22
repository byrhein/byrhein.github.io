const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const contrast = matchMedia('(forced-colors: active)');
const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789/+';
const duration = 500;

async function initContactDecode() {
  await document.fonts.ready;
  document.querySelectorAll('[data-contact-decode]').forEach((label, order) => {
    const text = label.textContent;
    const source = document.createElement('span');
    source.className = 'contact-decode-source';
    source.textContent = text;
    const overlay = document.createElement('span');
    overlay.className = 'contact-decode-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    label.replaceChildren(source, overlay);
    let played = false, visible = false, frame = 0, timer = 0;

    function finish() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      frame = 0;
      timer = 0;
      label.dataset.decoding = 'false';
      overlay.replaceChildren();
    }
    function play() {
      timer = 0;
      if (played || !visible || document.hidden) return;
      played = true;
      if (reduced.matches || contrast.matches) { finish(); return; }
      const origin = label.getBoundingClientRect();
      const range = document.createRange();
      let offset = 0;
      const cells = [...text].map(letter => {
        range.setStart(source.firstChild, offset);
        offset += letter.length;
        range.setEnd(source.firstChild, offset);
        const rect = range.getBoundingClientRect();
        const cell = document.createElement('span');
        cell.className = 'contact-decode-cell';
        Object.assign(cell.style, {
          left: `${rect.left - origin.left}px`, top: `${rect.top - origin.top}px`,
          width: `${rect.width}px`, height: `${rect.height}px`
        });
        overlay.append(cell);
        return { cell, letter };
      });
      label.dataset.decoding = 'true';
      const start = performance.now();
      let previousStep = -1;
      function tick(now) {
        frame = 0;
        const elapsed = now - start;
        if (elapsed >= duration) { finish(); return; }
        const step = Math.floor(elapsed / 35);
        if (step !== previousStep) {
          previousStep = step;
          const resolved = Math.floor(Math.max(0, elapsed - 50) / (duration - 50) * cells.length);
          cells.forEach(({ cell, letter }, index) => {
            cell.textContent = index < resolved || /[\s.@/\-]/.test(letter)
              ? letter : alphabet[Math.floor(Math.random() * alphabet.length)];
          });
        }
        frame = requestAnimationFrame(tick);
      }
      tick(start);
    }
    function schedule() {
      if (!played && !timer && visible && !document.hidden) timer = setTimeout(play, 60 + order * 50);
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .8;
      if (visible) schedule();
      else finish();
    }, { threshold: .8 }).observe(label);
    reduced.addEventListener('change', finish);
    contrast.addEventListener('change', finish);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) finish();
      else schedule();
    });
    addEventListener('resize', finish, { passive: true });
    addEventListener('pagehide', finish);
  });
}
initContactDecode();
