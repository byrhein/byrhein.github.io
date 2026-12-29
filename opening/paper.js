import { fade, mix } from './easing.js';

// Paper, cutting mat and ink share an optical centre. The darkroom vignette
// eases off with the barrel distortion when the camera rises from the page.
function segment(ctx,project,x,y,u,v,steps=36){
  ctx.moveTo(...project(x,y));
  for(let i=1;i<=steps;i++)ctx.lineTo(...project(mix(x,u,i/steps),mix(y,v,i/steps)));
}
export function desk(ctx,w,h,c){
  const {curve,project,pull,zoom,ox,oy}=c;
  const unit=Math.min(w,h);
  ctx.fillStyle='#8fa18c';
  ctx.fillRect(0,0,w,h);
  const gap=Math.max(15,unit*.047*(1.38-.52*pull));
  const grid=(x,y)=>curve(x+ox*.18-c.mx*8-y*.045,y+oy*.22-c.my*6+x*.016);
  for(const major of [false,true]){
    ctx.lineWidth=major?1.3:.78;
    ctx.strokeStyle=major?'#f6fcdb73':'#f6fcdb39';
    ctx.beginPath();
    const step=gap*(major?5:1);
    for(let x=-Math.ceil(w/step)*step;x<w*2;x+=step)segment(ctx,grid,x,-h,x,h*2,18);
    for(let y=-Math.ceil(h/step)*step;y<h*2;y+=step)segment(ctx,grid,-w,y,w*2,y,24);
    ctx.stroke();
  }

  const edge=mix(-21,-174,pull),top=mix(-64,-462,pull);
  const right=mix(585,c.phone?604:765,pull);
  const bottom=mix(292,1300,pull);
  const layer=(dx,dy,fill,angle)=>{
    const point=(x,y)=>project(x+dx-y*angle,y+dy+x*angle);
    ctx.save();
    ctx.fillStyle=fill;
    ctx.beginPath();
    const side=(x,y,u,v)=>{
      for(let j=0;j<=64;j++)ctx.lineTo(...point(mix(x,u,j/64),mix(y,v,j/64)));
    };
    side(edge,top,right,top);side(right,top,right,bottom);
    side(right,bottom,edge,bottom);side(edge,bottom,edge,top);
    ctx.closePath();
    // Narrow edge shadows avoid blurring two full sheets every frame.
    for(const [width,opacity] of [[.044,.035],[.023,.055],[.009,.095]]){
      ctx.lineWidth=unit*width;
      ctx.strokeStyle='rgba(32,47,34,'+opacity+')';
      ctx.stroke();
    }
    ctx.fill();
    ctx.restore();
  };
  // The ruler runs on the mat beside the left cut edge of the notebook.
  if(pull<.67){
    const ruler=(x,y)=>project(edge-25+x,y);
    ctx.save();
    ctx.globalAlpha=1-fade(pull,.08,.67);ctx.strokeStyle='#f0f2d89e';ctx.fillStyle='#eff0daaa';
    ctx.lineWidth=1;ctx.beginPath();segment(ctx,ruler,0,-400,0,420);
    for(let i=-50;i<=58;i++){
      segment(ctx,ruler,0,i*8,i%5===0?7:3,i*8,1);
      if(i%5===0){
        const [x,y]=ruler(-5,i*8);
        ctx.font=Math.max(11,Math.min(19,zoom*4.4))+'px Manrope';
        ctx.textAlign='right';ctx.fillText(String(40-i),x,y+4);
      }
    }
    ctx.stroke();ctx.restore();
  }
  layer(-9,-5,'#dedbca',-.032);
  layer(0,0,'#f8f7ef',0);
  ctx.save();
  ctx.strokeStyle='rgba(99,111,90,'+mix(.31,.08,pull)+')';
  ctx.lineWidth=1;ctx.beginPath();
  segment(ctx,project,edge+7,top+7,right-7,top+7);
  segment(ctx,project,edge+7,top+7,edge+7,bottom-7);
  segment(ctx,project,right-7,top+7,right-7,bottom-7);
  ctx.stroke();
  ctx.strokeStyle='rgba(100,120,132,'+mix(.265,.075,pull)+')';
  ctx.beginPath();
  for(let y=-32;y<bottom-6;y+=31.67)segment(ctx,project,edge+20,y,right-8,y);
  ctx.stroke();
  ctx.strokeStyle='rgba(165,103,71,'+mix(.27,.05,pull)+')';
  ctx.beginPath();segment(ctx,project,edge+20,top+9,edge+20,bottom-7);ctx.stroke();
  ctx.restore();

  paperScale(ctx,c,edge,top,right);
}

