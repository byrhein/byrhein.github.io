// Match the camera and typography used to render the portfolio poster.
export function revealShowroom(doc, stage, reduced, cruise) {
  const brand = doc.querySelector('.brand-scene');
  const word = brand.querySelector('.backdrop-word');
  const pose = progress => doc.dispatchEvent(new doc.defaultView.CustomEvent('portfolio-camera-reveal', {detail: progress}));
  const style = doc.createElement('style');
  style.textContent = `
    .hero .brand-scene{top:8%!important;transform:none!important}
    .brand-scene>span{font-size:16px;letter-spacing:5px}
    .brand-scene .backdrop-word{font-size:clamp(120px,22vw,350px);line-height:.86;margin-top:46px}
    .brand-scene small,.hero>:not(.brand-scene):not(#viewport):not(#loading){opacity:0}`;
  doc.head.append(style);
  pose(0);
  const firstBrand = brand.getBoundingClientRect();
  const firstWord = word.getBoundingClientRect();
  const firstSize = parseFloat(doc.defaultView.getComputedStyle(word).fontSize);
  stage.dataset.state = 'playing';
  // Give the matched WebGL frame a paint before withdrawing the poster pose.
  const view = doc.defaultView;
  view.requestAnimationFrame(() => view.requestAnimationFrame(() => {
    style.remove();
    const duration = reduced ? 0 : 500;
    const options = {duration, easing:'ease-out'};
    const offset = firstBrand.top - brand.getBoundingClientRect().top;
    brand.animate([{translate:'0 ' + offset + 'px'}, {translate:'0 0'}], options);
    const scale = firstSize / parseFloat(view.getComputedStyle(word).fontSize);
    const wordOffset = firstWord.top - word.getBoundingClientRect().top - offset;
    word.animate([{scale:String(scale),translate:'0 ' + wordOffset + 'px'}, {scale:'1',translate:'0 0'}], options);
    for (const item of doc.querySelectorAll('.topbar,.copy,.telemetry,.drive-wrap,.prompts,.sections,footer,.brand-scene small')) {
      item.animate([{opacity:0},{opacity:0,offset:.32},{opacity:1}], {duration});
    }
    const start = view.performance.now();
    function move(now) {
      const progress = duration ? Math.max(0,Math.min(1,(now-start)/duration)) : 1;
      pose(progress * progress * (3 - 2 * progress));
      if (progress < 1) view.requestAnimationFrame(move);
      else if (cruise) doc.querySelector('#auto-orbit').click();
    }
    view.requestAnimationFrame(move);
  }));
}
