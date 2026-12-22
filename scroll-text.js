// Scroll mapping adapted from Motion Prompt #146 by Shohei Ohtaki (MIT).
const message = document.querySelector('.hero-message');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const contrast = matchMedia('(forced-colors: active)');

if (message) {
  const walker = document.createTreeWalker(message, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (walker.currentNode.textContent.trim()) nodes.push(walker.currentNode);
  const characters = [];
  for (const node of nodes) {
    const fragment = document.createDocumentFragment();
    for (const part of node.textContent.split(/(\s+)/)) {
      if (!part.trim()) { fragment.append(part); continue; }
      const word = document.createElement('span');
      word.className = 'scroll-text-word';
      for (const letter of part) {
        const character = document.createElement('span');
        character.className = 'scroll-text-char';
        character.textContent = letter;
        word.append(character);
        characters.push(character);
      }
      fragment.append(word);
    }
    node.replaceWith(fragment);
  }
  const baseColors = new Map();
  let fadeColor;
  function readPalette() {
    fadeColor = document.documentElement.dataset.theme === 'dark' ? [72, 72, 72] : [214, 219, 228];
    const wordColors = new Map();
    for (const character of characters) {
      const word = character.parentElement;
      if (!wordColors.has(word)) wordColors.set(word, getComputedStyle(word).color);
      const color = wordColors.get(word);
      character.style.setProperty('--character-base-ink', color);
      baseColors.set(character, color.match(/\d+/g).slice(0, 3).map(Number));
    }
  }
  readPalette();
  message.dataset.scrollText = 'true';
  const header = document.querySelector('.site-header-shell');
  let frame = 0, previousProgress = -1, geometryDirty = true, rows = [];
  const clamp = value => Math.max(0, Math.min(1, value));
  function measure() {
    rows = [];
    const headerBottom = header?.getBoundingClientRect().bottom || 0;
    characters.forEach(character => {
      const top = character.getBoundingClientRect().top + scrollY;
      let row = rows.at(-1);
      if (!row || Math.abs(row.top - top) > 2) {
        const start = row?.end || 0;
        row = { top, start, end: Math.max(start + 1, top - headerBottom - 8), characters: [] };
        rows.push(row);
      }
      row.characters.push(character);
    });
    geometryDirty = false;
    previousProgress = -1;
  }
  function render() {
    frame = 0;
    if (geometryDirty) measure();
    const position = reduced.matches || contrast.matches ? 0 : Math.min(scrollY, rows.at(-1)?.end || 0);
    if (position === previousProgress) return;
    previousProgress = position;
    rows.forEach(row => {
      const progress = clamp((position - row.start) / (row.end - row.start));
      const eased = progress < .5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
      row.characters.forEach((character, index) => {
        const fade = clamp(eased * (row.characters.length + 2) - index);
        const color = baseColors.get(character).map((channel, i) => Math.round(channel + (fadeColor[i] - channel) * fade));
        character.style.setProperty('--character-ink', `rgb(${color.join(', ')})`);
      });
    });
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(render); }
  function remeasure() { geometryDirty = true; schedule(); }
  document.addEventListener('themechange', () => {
    readPalette();
    previousProgress = -1;
    render();
  });
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', remeasure, { passive: true });
  reduced.addEventListener('change', schedule);
  contrast.addEventListener('change', schedule);
  const observer = new ResizeObserver(remeasure);
  observer.observe(message);
  if (header) observer.observe(header);
  document.fonts.ready.then(remeasure);
  render();
}
