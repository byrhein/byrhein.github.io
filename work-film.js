import { claimMobilePreview, mobilePreview, registerMobilePreview } from './mobile-preview.js';

document.querySelectorAll('.work-film-demo:not([data-showroom-preview])').forEach(stage => {
  const video = stage.querySelector('video');
  const inVideo = Boolean(stage.closest('#video'));
  const dissolve = stage.hasAttribute('data-cover-dissolve');
  const previewStart = Number(video.dataset.start || 0);
  const toggle = stage.querySelector('.work-film-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const viewer = document.querySelector('#film-viewer');
  let visible = false, pointerInside = false, userPaused = false, optedIn = false, failed = false;
  let timer = 0, revision = 0, starting = false, mobileAuto = false;
  video.muted = true;
  stage.querySelector('.work-film-controls').hidden = false;
  const wantsPreview = () => optedIn || (mobilePreview.matches ? mobileAuto : pointerInside);
  const allowed = () => visible && wantsPreview() && !document.hidden && !viewer?.open && !userPaused && !failed && (!reduced.matches || optedIn);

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
    revision++;
    video.pause();
  }
  function reset() {
    cancel();
    stage.dataset.state = 'cover';
    if (!dissolve && video.readyState) video.currentTime = previewStart;
    render();
  }
  async function play(ticket) {
    timer = 0;
    if (ticket !== revision || !allowed()) return;
    starting = true;
    render();
    try {
      if (video.currentTime < previewStart) video.currentTime = previewStart;
      if (dissolve && stage.dataset.state === 'loading' && video.readyState) video.currentTime = 0;
      await video.play();
      if (ticket !== revision || !allowed()) {
        if (!allowed()) video.pause();
        return;
      }
      stage.dataset.state = 'playing';
    } catch {
      if (ticket !== revision) return;
      userPaused = true;
      if (mobilePreview.matches) claimMobilePreview(stage, false);
      stage.dataset.state = 'cover';
    } finally {
      if (ticket === revision) { starting = false; render(); }
    }
  }
  video.addEventListener('ended', () => {
    if (!allowed()) { reset(); return; }
    video.currentTime = previewStart;
    video.play().catch(() => {
      failed = true;
      stage.dataset.state = 'cover';
      render();
    });
  });
  function sync() {
    if (!visible || !wantsPreview() || document.hidden || viewer?.open || (reduced.matches && !optedIn) || failed) { reset(); return; }
    if (userPaused) { cancel(); render(); return; }
    if (timer || starting || !video.paused) return;
    const ticket = ++revision;
    if (stage.dataset.state === 'playing') { play(ticket); return; }
    stage.dataset.state = 'loading';
    if (optedIn || mobileAuto) { play(ticket); return; }
    const quickPreview = inVideo && document.documentElement.dataset.view === 'carousel';
    const dwell = quickPreview ? 240 : (dissolve ? 180 : 1000);
    timer = setTimeout(() => play(ticket), dwell);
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
  const fail = () => {
    failed = true;
    stage.setAttribute('aria-label', `${stage.closest('.pcard').querySelector('h3').textContent}：预览暂不可用`);
    toggle.disabled = true;
    sync();
  };
  video.addEventListener('error', fail);
  video.querySelector('source').addEventListener('error', fail);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .45;
    sync();
  }, { threshold: [0, .45] }).observe(stage);
  document.addEventListener('visibilitychange', sync);
  hover.addEventListener('change', () => { pointerInside = false; optedIn = false; sync(); });
  window.addEventListener('blur', () => { pointerInside = false; optedIn = false; sync(); });
  reduced.addEventListener('change', () => { optedIn = false; sync(); });
  if (viewer) new MutationObserver(sync).observe(viewer, { attributes: true, attributeFilter: ['open'] });
  render();
});
