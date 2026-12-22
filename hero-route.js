import { groundAt } from './hero-ground.js';

const ns = 'http://www.w3.org/2000/svg';
const span = 420;
// Trace the same relative pen commands directly. Calling getPointAtLength
// hundreds of times on the curved canopy stalled the first pass over each tree.
function outline(index) {
  const points = [{ x:index === 0 ? -80 : 0, y:0 }];
  function line(dx, dy) {
    const start = points.at(-1);
    const steps = Math.ceil(Math.hypot(dx, dy) / 1.5);
    for (let i = 1; i <= steps; i++) {
      points.push({ x:start.x + dx * i / steps, y:start.y + dy * i / steps });
    }
  }
  function curve(cx, cy, dx, dy, x, y) {
    const start = points.at(-1);
    for (let i = 1; i <= 32; i++) {
      const t = i / 32, u = 1 - t;
      points.push({
        x:start.x + 3*u*u*t*cx + 3*u*t*t*dx + t*t*t*x,
        y:start.y + 3*u*u*t*cy + 3*u*t*t*dy + t*t*t*y
      });
    }
  }

  line(90 - points[0].x, 0);
  if (index % 2) {
    line(0, -32);
    curve(-35, 8, -45, -25, -24, -34);
    curve(-8, -20, 21, -30, 30, -16);
    curve(26, -9, 39, 23, 20, 32);
    curve(-2, 17, -18, 24, -26, 18);
    line(0, 32);
  } else {
    for (const [x,y] of [[0,-64],[-22,36],[16,-3],[-24,26],[30,-2],[28,2],[-21,-26],[15,3],[-22,-36],[0,64]]) {
      line(x, y);
    }
  }
  line(168, 0);
  for (const [cx,cy,x,y] of [[-2,-12,-12,-15],[-9,13,12,15],[-1,-17,14,-19],[9,17,-14,19]]) {
    curve(2*cx/3, 2*cy/3, (2*cx+x)/3, (2*cy+y)/3, x, y);
  }
  line(span - points.at(-1).x, 0);
  return points;
}

// Rewind only the nearby strokes, even after a long walk.
export function coverOrigin(frontier) {
  const pair = span * 2;
  return Math.max(0, Math.floor((frontier - 395) / pair)) * pair;
}

// Each tile is one continuous pen stroke, including the foliage excursions.
export function createSketchRoute(terrain, pen) {
  const tiles = new Map();
  function add(index) {
    const x = index * span;
    const node = document.createElementNS(ns, 'path');
    node.setAttribute('fill', 'none');
    node.setAttribute('stroke-width', '1.3');
    // Accumulate arc length in one pass. Repeated DOM queries on the dense
    // polyline used to walk every prior segment as the pen crossed a tile.
    const timing = [];
    let time = 0, length = 0, previous, liftAt = null;
    for (const point of outline(index)) {
      const px = x + point.x;
      const py = point.y + groundAt(px);
      if (previous) {
        const step = Math.hypot(px - previous.x, py - previous.y);
        length += step;
        time += step * (point.y < -2 ? 1.65 : 1);
      }
      const sample = { time, length, x:px, y:py, elevation:point.y };
      timing.push(sample);
      if (!liftAt && previous?.elevation < -.1 && Math.abs(point.y) < .1 && point.x > 89) {
        liftAt = [time, time + 20];
        time += 20;
        timing.push({ ...sample, time });
      }
      previous = sample;
    }
    node.setAttribute('d', 'M' + timing.map(p => p.x.toFixed(3) + ' ' + p.y.toFixed(3)).join('L'));
    terrain.append(node);
    const drawn = node.getTotalLength();
    node.setAttribute('stroke-dasharray', `${drawn} ${drawn}`);
    const tile = { node, length:drawn, scale:drawn / length, timing, duration: time, liftAt };
    tiles.set(index, tile);
    return tile;
  }
  function render(progress, camera, blank = false, still = false) {
    const current = Math.floor(progress / span);
    const first = Math.max(0, Math.floor((camera - 180) / span));
    for (const [index, tile] of tiles) {
      if (index < first || index > current) { tile.node.remove(); tiles.delete(index); }
    }
    let tip = { x: 0, y: 0 }, lift = 0, angle = -8;
    for (let index = first; index <= current; index++) {
      const tile = tiles.get(index) || add(index);
      const amount = index < current ? 1 : (progress % span) / span;
      const time = tile.duration * amount;
      let lo = 0, hi = tile.timing.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (tile.timing[mid].time <= time) lo = mid; else hi = mid;
      }
      const a = tile.timing[lo], b = tile.timing[hi];
      const length = tile.scale * (a.length + (b.length - a.length) * (time - a.time) / (b.time - a.time));
      tile.node.setAttribute('stroke-dashoffset', String(tile.length - length));
      if (index === current) {
        tip = tile.node.getPointAtLength(length);
        const before = tile.timing[Math.max(0, lo - 5)];
        const after = tile.timing[Math.min(tile.timing.length - 1, hi + 5)];
        angle += Math.max(-15, Math.min(15, (after.y - before.y) * .6));
        if (!still && tile.liftAt && time > tile.liftAt[0] && time < tile.liftAt[1]) {
          lift = 7 * Math.sin(Math.PI * (time - tile.liftAt[0]) / 20);
        }
      }
    }
    terrain.setAttribute('visibility', blank ? 'hidden' : 'visible');
    pen.setAttribute('visibility', blank ? 'hidden' : 'visible');
    pen.setAttribute('transform', `translate(${tip.x} ${tip.y - lift}) rotate(${angle + lift * 1.2})`);
    pen.dataset.lift = lift.toFixed(3);
    terrain.dataset.progress = progress.toFixed(3);
    return { x:tip.x, y:tip.y - lift };
  }
  return { render };
}
