const stage = document.querySelector('.orbit-stage');
const motto = document.querySelector('.orbit-motto');
const category = document.querySelector('#orbit-category');
const counter = document.querySelector('#orbit-count');
const title = document.querySelector('#orbit-link');
const description = document.querySelector('#orbit-description');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const back = document.querySelector('.gallery-switch');

async function portfolioItems() {
  const response = await fetch('./index.html');
  if (!response.ok) throw new Error('Portfolio request returned ' + response.status);
  const template = document.createElement('template');
  template.innerHTML = await response.text();
  return [...template.content.querySelectorAll('.work-section .pcard, #skills .pcard')].map(card => {
    const image = card.querySelector('.work-film-cover, .winter-diary-gallery img, .collage-art img');
    const cover = image?.getAttribute('src') ?? card.querySelector('.skill-film').getAttribute('poster');
    const link = card.querySelector('.pinfo-main');
    return {
      id: card.id, category: card.closest('section').querySelector('.section-heading h2').textContent,
      name: card.querySelector('h3').textContent.trim(), detail: card.querySelector('.pinfo p').textContent.trim(),
      href: link.getAttribute('href'), target: link.getAttribute('target') || '_self',
      cover, alt: image?.alt || card.querySelector('h3').textContent.trim()
    };
  });
}

