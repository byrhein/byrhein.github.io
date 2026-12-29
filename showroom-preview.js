import { claimMobilePreview, mobilePreview, registerMobilePreview } from './mobile-preview.js';

import { revealShowroom } from './showroom-reveal.js';
import { previewPlayer } from './preview-player.js?v=network-3';

const stage = document.querySelector('[data-showroom-preview]');
if (stage) {
  const frame = stage.querySelector('.work-film-frame');
  const link = frame.querySelector('.work-film-open');
  const toggle = frame.querySelector('.work-film-toggle');
  const film = frame.querySelector('.showroom-orbit-film');
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const returnButton = document.createElement('button');
  returnButton.type = 'button';
  returnButton.className = 'showroom-return';
  returnButton.textContent = '返回作品集';
  returnButton.hidden = true;
  const status = document.createElement('button');
  status.type = 'button';
  status.className = 'showroom-status';
  status.hidden = true;
  frame.append(returnButton, status);
  stage.querySelector('.work-film-controls').hidden = false;
  const route = '#porsche-interactive-showroom';
  let page, observer, loadTimer, hoverTimer, animation, opener;
  let expanded = false, oldOverflow;
  let previewRequested = false, pointerInside = false, pausedByUser = false;
  const orbitStart = 1; // The first second moves from the poster camera to the orbit.
  const player = previewPlayer(film, () => {
    if (previewRequested && !expanded) stage.setAttribute('data-orbit-visible','');
  }, () => { if (!expanded) stop(); });

  function preview() {
    hoverTimer = 0;
    if (expanded || document.hidden || previewRequested) return;
    previewRequested = true;
    stage.dataset.state = 'loading';
    toggle.textContent = 'Ⅱ';
    toggle.setAttribute('aria-label','停止展厅自动巡游');
    toggle.setAttribute('aria-pressed','true');
    player.play(reduced.matches ? orbitStart : 0);
  }
  film.addEventListener('ended', () => {
    if (previewRequested && !expanded) player.play(orbitStart);
  });

  function stop() {
    if (expanded) return;
    clearTimeout(hoverTimer);
    hoverTimer = 0;
    clearTimeout(loadTimer);
    previewRequested = false;
    stage.removeAttribute('data-orbit-visible');
    player.pause();
    observer?.disconnect();
    page?.remove();
    page = null;
    status.hidden = true;
    stage.dataset.state = 'cover';
    toggle.textContent = '▷';
    toggle.setAttribute('aria-label','播放展厅自动巡游');
    toggle.setAttribute('aria-pressed','false');
  }

  function failed() {
    if (!expanded) return;
    clearTimeout(loadTimer);
    status.hidden = false;
    status.disabled = false;
    status.textContent = '展厅加载受阻 · 点击重试';
  }

  status.addEventListener('click', () => {
    if (!expanded || status.disabled) return;
    observer?.disconnect();
    page?.remove();
    page = null;
    start(!reduced.matches);
    returnButton.focus({ preventScroll: true });
  });

  function start(cruise) {
    clearTimeout(hoverTimer);
    hoverTimer = 0;
    if (page || (document.hidden && !expanded)) return;
    stage.dataset.state = 'loading';
    status.disabled = true;
    status.textContent = '正在加载展厅…';
    status.hidden = false;
    const instance = document.createElement('iframe');
    page = instance;
    page.className = 'showroom-preview-page';
    page.title = 'Porsche GT3 R 完整互动展厅';
    page.inert = !expanded;
    page.tabIndex = expanded ? 0 : -1;
    page.allowFullscreen = true;
    page.src = link.href;
    page.addEventListener('load', () => {
      if (page !== instance) return;
      const doc = page.contentDocument;
      const loading = doc?.querySelector('#loading');
      const drive = doc?.querySelector('#drive');
      if (!loading || !drive) { failed(); return; }
      doc.addEventListener('keydown', event => {
        if (expanded && event.key === 'Escape' && !doc.fullscreenElement) requestReturn();
      });
      function reveal() {
        if (page !== instance) return;
        if (!loading.hidden || drive.disabled) {
          const percent = loading.querySelector('#loading-percent');
          if (!percent) { failed(); return; }
          status.textContent = '正在加载展厅 ' + percent.textContent;
          clearTimeout(loadTimer);
          loadTimer = setTimeout(failed, 90000);
          return;
        }
        status.hidden = true;
        observer.disconnect();
        clearTimeout(loadTimer);
        if (stage.hasAttribute('data-orbit-visible') && !film.paused && film.currentTime < orbitStart) {
          loadTimer = setTimeout(transfer, (orbitStart - film.currentTime) * 1000);
        } else transfer();
      }
      function transfer() {
        if (page !== instance) return;
        player.pause();
        if (stage.hasAttribute('data-orbit-visible') && film.duration > 0) {
          doc.dispatchEvent(new doc.defaultView.CustomEvent('portfolio-orbit-resume', {
            detail: Math.max(0, film.currentTime - orbitStart) / (film.duration - orbitStart)
          }));
          stage.dataset.state = 'playing';
          stage.removeAttribute('data-orbit-visible');
        } else {
          revealShowroom(doc, stage, reduced.matches, cruise);
        }
      }
      observer = new MutationObserver(reveal);
      observer.observe(loading, {attributeFilter:['hidden'], childList:true, subtree:true});
      observer.observe(drive, {attributes:true, attributeFilter:['disabled']});
      reveal();
    }, {once:true});
    frame.prepend(page);
    loadTimer = setTimeout(failed, 90000);
    toggle.textContent = 'Ⅱ';
    toggle.setAttribute('aria-label','停止展厅自动巡游');
    toggle.setAttribute('aria-pressed','true');
  }

  function layout(width, height, logicalWidth) {
    frame.style.setProperty('--showroom-width', logicalWidth + 'px');
    frame.style.setProperty('--showroom-height', height * logicalWidth / width + 'px');
    frame.style.setProperty('--showroom-scale', String(width / logicalWidth));
  }
  new ResizeObserver(([entry]) => {
    if (!expanded) layout(entry.contentRect.width, entry.contentRect.height, 1440);
    else if (!animation) layout(innerWidth, innerHeight, innerWidth);
  }).observe(frame);

  function enter(trigger, pushHistory) {
    if (expanded) return;
    if (!frame.showPopover) { location.assign(link.href); return; }
    const rect = frame.getBoundingClientRect();
    expanded = true;
    opener = trigger;
    start(!reduced.matches);
    page.inert = false;
    page.tabIndex = 0;
    oldOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    frame.setAttribute('popover','manual');
    frame.showPopover();
    returnButton.hidden = false;
    returnButton.focus({preventScroll:true});
    if (pushHistory) history.pushState({...history.state,portfolioShowroom:true},'',route);

    const startTime = performance.now();
    const duration = reduced.matches ? 0 : 540;
    function grow(now) {
      const t = duration ? Math.min(1, Math.max(0,(now-startTime)/duration)) : 1;
      const progress = 1 - (1-t)**3;
      const width = rect.width + (innerWidth-rect.width)*progress;
      const height = rect.height + (innerHeight-rect.height)*progress;
      Object.assign(frame.style,{left:rect.left*(1-progress)+'px',top:rect.top*(1-progress)+'px',
        width:width+'px',height:height+'px',borderRadius:8*(1-progress)+'px'});
      layout(width,height,1440+(innerWidth-1440)*progress);
      if (t < 1) animation=requestAnimationFrame(grow);
      else {
        animation=0;
        frame.style.width='100vw';
        frame.style.height='100dvh';
      }
    }
    grow(startTime);
  }

  function close() {
    if (!expanded) return;
    cancelAnimationFrame(animation);
    animation=0;
    expanded=false;
    returnButton.hidden=true;
    frame.hidePopover();
    frame.removeAttribute('popover');
    frame.removeAttribute('style');
    document.documentElement.style.overflow=oldOverflow;
    stop();
    opener?.focus({preventScroll:true});
  }
  function requestReturn() {
    if (history.state?.portfolioShowroom) history.back();
    else {
      history.replaceState(history.state,'','#porsche-showroom-card');
      close();
    }
  }
  function restoreRoute() {
    if (location.hash===route) enter(link,false);
    else close();
  }
  stage.closest('.pcard').querySelectorAll('a[data-project-link]').forEach(entry=>{
    entry.addEventListener('click',event=>{
      if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !frame.showPopover) return;
      event.preventDefault();
      enter(entry,true);
    });
  });
  registerMobilePreview(stage, { start: preview, stop });
  stage.addEventListener('railstop', stop);
  function resumeHover() {
    if (expanded || reduced.matches || !hover.matches || pausedByUser || hoverTimer || previewRequested) return;
    if (!pointerInside && !frame.matches(':hover')) return;
    if (stage.hasAttribute('aria-hidden') || stage.closest('.moving, .dragging, .switching')) return;
    hoverTimer = setTimeout(preview,120);
  }
  function trackPointer(event) {
    if (event.pointerType === 'touch' || expanded) return;
    // Pointer entry can precede the first :hover style update. Also handle
    // a cover scrolling under the pointer while the card is being arranged.
    pointerInside = true;
    resumeHover();
  }
  frame.addEventListener('pointerenter', trackPointer);
  frame.addEventListener('pointermove', trackPointer);
  frame.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    pointerInside = pausedByUser = false;
    stop();
  });
  stage.addEventListener('railsettled', resumeHover);
  window.addEventListener('focus', resumeHover);
  toggle.addEventListener('click', () => {
    pausedByUser = previewRequested;
    claimMobilePreview(stage, !previewRequested);
    if (previewRequested) stop();
    else preview();
  });
  frame.addEventListener('focusout',event=>{
    if (!mobilePreview.matches && !frame.contains(event.relatedTarget) && !frame.matches(':hover')) stop();
  });
  returnButton.addEventListener('click',requestReturn);
  document.addEventListener('keydown',event=>{if(expanded && event.key==='Escape') requestReturn()});
  document.addEventListener('focusin',event=>{
    if(expanded && !frame.contains(event.target)) returnButton.focus({preventScroll:true});
  });
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) {
      pointerInside = false;
      stop();
    } else if (!expanded && !reduced.matches && !stage.hasAttribute('aria-hidden')) {
      if (!mobilePreview.matches) player.prepare();
      resumeHover();
    }
  }).observe(stage);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else resumeHover()});
  window.addEventListener('pagehide',()=>{close();stop()});
  window.addEventListener('pageshow',restoreRoute);
  window.addEventListener('hashchange',restoreRoute);
  reduced.addEventListener('change',stop);
  hover.addEventListener('change',stop);
  stop();
  restoreRoute();
  resumeHover();
}
