// Timing reference: Motion Prompt #092 by Shohei Ohtaki (MIT).
// https://showheyohtaki.github.io/motion-prompt/#092
import { sampleFilmColor } from './film-color.js';
import { filmFormats, selectFilm } from './film-quality.js';
import { compatibleStream, limitedConnection } from './preview-player.js?v=network-3';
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
  let sources, available, currentFormat, adaptive4K;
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
      const started = film.play();
      if (film.readyState < 3) watchBuffer();
      await started;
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
    const labels = { original: '原画', hd: '1080p', stream: '流畅' };
    quality.options[0].textContent = '自动 · ' + (labels[format] || '4K');
    film.src = sources[format];
    if (resume && !busy && !document.hidden) play();
  }
  async function prepareFilm(card, link, revision) {
    quality.hidden = true;
    resumeAt = 0;
    fallback.href = card.dataset.hdFilm || link.href;
    adaptive4K = Boolean(card.dataset.hdFilm);
    const formats = adaptive4K ? await filmFormats(film) : [];
    if (revision !== openingRevision || closeRequested || !dialog.open) return;
    sources = { original: link.href, hevc: card.dataset.hevcFilm, avc: link.href, hd: card.dataset.hdFilm };
    sources.stream = compatibleStream(film, card.dataset.filmFallback, true);
    if (adaptive4K) film.crossOrigin = 'anonymous';
    film.preload = 'auto';
    available = formats.filter(format => sources[format.id]);
    quality.value = 'auto';
    quality.options[1].disabled = adaptive4K && !available.length;
    quality.options[1].textContent = adaptive4K ? '4K · 60 fps' : '原画';
    quality.options[2].hidden = !adaptive4K;
    quality.options[3].hidden = !sources.stream;
    quality.hidden = !adaptive4K && !sources.stream;
    changeQuality(preferredFormat(), false);
  }
  function preferredFormat() {
    if (quality.value === 'stream') return 'stream';
    if (quality.value === 'auto' && sources.stream) {
      if (limitedConnection() || !film.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"')) return 'stream';
    }
    return adaptive4K ? selectFilm(available, quality.value) : 'original';
  }
  quality.addEventListener('change', () => {
    if (sources) changeQuality(preferredFormat(), !film.paused || Boolean(film.error));
  });
  film.addEventListener('loadedmetadata', () => {
    if (resumeAt > 0) film.currentTime = Math.min(resumeAt, film.duration);
    resumeAt = 0;
  });
  function lowerFormat() {
    if (!sources || currentFormat === 'stream') return null;
    if (adaptive4K && currentFormat !== 'hd') return 'hd';
    return sources.stream && 'stream';
  }
  function canAdapt() {
    return quality.value === 'auto' && lowerFormat()
      && !film.paused && !closeRequested && !document.hidden;
  }
  function watchBuffer() {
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
      if (canAdapt() && film.readyState < 3) changeQuality(lowerFormat(), true);
    }, Math.max(0, remaining));
  }
  film.addEventListener('waiting', watchBuffer);
  film.addEventListener('playing', () => {
    if (!bufferingTimer) return;
    recentWaits.unshift({ start: waitingSince, end: Date.now() });
    clearTimeout(bufferingTimer);
    bufferingTimer = 0;
  });
  // A previous source can queue pause/emptied after the next play() has started.
  film.addEventListener('pause', () => { if (film.paused) resetBuffering(); });
  film.addEventListener('ended', resetBuffering);
  film.addEventListener('play', () => { if (film.readyState < 3) watchBuffer(); });
  film.addEventListener('timeupdate', () => {
    if (!canAdapt() || film.seeking || !film.getVideoPlaybackQuality) return;
    const sample = film.getVideoPlaybackQuality();
    if (!lastFrameCheck) lastFrameCheck = sample;
    const frames = sample.totalVideoFrames - lastFrameCheck.totalVideoFrames;
    if (frames < 180) return;
    const drops = sample.droppedVideoFrames - lastFrameCheck.droppedVideoFrames;
    lastFrameCheck = sample;
    if (drops > frames * .12) changeQuality(lowerFormat(), true);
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
    film.poster = cover.currentSrc || cover.src;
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
    if (lowerFormat()) {
      available = available.filter(format => format.id !== currentFormat);
      quality.options[1].disabled = adaptive4K && !available.length;
      quality.value = 'auto';
      changeQuality(lowerFormat(), true);
      return;
    }
    error.hidden = false;
    playButton.hidden = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && dialog.open) film.pause();
  });
}
