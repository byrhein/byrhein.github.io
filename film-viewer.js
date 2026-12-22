// Timing reference: Motion Prompt #092 by Shohei Ohtaki (MIT).
// https://showheyohtaki.github.io/motion-prompt/#092
import { sampleFilmColor } from './film-color.js';
import { filmFormats, selectFilm } from './film-quality.js';
const dialog = document.querySelector('#film-viewer');
const cards = document.querySelectorAll('.work-section .pcard:has(.work-film-demo)');
if (dialog && cards.length && typeof dialog.showModal === 'function') {
  const content = dialog.querySelector('.film-viewer-content');
  const curtain = dialog.querySelector('.film-transition');
  const film = dialog.querySelector('video');
  const quality = dialog.querySelector('.film-quality');
  const playButton = dialog.querySelector('.film-viewer-play');
  const error = dialog.querySelector('.film-viewer-error');
  const closeButton = dialog.querySelector('.film-viewer-close');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let preview, cover;
  const title = dialog.querySelector('#film-viewer-title');
  const fallback = error.querySelector('a');
  let busy = false, closeRequested = false, opener, scrollXBefore, scrollYBefore, overflowBefore;
  let scrollBehaviorBefore;
  let playbackRevision = 0, openingRevision = 0;
  let sources, available, currentFormat;
  let resumeAt = 0, bufferingTimer = 0, lastFrameCheck;
  let waitingSince, recentWaits = [];

  function setTransitionColor(source) {
    const palette = sampleFilmColor(source) || sampleFilmColor(cover);
    if (!palette) return;
    curtain.style.backgroundColor = palette.color;
    curtain.style.setProperty('--film-logo-filter', palette.logoFilter);
  }

  async function move(from, to, duration) {
    if (reduced.matches) return;
    const animation = curtain.animate([
      { transform: `translate3d(${from}%, 0, 0)` },
      { transform: `translate3d(${to}%, 0, 0)` },
    ], { duration, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'forwards' });
    await animation.finished;
  }
  async function transition(swap) {
    busy = true;
    dialog.dataset.transition = 'covering';
    curtain.hidden = reduced.matches;
    await move(-100, 0, 400);
    swap();
    if (!reduced.matches) await new Promise(resolve => setTimeout(resolve, 100));
    dialog.dataset.transition = 'uncovering';
    await move(0, 100, 450);
    curtain.hidden = true;
    curtain.getAnimations().forEach(animation => animation.cancel());
    busy = false;
    dialog.dataset.transition = 'idle';
  }
  async function play() {
    const ticket = ++playbackRevision;
    playButton.hidden = true;
    try {
      await film.play();
      if (ticket !== playbackRevision && !dialog.open) film.pause();
    } catch {
      if (ticket === playbackRevision && dialog.open && !closeRequested && error.hidden) playButton.hidden = false;
    }
  }
  function resetBuffering() {
    clearTimeout(bufferingTimer);
    bufferingTimer = 0;
    recentWaits = [];
    lastFrameCheck = null;
  }
  function changeQuality(format, resume) {
    resetBuffering();
    if (format === currentFormat && !film.error) return;
    playbackRevision++;
    error.hidden = true;
    if (currentFormat && (film.readyState || film.currentTime > 0)) resumeAt = film.currentTime;
    currentFormat = format;
    quality.options[0].textContent = format === 'hd' ? '自动 · 1080p' : '自动 · 4K';
    film.src = sources[format];
    if (resume && !busy && !document.hidden) play();
  }
  async function prepareFilm(card, link, revision) {
    quality.hidden = true;
    resumeAt = 0;
    fallback.href = card.dataset.hdFilm || link.href;
    if (!card.dataset.hdFilm) {
      if (film.src !== link.href || film.error) film.src = link.href;
      film.currentTime = 0;
      return;
    }
    const formats = await filmFormats(film);
    if (revision !== openingRevision || closeRequested || !dialog.open) return;
    sources = { hevc: card.dataset.hevcFilm, avc: link.href, hd: card.dataset.hdFilm };
    film.crossOrigin = 'anonymous';
    film.preload = 'metadata';
    available = formats.filter(format => sources[format.id]);
    quality.value = 'auto';
    quality.options[1].disabled = !available.length;
    quality.hidden = false;
    changeQuality(selectFilm(available, 'auto'), false);
  }
  quality.addEventListener('change', () => {
    if (sources) changeQuality(selectFilm(available, quality.value), !film.paused);
  });
  film.addEventListener('loadedmetadata', () => {
    if (resumeAt > 0) film.currentTime = Math.min(resumeAt, film.duration);
    resumeAt = 0;
  });
  function canAdapt() {
    return sources && quality.value === 'auto' && currentFormat !== 'hd'
      && !film.paused && !closeRequested && !document.hidden;
  }
  film.addEventListener('waiting', () => {
    if (!canAdapt() || bufferingTimer) return;
    waitingSince = Date.now();
    // Count only stalls that will still fall inside the 20 s window at downgrade.
    let remaining = 5000;
    recentWaits = recentWaits.filter(wait => wait.end > waitingSince - 20000);
    for (const wait of recentWaits) {
      if (wait.end < waitingSince + remaining - 20000) break;
      remaining -= wait.end - wait.start;
    }
    bufferingTimer = setTimeout(() => {
      bufferingTimer = 0;
      if (canAdapt() && film.readyState < 3) changeQuality('hd', true);
    }, Math.max(0, remaining));
  });
  film.addEventListener('playing', () => {
    if (!bufferingTimer) return;
    recentWaits.unshift({ start: waitingSince, end: Date.now() });
    clearTimeout(bufferingTimer);
    bufferingTimer = 0;
  });
  for (const event of ['pause', 'ended', 'emptied', 'seeking']) {
    film.addEventListener(event, resetBuffering);
  }
  film.addEventListener('timeupdate', () => {
    if (!canAdapt() || film.seeking || !film.getVideoPlaybackQuality) return;
    const sample = film.getVideoPlaybackQuality();
    if (!lastFrameCheck) lastFrameCheck = sample;
    const frames = sample.totalVideoFrames - lastFrameCheck.totalVideoFrames;
    if (frames < 180) return;
    const drops = sample.droppedVideoFrames - lastFrameCheck.droppedVideoFrames;
    lastFrameCheck = sample;
    if (drops > frames * .12) changeQuality('hd', true);
  });
  async function close() {
    if (!dialog.open) return;
    playbackRevision++;
    resetBuffering();
    film.pause();
    if (busy) { closeRequested = true; return; }
    setTransitionColor(film);
    closeRequested = true;
    openingRevision++;
    await transition(() => { content.hidden = true; });
    if (sources) {
      sources = currentFormat = null;
      film.removeAttribute('src');
      film.removeAttribute('crossorigin');
      film.preload = 'none';
      film.load();
    }
    document.documentElement.style.overflow = overflowBefore;
    dialog.close();
    window.scrollTo({ left: scrollXBefore, top: scrollYBefore, behavior: 'instant' });
    opener?.focus({ preventScroll: true });
    document.documentElement.style.scrollBehavior = scrollBehaviorBefore;
  }
  async function open(link) {
    if (dialog.open || busy) return;
    const revision = ++openingRevision;
    const card = link.closest('.pcard');
    preview = card.querySelector('.work-film');
    cover = card.querySelector('.work-film-cover');
    const name = card.querySelector('h3').textContent;
    title.firstChild.textContent = name;
    film.setAttribute('aria-label', `${name} 完整有声影片`);
    film.poster = cover.src;
    const coverVisible = Number(getComputedStyle(cover).opacity) >= .5;
    setTransitionColor(coverVisible ? cover : preview);
    opener = link;
    scrollXBefore = scrollX;
    scrollYBefore = scrollY;
    overflowBefore = document.documentElement.style.overflow;
    scrollBehaviorBefore = document.documentElement.style.scrollBehavior;
    closeRequested = false;
    error.hidden = playButton.hidden = true;
    content.hidden = true;
    film.muted = false;
    document.documentElement.style.scrollBehavior = 'auto';
    document.documentElement.style.overflow = 'hidden';
    dialog.showModal();
    window.scrollTo({ left: scrollXBefore, top: scrollYBefore, behavior: 'instant' });
    await Promise.all([
      prepareFilm(card, link, revision),
      transition(() => { content.hidden = false; closeButton.focus({ preventScroll: true }); }),
    ]);
    if (revision !== openingRevision || !dialog.open) return;
    if (closeRequested) { close(); return; }
    if (error.hidden && !document.hidden) play();
  }
  cards.forEach(card => card.querySelectorAll('.work-film-open, .pinfo-main, .work-film-detail').forEach(link => {
    if (link.hasAttribute('data-project-link')) return;
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      open(link);
    });
  }));
  closeButton.addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  playButton.addEventListener('click', play);
  film.addEventListener('error', () => {
    if (!dialog.open || closeRequested || !film.error) return;
    if (sources && currentFormat && currentFormat !== 'hd') {
      available = available.filter(format => format.id !== currentFormat);
      quality.options[1].disabled = !available.length;
      if (!available.length) quality.value = 'auto';
      changeQuality(selectFilm(available, quality.value), true);
      return;
    }
    error.hidden = false;
    playButton.hidden = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && dialog.open) film.pause();
  });
}