// The paper uses the same five-unit subdivisions as the cutting mat.
function paperScale(ctx,c,edge,top,right) {
  const opacity=1-fade(c.pull,.08,.64);
  if(!opacity)return;
  const {project,zoom}=c;
  const size=Math.max(9,Math.min(14,zoom*4.85));
  ctx.save();
  ctx.globalAlpha=opacity;
  ctx.fillStyle='#687969';
  ctx.strokeStyle='rgba(77,99,82,.52)';
  ctx.lineWidth=.85;
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.font=size+'px Manrope';
  ctx.beginPath();
  const start=edge+20;
  const pitch=c.phone?7:5;
  for(let i=0;start+i*pitch<right-12;i++){
    const x=start+i*pitch;
    const major=i%5===0;
    ctx.moveTo(...project(x,top+7));
    ctx.lineTo(...project(x,top+(major?12:9.4)));
  }
  ctx.stroke();
  for(let i=5;start+i*pitch<right-12;i+=5){
    const x=start+i*pitch;
    const [tx,ty]=project(x,top+16);
    const next=project(x+1,top+16);
    const density=fade(next[0]-tx,size*.089,size*.155);
    if(!density)continue;
    ctx.save();
    ctx.globalAlpha=opacity*density;
    ctx.translate(tx,ty);
    ctx.rotate(Math.atan2(next[1]-ty,next[0]-tx));
    ctx.fillText(String(i).padStart(2,'0'),0,0);
    ctx.restore();
  }
  ctx.fillStyle='#647666';
  for(let i=0;i<10;i++){
    const y=-32+31.67*i;
    const [x1,y1]=project(edge+9,y);
    const [x2,y2]=project(edge+20,y);
    ctx.save();
    ctx.translate((x1+x2)*.5,(y1+y2)*.5);
    ctx.rotate(Math.atan2(y2-y1,x2-x1));
    ctx.font=Math.max(8,Math.min(size,(x2-x1)*.65))+'px Manrope';
    ctx.fillText(String(i*5).padStart(2,'0'),0,0);
    ctx.restore();
  }
  ctx.restore();
}

export function ridge(ctx,w,h,reveal,p){
  const rise=fade(reveal,.08,.65);
  if(!rise)return;
  ctx.save();
  ctx.globalAlpha=rise*(1-fade(p,.04,.33));
  ctx.translate(-w*.07*(1-rise),h*(.107*(1-rise)-.073*p));
  ctx.scale(w/1600,h/960);
  ctx.lineJoin='round';ctx.lineWidth=1.6;ctx.strokeStyle='#9aa499b8';
  ctx.beginPath();ctx.moveTo(-12,690);ctx.quadraticCurveTo(60,636,152,680);
  for(const xy of [[268,584],[326,654],[377,631],[535,746],[764,606],[834,681],[922,636],[1100,725]])ctx.lineTo(...xy);
  for(const [x,y] of [[232,614],[722,632]]){
    ctx.moveTo(x,y);ctx.lineTo(x+28,y+19);ctx.lineTo(x+52,y-4);ctx.lineTo(x+67,y+7);
  }
  for(const [x,y] of [[139,606],[454,586]]){
    ctx.moveTo(x,y);ctx.quadraticCurveTo(x+8,y-9,x+16,y);ctx.quadraticCurveTo(x+24,y-9,x+32,y);
  }
  ctx.stroke();ctx.restore();
}

function smoke(ctx,t,wind,age){
  // Travelling curls originate at the ember in the cutout's coordinate system.
  const reach=fade(age,0,.43);
  ctx.save();
  for(let i=0;i<148;i++){
    const u=i/148;
    if(u>reach)break;
    const phase=14*u-t*1.8;
    const x=.242-.275*u**.78+.056*Math.sin(phase)*u+wind*.068*u*u;
    const y=.599-.523*u+.028*u*Math.cos(1.35*phase);
    const shade=Math.round(252-175*fade(u,.135,.29));
    for(const strand of [-1,1]){
      const tx=x+strand*u*(.014+.033*Math.sin(phase*1.06-.4));
      const size=.004+u*(.041+.015*Math.cos(phase+.42));
      const alpha=(.27-.155*fade(u,.09,.35))*(1-u)**1.16*(.84+.16*Math.sin(phase*1.46))*
        (strand===1?.66:1)*fade(reach-u,0,.09);
      const plume=ctx.createRadialGradient(tx,y,0,tx,y,size);
      const rgb='rgba('+shade+','+(shade+2)+','+shade+',';
      plume.addColorStop(0,rgb+alpha+')');
      plume.addColorStop(.42,rgb+alpha*.44+')');
      plume.addColorStop(1,rgb+'0)');
      ctx.fillStyle=plume;
      ctx.fillRect(tx-size,y-size,size*2,size*2);
    }
  }
  ctx.restore();
}

