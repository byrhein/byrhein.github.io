const card = document.querySelector('#winter-diary-card');

if (card) {
  const frame = card.querySelector('.winter-diary-prototype');
  const projectLink = card.querySelector('.winter-diary-link');
  const openButton = card.querySelector('.winter-diary-open');
  let transitioning = false;

  function waitForLoad(target) {
    return new Promise(resolve => {
      const timeout = window.setTimeout(() => resolve(false), 5000);
      target.addEventListener('load', () => {
        window.clearTimeout(timeout);
        resolve(true);
      }, { once: true });
    });
  }

  async function openProject() {
    if (transitioning) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      location.assign(projectLink.href);
      return;
    }
    transitioning = true;

    const rect = frame.getBoundingClientRect();
    const prototypeOverlay = document.createElement('iframe');
    prototypeOverlay.className = 'winter-diary-transition';
    prototypeOverlay.title = '正在打开 Winter Diary';
    prototypeOverlay.src = frame.src;
    Object.assign(prototypeOverlay.style, {
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
    });
    const prototypeReady = waitForLoad(prototypeOverlay);
    document.body.append(prototypeOverlay);

    if (!await prototypeReady) {
      prototypeOverlay.remove();
      transitioning = false;
      location.assign(projectLink.href);
      return;
    }
    prototypeOverlay.contentWindow.postMessage({ type: 'winter-diary-expand' }, location.origin);
    const expansion = prototypeOverlay.animate([
      { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px`, clipPath: 'inset(0 round 28px)' },
      { left: '0px', top: '0px', width: '100vw', height: '100dvh', clipPath: 'inset(0 round 0px)' },
    ], { duration: 680, easing: 'cubic-bezier(.76, 0, .24, 1)', fill: 'forwards' });

    try {
      await expansion.finished;
    } catch {
      prototypeOverlay.remove();
      transitioning = false;
      return;
    }

    const projectOverlay = document.createElement('iframe');
    projectOverlay.className = 'winter-diary-transition winter-diary-reveal';
    projectOverlay.title = 'Winter Diary 完整网站';
    projectOverlay.src = projectLink.href;
    const projectReady = waitForLoad(projectOverlay);
    document.body.append(projectOverlay);

    if (!await projectReady) {
      location.assign(projectLink.href);
      return;
    }

    const reveal = projectOverlay.animate([
      { clipPath: 'inset(0 100% 0 0)' },
      { clipPath: 'inset(0 0 0 0)' },
    ], { duration: 780, easing: 'cubic-bezier(.76, 0, .24, 1)', fill: 'forwards' });

    try {
      await reveal.finished;
    } catch {
      location.assign(projectLink.href);
      return;
    }

    location.assign(projectLink.href);
  }

  window.addEventListener('message', event => {
    if (event.source === frame.contentWindow && event.data?.type === 'winter-diary-open') openProject();
  });
  openButton.addEventListener('click', openProject);
  projectLink.addEventListener('click', event => {
    event.preventDefault();
    openProject();
  });
}
