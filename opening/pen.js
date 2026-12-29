import { clamp, fade, mix, el } from './easing.js';
import { openingImage } from './assets.js';

function penLight(ctx,atlas,fraction) {
  const v=clamp(fraction)*12,idx=Math.floor(v);
  const row=atlas.naturalHeight/13;
  ctx.clearRect(0,0,768,96);
  ctx.drawImage(atlas,0,idx*row,atlas.naturalWidth,row,0,0,768,96);
  if(idx<12) {
    ctx.globalAlpha=v-idx;
    ctx.drawImage(atlas,0,(idx+1)*row,atlas.naturalWidth,row,0,0,768,96);
    ctx.globalAlpha=1;
  }
}

// The same nib plants a small ink sprout on the cover and on the slope.
function bloom(ctx,x,y,age,size,variant=0){
  if(age<0 || age>=1.65)return;
  const growing=fade(age,.07,.58);
  const strength=1-fade(age,1.04,1.65);
  const scale=Math.min(1.18,Math.max(.75,size/142));
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  ctx.globalAlpha=strength;
  ctx.lineJoin=ctx.lineCap='round';
  ctx.strokeStyle='#395f43';
  ctx.fillStyle='#254936';
  const dot=2+3*Math.sin(Math.PI*fade(age,0,.36));
  ctx.beginPath();
  ctx.arc(0,0,dot,0,Math.PI*2);
  ctx.fill();

  const flick=fade(age,.04,.55);
  ctx.lineWidth=1.35;
  for(let i=0;i<6 && flick<1;i++){
    const angle=-2.94+i*.53+.08*variant;
    const d=(i%2?32:46)*flick;
    ctx.beginPath();
    ctx.arc(Math.cos(angle)*d,Math.sin(angle)*d+11*flick*flick,
      (1-flick)*(i%2?1.8:2.8),0,Math.PI*2);
    ctx.fill();
  }
  ctx.rotate(-.28+variant*.105);
  ctx.beginPath();
  ctx.moveTo(0,0);
  ctx.quadraticCurveTo(-4*growing,-18*growing,4*growing*growing,-40*growing);
  ctx.stroke();
  function leaf(x,y,direction,progress) {
    if(!progress)return;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(progress*direction,progress);
    ctx.fillStyle='#d4e6bf';
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.bezierCurveTo(-1,-12,8,-21,23,-21);
    ctx.bezierCurveTo(23,-9,14,0,0,0);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,0);
    ctx.quadraticCurveTo(6,-9,16,-15);
    ctx.stroke();
    ctx.restore();
  }
  leaf(-1,-19,-1,fade(age,.31,.62));
  leaf(4,-39,1,fade(age,.53,.88));
  ctx.restore();
}

function tapPose(pose,age,hover){
  const flick=Math.sin(Math.PI*fade(age,0,.36));
  pose.angle+=flick*10-hover*3.6;
  pose.y-=flick*pose.size*.049;
  pose.light=clamp(pose.light+flick*.47+hover*.2);
}

