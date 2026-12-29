import { claimMobilePreview, mobilePreview, registerMobilePreview } from './mobile-preview.js';
import { previewPlayer } from './preview-player.js?v=network-3';

document.querySelectorAll('.work-film-demo:not([data-showroom-preview])').forEach(stage => {
  const video = stage.querySelector('video');
  const inVideo = Boolean(stage.closest('#video'));
  const dissolve = stage.hasAttribute('data-cover-dissolve');
  const previewStart = Number(video.dataset.start || 0);
  const toggle = stage.querySelector('.work-film-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const viewer = document.querySelector('#film-viewer');
  let visible = false, pointerInside = false, userPaused = false, optedIn = false;
  let timer = 0, starting = false, mobileAuto = false;
  video.muted = true;
  stage.querySelector('.work-film-controls').hidden = false;
  const wantsPreview = () => optedIn || (mobilePreview.matches ? mobileAuto : pointerInside);
  const player = previewPlayer(video, () => {
    starting = false;
    stage.dataset.state = 'playing';
    render();
  }, () => {
    starting = false;
    userPaused = true;
    if (mobilePreview.matches) claimMobilePreview(stage, false);
    stage.dataset.state = 'cover';
    render();
  });

  function render() {
    const active = starting || !video.paused;
    toggle.textContent = active ? 'Ⅱ' : '▷';
    toggle.setAttribute('aria-label', active ? '暂停作品预览' : '播放作品预览');
    toggle.setAttribute('aria-pressed', String(userPaused));
  }
  function cancel() {
    clearTimeout(timer);
    timer = 0;
    starting = false;
    player.pause();
  }
  function reset() {
    cancel();
    stage.dataset.state = 'cover';
    if (!dissolve && video.readyState) video.currentTime = previewStart;
    render();
  }
  function play() {
    timer = 0;
    starting = true;
    render();
    player.play(stage.dataset.state === 'loading' ? previewStart : undefined);
  }
  video.addEventListener('ended', () => {
    video.currentTime = previewStart;
    sync();
  });
  function sync() {
    if (!visible || !wantsPreview() || document.hidden || viewer?.open || (reduced.matches && !optedIn)) { reset(); return; }
    if (userPaused) { cancel(); render(); return; }
    if (timer || starting || !video.paused) return;
    if (stage.dataset.state === 'playing') { play(); return; }
    stage.dataset.state = 'loading';
    if (optedIn || mobileAuto) { play(); return; }
    const quickPreview = inVideo && document.documentElement.dataset.view === 'carousel';
    const dwell = quickPreview ? 240 : (dissolve ? 180 : 300);
    timer = setTimeout(play, dwell);
    render();
  }
  registerMobilePreview(stage, {
    start() {
      userPaused = false;
      mobileAuto = true;
      sync();
    },
    stop() {
      mobileAuto = optedIn = userPaused = false;
      reset();
    },
  });
  stage.addEventListener('railstop', () => {
    mobileAuto = false;
    pointerInside = optedIn = userPaused = false;
    reset();
  });
  function enterPreview() {
    if (!hover.matches || stage.hasAttribute('aria-hidden') || stage.closest('.moving, .dragging, .switching')) return;
    pointerInside = true;
    sync();
  }
  stage.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch') enterPreview();
  });
  // A slide can move a new preview under a stationary mouse without a new pointerenter.
  stage.addEventListener('railsettled', () => {
    if (stage.matches(':hover')) enterPreview();
  });
  stage.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    pointerInside = false;
    optedIn = false;
    userPaused = false;
    sync();
  });
  stage.addEventListener('focusout', event => {
    if (!mobilePreview.matches && !pointerInside && !stage.contains(event.relatedTarget)) { optedIn = false; sync(); }
  });
  toggle.addEventListener('click', () => {
    if (timer) cancel();
    userPaused = starting || !video.paused;
    if (!userPaused) optedIn = true;
    if (mobilePreview.matches) {
      claimMobilePreview(stage, !userPaused);
      if (userPaused) {
        mobileAuto = optedIn = false;
        reset();
        return;
      }
    }
    sync();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .45;
    if (visible && !mobilePreview.matches && !reduced.matches && !stage.hasAttribute('aria-hidden')) player.prepare();
    if (visible && stage.matches(':hover')) enterPreview();
    sync();
  }, { threshold: [0, .45] }).observe(stage);
  document.addEventListener('visibilitychange', sync);
  hover.addEventListener('change', () => { pointerInside = false; optedIn = false; sync(); });
  window.addEventListener('blur', () => { pointerInside = false; optedIn = false; sync(); });
  window.addEventListener('focus', () => { if (stage.matches(':hover')) enterPreview(); });
  reduced.addEventListener('change', () => { optedIn = false; sync(); });
  if (viewer) new MutationObserver(sync).observe(viewer, { attributes: true, attributeFilter: ['open'] });
  render();
});
