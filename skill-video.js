import { claimMobilePreview, mobilePreview, registerMobilePreview } from './mobile-preview.js';

const stage = document.querySelector('.video-demo');
if (stage) {
  const video = stage.querySelector('video');
  const toggle = stage.querySelector('.video-toggle');
  const replay = stage.querySelector('.video-replay');
  const label = stage.querySelector('.video-label');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = false, userPaused = false, motionOptIn = false, failed = false;
  let revision = 0, mobileAuto = false;
  video.muted = true;

  function render() {
    const paused = video.paused;
    toggle.textContent = paused ? '▷' : 'Ⅱ';
    toggle.setAttribute('aria-label', paused ? '播放插画视频' : '暂停插画视频');
    toggle.setAttribute('aria-pressed', String(userPaused));
    stage.dataset.active = String(!paused);
  }
  async function sync() {
    const ticket = ++revision;
    const inView = document.documentElement.dataset.view !== 'carousel' || stage.closest('.current');
    const active = (!mobilePreview.matches || mobileAuto || motionOptIn) && inView && visible && !document.hidden && !userPaused && !failed && (!reduced.matches || motionOptIn);
    if (!active) {
      video.pause();
      if (mobilePreview.matches && !motionOptIn && video.readyState) video.currentTime = 0;
      render();
      return;
    }
    try { await video.play(); }
    catch {
      if (ticket !== revision) return;
      userPaused = true;
      if (mobilePreview.matches) claimMobilePreview(stage, false);
    }
    if (ticket === revision) render();
  }
  registerMobilePreview(stage, {
    start() {
      mobileAuto = true;
      userPaused = false;
      sync();
    },
    stop() {
      mobileAuto = motionOptIn = userPaused = false;
      sync();
    },
  });
  mobilePreview.addEventListener('change', () => {
    mobileAuto = motionOptIn = userPaused = false;
    sync();
  });
  toggle.addEventListener('click', () => {
    userPaused = !video.paused;
    if (!userPaused) motionOptIn = true;
    if (mobilePreview.matches) {
      claimMobilePreview(stage, !userPaused);
      if (userPaused) mobileAuto = motionOptIn = false;
    }
    sync();
  });
  replay.addEventListener('click', () => {
    video.currentTime = 0;
    userPaused = false;
    motionOptIn = true;
    claimMobilePreview(stage, true);
    sync();
  });
  video.addEventListener('timeupdate', () => {
    const progress = Number.isFinite(video.duration) && video.duration > 0 ? video.currentTime / video.duration : 0;
    stage.style.setProperty('--demo-progress', progress);
  });
  video.addEventListener('play', render);
  video.addEventListener('pause', render);
  const fail = () => {
    failed = true;
    stage.dataset.failed = 'true';
    label.textContent = '预览暂不可用 · 可查看完整影片';
    toggle.disabled = replay.disabled = true;
    sync();
  };
  video.addEventListener('error', fail);
  video.querySelector('source').addEventListener('error', fail);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }, { threshold: 0 }).observe(stage);
  stage.addEventListener('railchange', sync);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => {
    motionOptIn = false;
    sync();
  });
  render();
}