export function portrait(ctx,w,h,c,images,t,reveal,p){
  const {phone,medium,mx,my}=c;
  const mount=fade(reveal,.51,.86),stamp=fade(reveal,.675,.94),tape=fade(reveal,.785,.99);
  if(!mount)return;
  const size=phone?Math.min(w*.87,h*.46):medium?w*.56:Math.min(w*.49,h*.84);
  const x=phone?w*.998-size:medium?w*1.03-size:w*.9775-size;
  const y=phone?h*.39:medium?Math.max(h*.13,h*.48-w*.31):Math.max(.031*h,.4*h-.22*w);
  const slide=fade(p,.04,.82);
  // The stamp slides under the torn shoulder and travels with the cutout.
  if(stamp>0 && images.stamp){
    ctx.save();
    const dx=medium ? .81 : .84;
    const dy=medium ? .57 : .59;
    ctx.translate(x+size*(dx+mx*.01+.23*(1-stamp)+slide*.1),
      y+size*(dy-.20*(1-stamp)+my*.005+.014*slide)-h*.2*slide);
    ctx.rotate(.145+.32*(1-stamp)+mx*.005+.042*slide);
    ctx.globalAlpha=stamp;
    ctx.shadowColor='#3329184a';ctx.shadowBlur=4+11*(1-stamp);ctx.shadowOffsetY=4;
    const span=size*(.18+.04*(1-stamp));
    ctx.drawImage(images.stamp,-span/2,-.4*span,span,.8*span);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x+size*.5+size*(.32*(1-mount)+mx*.017+slide*.1),
    y+size*.5+size*(.42*(1-mount)+my*.009+Math.sin(t*1.2)*.003)-h*.2*slide);
  ctx.rotate(-.135*(1-mount)+mx*.009+.042*slide);
  const scale=size*(1.065-.065*mount);
  ctx.scale(scale,scale);
  ctx.translate(-.5,-.5);
  ctx.globalAlpha=fade(mount,0,.61);
  ctx.shadowBlur=12+(1-mount)*21;ctx.shadowOffsetX=3;ctx.shadowOffsetY=8+(1-mount)*22;
  ctx.shadowColor='#30261938';
  ctx.drawImage(images.portrait,0,0,1,1);
  ctx.shadowColor='transparent';
  smoke(ctx,t,mx,(reveal-.59)*1.7);
  ctx.restore();

  if(tape>0 && images.tape){
    ctx.save();
    ctx.translate(x+size*(.51+mx*.018+.08*(1-tape)+slide*.1),
      y+size*(.082+my*.009-.105*(1-tape))-h*.2*slide);
    ctx.globalAlpha=tape*.94;
    ctx.rotate(.81-.29*(1-tape)+.035*slide+mx*.01);
    ctx.drawImage(images.tape,-size*.108,-size*.024,size*.216,size*.048);
    ctx.restore();
  }
}

export function credit(ctx,c,reveal,p){
  const alpha=fade(reveal,.7,.93)*(1-fade(p,0,.245));
  if(!alpha)return;
  const fs=c.phone?Math.max(10,c.qWidth/27):Math.min(19,Math.max(11,c.qWidth*.027));
  ctx.save();
  ctx.translate(c.qLeft+.038*c.qWidth,c.qTop+c.qWidth*202/504+fs*(c.phone?1.15:1.88)+10*(1-alpha));
  ctx.globalAlpha=alpha;ctx.fillStyle='#343e36';
  ctx.fillRect(0,-fs*.33,fs*1.65,1);
  ctx.font=fs+'px Manrope';
  ctx.fillText('Albert Camus',fs*2.32,0);
  const offset=ctx.measureText('Albert Camus').width+fs*3.2;
  ctx.fillStyle='#5b6a57';ctx.font='italic '+fs*.94+'px Manrope';
  ctx.fillText('The Myth of Sisyphus',offset,0);
  ctx.restore();
}

export function sheet(ctx,w,h,page,images,reveal){
  if(reveal<=.28)return;
  ctx.save();
  ctx.translate(w/2,h*(page.sheetY+.49*(1-fade(reveal,.28,.86))));
  ctx.rotate(page.tilt*Math.PI/180);
  ctx.fillStyle='#fdfdfa';ctx.fillRect(-w,0,2*w+h,2*h);
  if(images.fibers)ctx.drawImage(images.fibers,-w*.75,-.0631*w,w*1.5,.0982*w);
  ctx.restore();
}
