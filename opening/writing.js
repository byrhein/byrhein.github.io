import { clamp, fade, mix } from './easing.js';

// Centre lines for a flexible nib. Each subpath starts with a lift.
const glyphs = {
 O:[52,'M36 10 C18 4 -6 50 9 60 C25 73 58 17 42 9 C28 1 17 21 28 28 C35 33 47 28 54 20'],
 n:[33,'M0 51 Q7 44 12 35 Q9 44 3 60 C12 46 34 20 24 46 C13 71 27 59 35 50'],
 e:[25,'M0 51 C17 49 28 30 14 36 C4 40 -4 63 10 61 Q19 60 27 50'],
 m:[48,'M0 51 Q9 41 11 35 L3 60 C12 44 32 21 20 49 L17 59 C26 45 48 19 38 46 C28 70 42 59 50 50'],
 u:[33,'M0 51 Q7 43 12 35 C0 60 4 74 26 36 C12 69 25 62 35 50'],
 s:[24,'M0 51 Q7 43 14 32 C10 41 26 57 10 61 C5 62 1 59 2 56 Q13 62 26 50'],
 t:[24,'M0 51 Q16 35 25 15 C16 30 -9 83 26 50 M3 34 Q19 31 34 31'],
 i:[15,'M0 51 Q8 44 11 36 Q-5 77 17 50 M16 23 L15 25'],
 a:[33,'M0 51 C11 29 26 33 22 41 C20 31 9 37 4 49 C-4 70 13 60 25 36 Q7 78 35 50'],
 g:[32,'M0 51 C12 30 27 33 21 40 C17 31 0 46 3 58 C8 67 24 41 25 36 C16 63 4 101 -8 91 Q-17 83 34 50'],
 S:[50,'M45 22 C64 -2 25 5 16 20 C9 35 47 41 32 56 C20 70 -11 59 8 46 C17 40 29 43 33 48 Q41 58 52 50'],
 y:[32,'M0 51 Q10 39 11 36 C-4 73 11 66 26 35 C20 54 3 103 -9 91 C-17 82 21 61 34 50'],
 p:[33,'M0 51 Q9 42 15 30 C8 56 -6 86 -8 91 C-4 75 14 28 26 37 C36 43 13 72 10 57 Q19 66 35 50'],
 h:[33,'M0 51 C15 37 39 0 27 6 Q19 9 3 60 C14 41 34 22 23 48 Q11 75 35 50'],
 '.':[12,'M5 58 L4 60']
};

function strokeData(commands) {
  const fragments=commands.match(/[MLQC][^MLQC]*/g);
  let point, path=[];
  for (const command of fragments) {
    const coords=command.slice(1).trim().split(/\s+/).map(Number);
    if(command[0]==='M') { point=coords; path.push([point]); continue; }
    const nodes=[point];
    for(let i=0;i<coords.length;i+=2) nodes.push(coords.slice(i,i+2));
    // Evaluate the actual pen path, including the loop crossing and return stroke.
    for(let j=1;j<=32;j++) {
      let layer=nodes;
      while(layer.length>1) {
        layer=layer.slice(1).map((v,i)=>v.map((value,k)=>layer[i][k]+(value-layer[i][k])*j/32));
      }
      path.at(-1).push(layer[0]);
    }
    point=nodes.at(-1);
  }
  return path;
}

function manuscript() {
  const traces=[];
  let time=0, previous;
  const copy=['One must imagine','Sisyphus happy.'];
  copy.forEach((line,row)=>{
    let x=12;
    const extras=[];
    function record(points,delay=0) {
      const first=points[0];
      if(previous) {
        const distance=Math.hypot(previous[0]-first[0],previous[1]-first[1]);
        time+=delay+Math.min(114,distance*.82);
      }
      const start=time;
      const path=points.map(([x,y],i)=>{
        let width=1.35;
        if(i) {
          const dx=x-previous[0],dy=y-previous[1],length=Math.hypot(dx,dy);
          width=1.24+1.77*Math.max(0,(dy-.36*dx)/(length||1));
          time+=length*(points.length<40?2.4:1);
        }
        previous=[x,y];
        return {x,y,t:time,width};
      });
      traces.push({path,start,end:time});
    }
    function crossAndDot() {
      for(const extra of extras) record(extra,19);
      extras.length=0;
    }
    for(const [i,ch] of [...line].entries()){
      if(ch===' '){crossAndDot();x+=19;continue;}
      const [advance,d]=glyphs[ch];
      const shift=Math.sin(i*1.22+row*2.43)*1.45;
      const paths=strokeData(d).map(p=>p.map(([a,b])=>[x+a,b+shift+row*95+4-.012*(x+a)]));
      const pause=row&&i===0?235:ch==='.'?32:0;
      record(paths[0],pause);
      extras.push(...paths.slice(1));
      if(ch==='i')crossAndDot();
      x+=advance;
    }
    crossAndDot();
  });
  return {traces,duration:time};
}