// A soft lift precedes the two ripples. Keep their centre fixed to the paper.
function nibHint(ctx, pose, elapsed) {
  const beat = elapsed % 4.8;
  const lift = Math.sin(Math.PI * fade(beat, 0, .86));
  pose.y -= lift * Math.min(7, pose.size * .036);
  pose.angle -= lift * 2.8;
  pose.light = clamp(pose.light + lift * .23);
  ctx.save();
  ctx.translate(88, 88);
  ctx.rotate(-.2);
  ctx.strokeStyle = '#315738';
  ctx.fillStyle = '#3d6244';
  for (const delay of [.72, 1.06]) {
    const t = clamp((beat - delay) / 1.38);
    if (!t || t === 1) continue;
    const radius = 3 + (1 - (1 - t) ** 2) * Math.min(32, pose.size * .18);
    ctx.globalAlpha = .68 * Math.sin(Math.PI * Math.sqrt(t));
    ctx.lineWidth = 1.9 - t;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * .64, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (delay === .72) {
      ctx.beginPath();
      ctx.arc(0, 0, 3.4 - t * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function penAction(){
  const target=el('#pen-action');
  const layer=el('#pen-ink');
  const ctx=layer.getContext('2d');
  ctx.setTransform(2,0,0,2,0,0);
  let start=null,hint=0,clock=0,over=false,hover=0,variant=0;
  const setHover=value=>{over=value};
  target.addEventListener('pointerenter',event=>setHover(event.pointerType!=='touch'));
  target.addEventListener('pointerleave',()=>setHover(false));
  target.addEventListener('focus',()=>setHover(true));
  target.addEventListener('blur',()=>setHover(false));
  target.onclick=()=>{
    if(target.disabled)return;
    start=clock;
    variant=(variant+1)%3;
  };
  function reset(){
    target.disabled=true;
    layer.hidden=true;
    start=null;
    hover=0;
    over=false;
    target.toggleAttribute('data-drawing',false);
  }
  function render(pose,t,dt,enabled,still){
    clock=t;
    if(!enabled){
      if(!target.disabled)reset();
      return;
    }
    if(target.disabled){
      hint=t+.2;
      target.disabled=false;
    }
    const {x,y,angle,size}=pose;
    target.style.width=(size+18)+'px';
    target.style.transform='translate3d('+x+'px,'+y+'px,0) rotate('+angle+'deg)';
    const age=start===null?Infinity:t-start;
    const active=age<1.65;
    target.toggleAttribute('data-drawing',active);
    const cue=t-hint;
    const pulse = !still && pose.cue > 0 && start === null && cue >= 0 && cue % 4.8 < 2.45;
    layer.hidden=!(active||pulse);
    if(!layer.hidden) {
      ctx.clearRect(0,0,176,176);
      layer.style.transform='translate3d('+(x-88)+'px,'+(y-88)+'px,0)';
      if(pulse)nibHint(ctx,pose,cue);
      else bloom(ctx,88,88,still ? .95 : age,size,variant);
    }
    if(!still) {
      hover=mix(hover,over?1:0,1-Math.exp(-dt*13));
      tapPose(pose,age,hover);
    }
  }
  return {reset,render};
}

// Share one lit nib between the desk and the interactive SVG route.
const pen = el('#pen');
const layer = el('.pen-layer');
const ctx = pen.getContext('2d');
let atlas;
export const penReady = openingImage('studio').then(image => { atlas = image; });
let feedbackTimer = 0;
let actionTime = 0;
let previousLight = -1;
const action = penAction();

export function paintPen(pose, t, dt, enabled, still = false) {
  action.render(pose, t, dt, enabled, still);
  const light = Math.round(pose.light * 100) / 100;
  if (light !== previousLight) {
    penLight(ctx, atlas, light);
    previousLight = light;
  }
  pen.style.transform = 'translate3d(' + pose.x + 'px,' + (pose.y - 48) + 'px,0) rotate(' +
    pose.angle + 'deg) scale(' + pose.size / 768 + ')';
  const shadow = Math.round(12 + pose.depth * 30);
  pen.style.filter = 'drop-shadow(0 ' + shadow + 'px ' + shadow + 'px rgb(38 32 16 / 30%))';
}

export function dockPen(stage, nib, reduced) {
  action.reset();
  stage.append(layer);
  stage.classList.add('has-pen');
  let x = 0;
  let wind = 0;
  stage.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') x = event.clientX / innerWidth * 2 - 1;
  });
  stage.addEventListener('pointerleave', () => { x = 0; });
  function update(dt) {
    layer.hidden = nib.getAttribute('visibility') === 'hidden';
    if (layer.hidden) return;
    const point = nib.getCTM();
    if (!point) return;
    const phone = innerWidth / innerHeight <= .75 || (innerWidth <= 700 && innerHeight > innerWidth);
    const size = phone ? innerWidth * .19 : Math.min(innerWidth * .211, innerHeight * .316, 340) * .51;
    wind = mix(wind, x, 1 - Math.exp(-dt * 7));
    const pose = {x:point.e, y:point.f, angle:-62 + 1.65 * wind, size, depth:0, light:.65 + .26 * wind};
    actionTime += dt;
    paintPen(pose, actionTime, dt, true, reduced.matches);
  }
  // Even a still scene gives immediate feedback to an explicit tap.
  el('#pen-action').addEventListener('click', () => {
    if (!reduced.matches) return;
    update(0);
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => update(2), 1600);
  });
  return update;
}
