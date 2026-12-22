const ns = 'http://www.w3.org/2000/svg';

export function createInkParticles(slope, ground = () => 0) {
  const layer = document.createElementNS(ns, 'g');
  layer.setAttribute('class', 'ink-particles');
  layer.setAttribute('aria-hidden', 'true');
  layer.setAttribute('fill', 'currentColor');
  layer.setAttribute('stroke', 'none');
  layer.setAttribute('pointer-events', 'none');
  slope.append(layer);
  const pool = Array.from({ length: 36 }, () => {
    const node = document.createElementNS(ns, 'ellipse');
    node.setAttribute('opacity', '0');
    layer.append(node);
    return { node, age: 1, life: 0 };
  });
  let cursor = 0, serial = 0, planted = null, lastStoneDistance = null;
  function emit(x, count, strength) {
    for (let i = 0; i < count; i++) {
      const particle = pool[cursor++ % pool.length];
      const seed = (Math.sin(++serial * 12.9898) + 1) / 2;
      Object.assign(particle, { x, age: 0, life: .85 + seed * .35,
        vx: -4 - seed * 12, vy: -17 - seed * (16 + strength * 9) });
      particle.node.setAttribute('rx', String(1.8 + seed * 1.5));
      particle.node.setAttribute('ry', String(1.1 + seed * 1));
    }
  }
  function update(dt, distance, pose, stone, effort) {
    if (planted) pose.feet.forEach((foot, i) => {
      if (foot.planted && !planted[i]) emit(distance + foot.x, effort > .5 ? 6 : 4, effort);
    });
    planted = pose.feet.map(foot => foot.planted);
    if (lastStoneDistance === null) lastStoneDistance = distance;
    if (distance - lastStoneDistance >= 22) {
      emit(distance + stone.contactX, effort > .6 ? 3 : 2, effort);
      lastStoneDistance = distance;
    }
    for (const particle of pool) {
      if (particle.age >= particle.life) continue;
      particle.age += dt;
      const { age, life, node } = particle;
      if (age >= life) { node.setAttribute('opacity', '0'); continue; }
      node.setAttribute('cx', String(particle.x - distance + particle.vx * age));
      node.setAttribute('cy', String(ground(particle.x) + Math.min(-.5, -1 + particle.vy * age + 24 * age * age)));
      node.setAttribute('opacity', String(.92 * (1 - age / life) ** .7));
    }
  }
  function clear() {
    pool.forEach(particle => { particle.age = particle.life; particle.node.setAttribute('opacity', '0'); });
    planted = null;
    lastStoneDistance = null;
  }
  return { update, clear };
}
