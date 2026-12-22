// The contour comes from the user's ink drawing; limbs follow its tapered anatomy.
const contour = [[165,330],[191,260],[260,185],[313,140],[344,138],[373,140],
  [407,164],[434,195],[449,246],[478,296],[488,337],[481,385],[467,433],
  [442,474],[415,499],[376,528],[342,529],[300,519],[260,515],[220,494],
  [194,464],[176,422],[165,376]].map(([x,y]) => [(x-330)*.5,(y-335)*.5]);
const cross = (a,b) => a[0]*b[1]-a[1]*b[0];
const p = ({x,y}) => `${x.toFixed(2)} ${y.toFixed(2)}`;

export function stoneAt(angle, ground = () => 0) {
  const radians = (angle + 48) * Math.PI / 180;
  const points = contour.map(([x,y]) => [x*Math.cos(radians)-y*Math.sin(radians), x*Math.sin(radians)+y*Math.cos(radians)]);
  const support = points.reduce((lowest, point) =>
    point[1] - ground(point[0]) > lowest[1] - ground(lowest[0]) ? point : lowest);
  const y = ground(support[0]) - support[1];
  const contactX = support[0];
  const palm = direction => {
    let length = 200;
    for (let i=0;i<points.length;i++) {
      const a=points[i], b=points[(i+1)%points.length], edge=[b[0]-a[0],b[1]-a[1]];
      const divisor=cross(direction,edge);
      if (Math.abs(divisor)<1e-8) continue;
      const t=cross(a,edge)/divisor, u=cross(a,direction)/divisor;
      if (t>0 && u>=0 && u<=1) length=Math.min(length,t);
    }
    return { x: direction[0]*length, y: y+direction[1]*length };
  };
  return { y, contactX, angle: angle+48, front: palm([-.93,.37]), back: palm([-.96,.28]) };
}

// Closed organic shapes, with fine outlines instead of thick tubular strokes.
function muscle(a, b, start, middle, end) {
  const dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy);
  const nx=-dy/length, ny=dx/length;
  const at=(t,w) => p({x:a.x+dx*t+nx*w,y:a.y+dy*t+ny*w});
  return `M${at(0,start)}C${at(.22,middle)} ${at(.55,middle)} ${at(1,end)}
    Q${at(1.04,0)} ${at(1,-end)}
    C${at(.6,-middle*.72)} ${at(.26,-middle*.9)} ${at(0,-start)}
    Q${at(-.05,0)} ${at(0,start)}Z`;
}

export function createFigureRenderer(stage) {
  const nodes = Object.fromEntries(['.rolling-rock','.leg-back','.leg-front','.ink-torso',
    '.ink-head','.walker-hip','.arm-back','.arm-front'].map(name => [name, stage.querySelector(name)]));
  const find = name => nodes[name];
  return function drawFigure(pose) {
  const stone = stoneAt(pose.angle, pose.ground);
  find('.rolling-rock').setAttribute('transform', `translate(0 ${stone.y}) rotate(${stone.angle})`);
  ['.leg-back','.leg-front'].forEach((name,i) => {
    const hip=pose.hip, knee=pose.knees[i], foot=pose.feet[i];
    const d=muscle(hip,knee,8,13,3.6)+muscle(knee,{x:foot.x-2,y:foot.y-5},3.5,8.8,2.2)+
      `M${foot.x-4} ${foot.y-7}Q${foot.x-9} ${foot.y+1} ${foot.x-2} ${foot.y+2}L${foot.x+11} ${foot.y+2}Q${foot.x+16} ${foot.y-1} ${foot.x+8} ${foot.y-3}L${foot.x+1} ${foot.y-6}Z`;
    find(name).setAttribute('d',d);
  });
  const breathe=pose.hip.y+44;
  const upperBody = `translate(0 ${breathe}) rotate(${pose.lean} -169 -44) translate(-35 0) scale(.5) rotate(48) translate(-420 -510)`;
  find('.ink-torso').setAttribute('transform', upperBody);
  find('.ink-head').setAttribute('transform', upperBody);
  find('.walker-hip').setAttribute('d', `M-184 ${-46+breathe}Q-179 ${-56+breathe} -167 ${-52+breathe}L-155 ${-43+breathe}Q-153 ${-34+breathe} -169 ${-35+breathe}Q-184 ${-34+breathe} -184 ${-46+breathe}Z`);
  const elbow={x:-138,y:-46+breathe};
  find('.arm-back').setAttribute('d',muscle({x:pose.shoulder.x+8,y:pose.shoulder.y-1},{x:-134,y:-50+breathe},3.8,5.2,2.6)+muscle({x:-134,y:-50+breathe},stone.back,2.6,3.5,1.6));
  find('.arm-front').setAttribute('d',muscle(pose.shoulder,elbow,5.5,6.7,3.5)+muscle(elbow,stone.front,3.5,4.1,1.6));
  return stone;
  };
}
