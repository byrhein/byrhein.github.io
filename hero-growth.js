const ns = 'http://www.w3.org/2000/svg';
export function createSprouts(slope, ground = () => 0, visibleFrom = 0) {
  const layer = document.createElementNS(ns, 'g');
  layer.setAttribute('class', 'sprouts');
  layer.setAttribute('pointer-events', 'none');
  slope.insertBefore(layer, slope.querySelector('.walker'));
  const plants = [];
  const footprints = [];
  let lastDistance = -Infinity, planted = null, nextWork = 0;
  const works = [...document.querySelectorAll('.work-section .pcard, #skills .pcard')]
    .map(card => [card.id, card.querySelector('h3')?.textContent.trim()])
    .filter(([target, label]) => target && label);
  function add(worldX, still = false) {
    const node = document.createElementNS(ns, 'g');
    node.setAttribute('class', 'sprout');
    node.dataset.origin = 'footfall';
    node.innerHTML = '<path d="M0 0Q-4-16 1-30" fill="none" stroke="#526d45" stroke-width="1.8"/><path d="M-1-14Q-19-13-19-27Q-3-28-1-14ZM0-23Q1-39 17-38Q18-24 0-23Z" fill="#e0e8d6" stroke="#526d45" stroke-width="1.4"/><path d="M-16-24-2-15M2-24l12-11" fill="none" stroke="#526d45" stroke-width=".7"/>';
    const art = node.innerHTML;
    const [target, label] = works[nextWork++ % works.length];
    node.innerHTML = `<a class="sprout-link" href="#${target}" aria-label="查看作品：${label}" tabindex="-1">
      <g class="sprout-ui"><rect class="sprout-hit" x="-48" y="-78" width="96" height="104" rx="24" fill="transparent" stroke="none"/>
      <g class="sprout-art">${art}</g>
      <text class="sprout-label" x="0" y="21" text-anchor="middle">${label} ↗</text></g></a>`;
    layer.append(node);
    plants.push({ node, link: node.querySelector('a'), ui: node.querySelector('.sprout-ui'), worldX, age: still ? 3 : 0 });
  }
  function mark(worldX) {
    const node = document.createElementNS(ns, 'path');
    node.setAttribute('class', 'footprint');
    node.setAttribute('d', 'M-7 0Q1 2 10 0');
    node.setAttribute('fill', 'none');
    node.setAttribute('stroke', '#77796d');
    node.setAttribute('stroke-width', '1.8');
    layer.prepend(node);
    footprints.push({ node, worldX, age: 0 });
  }
  function update(dt, distance, pose, still = false, viewStart = -Infinity) {
    if (still && !plants.length) add(distance - 240, true);
    if (dt > 0 && !still) {
      pose.feet.forEach((foot, i) => {
        const worldX = distance + foot.x;
        if (planted && foot.planted && !planted[i] && worldX >= visibleFrom) {
          mark(worldX);
          if (distance - lastDistance >= 280) {
            add(worldX);
            lastDistance = distance;
          }
        }
      });
      planted = pose.feet.map(foot => foot.planted);
    }
    for (let i = footprints.length - 1; i >= 0; i--) {
      const mark = footprints[i];
      mark.age += dt;
      if (still || mark.age >= 2.8) { mark.node.remove(); footprints.splice(i, 1); continue; }
      mark.node.setAttribute('transform', `translate(${mark.worldX - distance} ${ground(mark.worldX)})`);
      mark.node.setAttribute('opacity', String(.5 * (1 - mark.age / 2.8)));
    }
    for (let i = plants.length - 1; i >= 0; i--) {
      const plant = plants[i], x = plant.worldX - distance;
      if (x < -620) { plant.node.remove(); plants.splice(i, 1); continue; }
      plant.age += dt;
      const t = Math.max(0, Math.min(1, plant.age / .55));
      const growth = still ? 1 : t * t * (3 - 2 * t);
      const sway = still ? 0 : Math.sin(plant.age * 2.4) * 3;
      plant.node.dataset.growth = growth.toFixed(3);
      plant.node.setAttribute('transform', `translate(${x} ${ground(plant.worldX)}) rotate(${sway}) scale(${.25 + growth * .75} ${growth})`);
      plant.node.setAttribute('opacity', String(Math.min(1, growth * 3)));
      plant.ui.setAttribute('transform', `rotate(${18 - sway})`);
      const available = growth >= .9 && plant.worldX > viewStart + 35;
      plant.link.setAttribute('tabindex', available ? '0' : '-1');
      plant.link.setAttribute('aria-hidden', String(!available));
      plant.link.dataset.available = String(available);
    }
  }
  function reset() {
    plants.forEach(plant => plant.node.remove());
    plants.length = 0;
    footprints.forEach(mark => mark.node.remove());
    footprints.length = 0;
    planted = null;
    lastDistance = -Infinity;
    nextWork = 0;
  }
  return { update, reset };
}