// Keep both pen contact and the camera on the continuous strokes, including lifts.
export const writeStart=2.16,writeDuration=9.6,writeEnd=writeStart+writeDuration;
export const coverAt=writeEnd+3.12;
const marks=manuscript();
function retime(){
  let previous=0,clock=0;
  for(const entry of marks.traces){
    const path=entry.path;
    const gap=entry.start-previous;
    // Reserve real travel time for dots, the crossbar and the long return.
    clock+=gap>200 ? 448 : gap>6 ? 32+gap : gap;
    previous=entry.end;
    entry.start=clock;
    for(let j=0;j<path.length;j++){
      const point=path[j];
      const before=path[Math.max(0,j-3)],after=path[Math.min(path.length-1,j+3)];
      const dx=after.x-point.x,dy=after.y-point.y;
      const ax=point.x-before.x,ay=point.y-before.y;
      const turn=1-(dx*ax+dy*ay)/(Math.hypot(ax,ay)*Math.hypot(dx,dy)||1);
      const pressure=Math.max(0,(ay+dy-.32*(ax+dx))/(Math.hypot(ax+dx,ay+dy)||1));
      const dot=path.length<40&&Math.abs(path[0].x-path.at(-1).x)<2;
      const step=j?Math.hypot(point.x-path[j-1].x,point.y-path[j-1].y):0;
      if(j)clock+=dot?.68:step*(.94+.17*pressure+.052*Math.sin(clock*.042))+turn*1.55;
      point.width=dot?3.5:1.03+2.04*pressure+.11*Math.sin(clock*.18);
      point.t=clock;
      const normal=.5*point.width/(Math.hypot(ax+dx,ay+dy)||1);
      point.nx=-(ay+dy)*normal;
      point.ny=(ax+dx)*normal;
    }
    entry.end=clock;
  }
  marks.duration=clock;
}
retime();

export function writingPoint(f){
  const t=clamp(f)*marks.duration;
  let last=marks.traces[0].path[0];
  for(const {path,start,end} of marks.traces){
    if(t<start){
      const lift=Math.sin(Math.PI*fade(t,last.t,start))*clamp((start-last.t)/105);
      const k=fade(t,last.t,start);
      return {x:mix(last.x,path[0].x,k),y:mix(last.y,path[0].y,k)-11*lift,lift};
    }
    if(t<end){
      const j=path.findIndex(q=>q.t>t);
      const a=path[j-1],b=path[j],k=(t-a.t)/(b.t-a.t);
      return {x:mix(a.x,b.x,k),y:mix(a.y,b.y,k),width:mix(a.width,b.width,k)};
    }
    last=path.at(-1);
  }
  return last;
}

// The virtual camera follows the hand across words, never each individual loop.
const rail=Array.from({length:401},(_,i)=>{
  let x=0,weight=0;
  for(let k=-22;k<=22;k++){
    const w=Math.exp(-k*k/155);
    x+=writingPoint((i+k)/400).x*w;
    weight+=w;
  }
  return x/weight;
});
export const lineEnd=marks.traces.find(e=>e.path[0].y>100).start/marks.duration;
export function closeup(w,h,f,t,reveal,scroll,mx,my){
  const phone=w/h<=.75||w<=700&&h>w,medium=!phone&&w/h<=1.2;
  const qWidth=phone?Math.min(.79*w,.42*h):medium?.435*w:Math.min(.408*w,.72*h);
  const qLeft=w*(phone?.075:medium?.044:.07);
  const qTop=(phone?Math.max(104,h*.14):h*(medium?.32:.275))-.10*h*fade(scroll,.015,.255);
  const row=fade(f,lineEnd-.078,lineEnd+.015);
  const approach=fade(t,.08,writeStart);
  const pull=fade(reveal,0,.74);
  const index=Math.min(399,Math.floor(f*400));
  const focus=mix(rail[index],rail[index+1],f*400-index);
  const zoom=mix((phone?w*.00356:Math.min(w*.00214,h*.00375))*(.83+.17*approach),qWidth/504,pull);
  const atX=mix(.34,.636,focus/490)*w;
  const startX=atX-focus*zoom+.061*w*(1-approach);
  const startY=.544*h-(45+95*row)*zoom+.036*h*(1-approach);
  const turn=(-.079+.061*approach+.012*Math.sin(f*7)-.026*row)*(1-pull);
  const ox=mix(startX,qLeft,pull),oy=mix(startY,qTop,pull);
  const strength=mix(.215,.047,pull);
  const sin=Math.sin(turn),cos=Math.cos(turn);
  function curve(x,y,amount=strength){
    const dx=x-w*.5,dy=y-h*.5;
    const r=4*(dx*dx/(w*w)+dy*dy/(h*h));
    const factor=1/Math.sqrt(1+amount*r);
    return [w*.5+dx*factor,h*.5+dy*factor];
  }
  function project(x,y,amount=strength){
    return curve(ox+(x*cos-y*sin)*zoom,oy+(x*sin+y*cos)*zoom,amount);
  }
  // Ease the letters back onto their original undistorted baseline on the cover.
  const pen=(x,y)=>project(x,y,strength*(1-pull));
  return {phone,medium,zoom,ox,oy,turn,curve,project,pen,pull,qLeft,qTop,qWidth,mx,my};
}

export function inkLines(ctx,camera,f){
  const t=f*marks.duration;
  ctx.fillStyle='#192825';
  for(const {path,start,end} of marks.traces){
    if(t<=start)break;
    const stop=t>=end?path.length:path.findIndex(q=>q.t>t);
    ctx.beginPath();
    for(let i=0;i<stop;i++) {
      const point=path[i];
      ctx.lineTo(...camera.pen(point.x+point.nx,point.y+point.ny));
    }
    if(t<end) {
      const tip=writingPoint(f);
      ctx.lineTo(...camera.pen(tip.x,tip.y));
    }
    for(let i=stop-1;i>=0;i--) {
      const point=path[i];
      ctx.lineTo(...camera.pen(point.x-point.nx,point.y-point.ny));
    }
    ctx.closePath();
    ctx.fill();
    if(t<end)break;
  }
}