function mount(items) {
  if (!items.length) throw new Error('Empty portfolio');
  const count = items.length;
  const wrap = value => (value % count + count) % count;
  const hash = location.hash.slice(1);
  const initial = hash === 'skills' ? items.findIndex(item => item.category === 'Skills') : items.findIndex(item => item.id === hash);
  let position = Math.max(0,initial);
  let target = position;
  let selected = -1;
  let width, height, cardWidth;
  let opening = reduced.matches ? 1 : 0;
  const start = performance.now();
  let frame = 0;
  let lastFrame = start;
  let snapTimer;
  let grip;
  let hoverX;
  let suppressClick = false;

  const covers = items.map(item => {
    const cover = document.createElement('a');
    cover.className = 'orbit-cover';
    cover.dataset.card = item.id;
    cover.href = item.href;
    cover.target = item.target;
    cover.rel = 'noopener';
    cover.draggable = false;
    cover.setAttribute('aria-label',item.name);
    const img = new Image();
    img.alt = item.alt;
    img.draggable = false;
    img.src = item.cover;
    cover.append(img);
    stage.append(cover);
    return cover;
  });

  function caption() {
    const index = wrap(Math.round(position));
    if (index === selected) return;
    selected = index;
    const item = items[index];
    category.textContent = item.category;
    counter.textContent = String(index+1).padStart(2,'0') + ' / ' + String(count).padStart(2,'0');
    title.querySelector('span').textContent = item.name;
    title.href = item.href;
    title.target = item.target;
    title.rel = 'noopener';
    description.textContent = item.detail;
    back.href = './#' + item.id;
    covers.forEach((cover,i) => { cover.tabIndex = -1; cover.dataset.selected = String(i === index); });
  }

  function paint() {
    const radiusX = Math.min(width * (width < 680 ? .39 : .37),680);
    const radiusY = Math.min(height * .31, width * .29,220);
    const stripStep = Math.min(width * .079,95);
    const fraction = (1 - opening);
    motto.style.opacity = String(Math.min(1,.16 + opening*1.2));
    for (let i=0; i<count; i++) {
      const offset = wrap(i-position + count/2) - count/2;
      const angle = offset * 2*Math.PI/count;
      const side = Math.sin(angle);
      const depth = Math.cos(angle);
      const x = stripStep*offset*fraction + side*radiusX*opening;
      const y = -stripStep*offset*.32*fraction + (depth*radiusY - side*radiusY*.14)*opening;
      const scale = stripStep/cardWidth*fraction + (.74+.28*depth)*opening;
      const rotation = -18*fraction - side*5*opening;
      const turn = side*57*opening;
      const cover = covers[i];
      cover.style.transform = 'translate(-50%,-50%) translate3d(' + x + 'px,' + y + 'px,0) perspective(850px) rotateZ(' + rotation + 'deg) rotateY(' + turn + 'deg) scale(' + scale + ')';
      cover.style.zIndex = String(Math.round(55 + depth*40));
    }
    caption();
  }

  function tick(now) {
    frame = 0;
    const dt = Math.min(64,now-lastFrame);
    lastFrame = now;
    if (opening < 1) {
      const t = Math.min(1,Math.max(0,(now-start-260)/1700));
      opening = t*t*(3-2*t);
    }
    const gap = target-position;
    position = reduced.matches || Math.abs(gap)<.002 ? target : position+gap*(1-Math.exp(-dt/78));
    paint();
    if (opening<1 || position!==target) frame=requestAnimationFrame(tick);
  }
  function requestPaint() {
    if (frame) return;
    lastFrame=performance.now();
    frame=requestAnimationFrame(tick);
  }
  function measure() {
    width=stage.clientWidth;
    height=stage.clientHeight;
    cardWidth=covers[0].offsetWidth;
    paint();
  }
  function move(value, snap = false) {
    opening=1;
    target=value;
    clearTimeout(snapTimer);
    if (snap) snapTimer=setTimeout(() => move(Math.round(target)),170);
    requestPaint();
  }
  const spin = pixels => pixels / Math.max(110,Math.min(220,width*.24));
  document.querySelector('.orbit-main').addEventListener('wheel',event => {
    if (event.ctrlKey) return;
    event.preventDefault();
    const delta = Math.abs(event.deltaX)>Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    const unit = [1,16,height][event.deltaMode] || 1;
    // A discrete mouse-wheel notch advances once. Trackpad deltas remain continuous.
    const distance = delta*unit;
    const step = !Number.isInteger(delta) || Math.abs(distance)<50 ? distance/105 : Math.sign(distance)*Math.min(3,Math.max(1,Math.abs(distance)/105));
    move(target+step,true);
  },{passive:false});

  stage.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button!==0) return;
    hoverX=undefined;
    clearTimeout(snapTimer);
    grip={id:event.pointerId,x:event.clientX,y:event.clientY,origin:target,drag:false};
    suppressClick=false;
  });
  stage.addEventListener('pointermove',event => {
    if (grip?.id===event.pointerId) {
      const dx=event.clientX-grip.x;
      const dy=event.clientY-grip.y;
      const distance=Math.abs(dx)>=Math.abs(dy) || event.pointerType==='mouse' ? dx : dy;
      if (!grip.drag && Math.abs(distance)<7) return;
      grip.drag=true;
      stage.setPointerCapture(grip.id);
      move(grip.origin-spin(distance));
    } else if (event.pointerType==='mouse' && !event.buttons && !reduced.matches) {
      if (hoverX!==undefined && opening===1) move(target+spin(hoverX-event.clientX),true);
      hoverX=event.clientX;
    }
  });
  stage.addEventListener('pointerleave',() => { hoverX=undefined; });
  function release(event) {
    if (grip?.id!==event.pointerId) return;
    if (grip.drag) {
      suppressClick=true;
      move(Math.round(target));
      setTimeout(() => { suppressClick=false; },0);
    }
    grip=undefined;
  }
  window.addEventListener('pointerup',release);
  stage.addEventListener('pointercancel',release);
  stage.addEventListener('click',event => {
    const cover=event.target.closest('.orbit-cover');
    if (!cover) return;
    const index=covers.indexOf(cover);
    if (suppressClick || index!==selected) {
      event.preventDefault();
      if (!suppressClick) move(position+wrap(index-position+count/2)-count/2);
    }
  });
  stage.addEventListener('keydown',event => {
    const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1};
    if (event.key in offsets) { event.preventDefault(); move(Math.round(target)+offsets[event.key]); }
    if (event.key==='Home' || event.key==='End') { event.preventDefault(); move(event.key==='Home' ? 0 : count-1); }
    if (event.key==='Enter' && event.target===stage) { event.preventDefault(); title.click(); }
  });
  reduced.addEventListener('change',() => move(Math.round(target)));
  new ResizeObserver(measure).observe(stage);
  measure();
  requestPaint();
}

try {
  mount(await portfolioItems());
} catch (error) {
  console.error('Gallery initialization failed',error);
  description.textContent='展廊暂时无法载入。可通过右上角的网页视图浏览作品。';
}
