import { clamp, fade, mix } from './easing.js';
import { closeup, inkLines, lineEnd, writeStart, writeDuration, writeEnd, writingPoint } from './writing.js';
import { desk, ridge, credit, portrait, sheet } from './paper.js';

export function turningPage(r,p) {
  const land=fade(r,.37,.793);
  return {
    land,
    distance:mix(35,279,fade(r,.793,1)),
    travel:fade(p,.17,.76),
    align:fade(p,.18,.8),
    sheetY:.755-.97*fade(p,.1,.89),
    tilt:-4+19*fade(p,.11,.55)-15*fade(p,.55,.95),
    title:fade(p,.405,.575)
  };
}

// Pin the scale to the cutting mat, outside the writing camera's sweep.
function loadingScale(ctx,t,w,h,ready,reveal) {
  const progress=clamp(.1*ready+.9*clamp(t/writeEnd));
  const alpha=1-fade(reveal,.07,.36);
  if(!alpha)return;
  const length=Math.min(w*.38,Math.max(127,Math.min(200,w*.151)));
  const fontSize=Math.max(12,Math.min(length*.082,15));
  ctx.save();
  const x = w <= 700 && h > w ? w * .95 - length : w * .05;
  ctx.translate(Math.round(x), Math.round(Math.max(48, h * .095)));
  ctx.globalAlpha=alpha;
  ctx.fillStyle='#152d22';
  ctx.font=fontSize+'px Manrope';
  ctx.fillText('Loading',0,-fontSize*1.35);
  ctx.textAlign='right';
  ctx.fillText(Math.floor(progress*100)+'%',length,-fontSize*1.35);
  const ticks=w<700?30:40;
  for(let i=0;i<=ticks;i++){
    const x=i/ticks*length;
    const major=i%5===0;
    ctx.fillStyle=i/ticks<=progress?'#183a2c':'#e2ead5';
    ctx.fillRect(x,-fontSize*(major?.77:.38),major?1.7:1,fontSize*(major?.77:.38));
  }
  const cursor=length*progress;
  ctx.fillStyle='#b85430';
  ctx.beginPath();
  ctx.moveTo(cursor,2);
  ctx.lineTo(cursor-4,8);ctx.lineTo(cursor+4,8);
  ctx.fill();
  ctx.restore();
}

function approachPen(pose,w,h,t) {
  // A wide sweep past the lens, a roll of the barrel, then nib contact.
  const sweep=fade(t,0,writeStart-.18);
  const land=fade(t,writeStart-.65,writeStart);
  const reach=1-sweep;
  const roll=Math.sin(Math.PI*sweep);
  pose.x+=w*(.622*reach-.035*roll);
  pose.y+=h*(-.255*reach+.16*roll-.046*(1-land));
  pose.angle+=reach*23-9*roll+4*(1-land);
  pose.size*=1+.38*reach+.07*(1-land);
  pose.depth=.88*(1-land);
  pose.light=mix(.12+.82*roll,pose.light,land);
}

export function drawSpread(ctx,images,w,h,t,reveal,p,mx,my,anchor){
  const f=clamp((t-writeStart)/writeDuration);
  const c=closeup(w,h,f,t,reveal,p,mx,my);
  const page=turningPage(reveal,p);
  const tip=writingPoint(f);
  if(p<.78){
    desk(ctx,w,h,c);
    ridge(ctx,w,h,reveal,p);
    loadingScale(ctx,t,w,h,images.ready,reveal);
    if (p < .255) {
      ctx.save();ctx.globalAlpha=1-fade(p,.015,.255);
      inkLines(ctx,c,f);
      ctx.restore();
    }
    credit(ctx,c,reveal,p);
    portrait(ctx,w,h,c,images,t,reveal,p);
  }
  sheet(ctx,w,h,page,images,reveal);
  const {land}=page,climb=fade(p,.33,.98),arc=Math.sin(Math.PI*land);
  const [x,y]=c.pen(tip.x,tip.y);
  const row=fade(f,lineEnd-.064,lineEnd);
  const deskLength=c.phone?w*.34:Math.min(w*.211,h*.316,340);
  const nearLength=c.phone?w*.52:Math.min(.35*w,.585*h);
  const farLength=c.phone?w*.19:deskLength*.51;
  const depth=(tip.lift||0)*.16;
  const restingSize=mix(deskLength,farLength,climb);
  const size=mix(mix(nearLength,deskLength*.76,c.pull),restingSize,land);
  const restAngle = c.phone ? -47 : mix(-43, -30, fade(w / h, 1.46, 1.95));
  const angle=-35+row*10+1.15*Math.sin(t*2.1)+Math.cos(t*1.4);
  const pose={
    x:mix(x,anchor.x,land**1.48)+arc*.04*w,y:mix(y,anchor.y,land)+arc*h*.116,
    angle:mix(angle,mix(restAngle,-62,climb)+1.65*mx*(1-climb),land)-arc*8,
    size:size*(1+depth*.068),depth,land,
    opacity:1,
    light:clamp(.48+.26*mx*(1-climb)+.31*Math.sin(t*2.21)*(1-land)+.2*depth+.17*climb),
    header:fade(reveal,.81,.982),cue:fade(reveal,.93,1)*(1-fade(p,.02,.23))
  };
  if(t<writeStart)approachPen(pose,w,h,t);
  return pose;
}

