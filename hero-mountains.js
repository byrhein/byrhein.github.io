const ns = 'http://www.w3.org/2000/svg';
const period = 2850;
// Visible reference panorama from rethinking.art, with a short seamless bridge.
const paths = [
  ['#c6cec8', 'M-180 189Q-85 139 8 169L154 44 207 109 251 84 359 180Q453 107 533 159L678 28 739 103 785 74 936 179Q1021 128 1094 168L1240 51 1289 108 1339 89 1468 180Q1546 137 1631 169L1772 42 1835 112 1880 85 2017 181Q2123 114 2200 170L2349 43 2400 108 2450 79 2594 181Q2632 183 2670 189'],
  ['#dce1dc', 'm128 67 26 23 23-20m476-10 24 24 26-26m511 17 25 16 21-17m506-11 23 20 27-14m525 10 24 17 22-24'],
  ['#aab7ad', 'M40 64q9-9 18 0 9-9 18 0m338-27q7-7 14 0 7-7 14 0m450 24q9-9 18 0 9-9 18 0m569-16q8-8 16 0 8-8 16 0'],
];

export function createMountains(svg) {
  const frame = document.createElementNS(ns, 'g');
  frame.setAttribute('transform', 'translate(0 80) scale(.85)');
  frame.setAttribute('fill', 'none');
  frame.setAttribute('stroke-width', '1.3');
  frame.setAttribute('stroke-linecap', 'round');
  frame.setAttribute('stroke-linejoin', 'round');
  frame.setAttribute('pointer-events', 'none');
  frame.setAttribute('aria-hidden', 'true');
  const layer = document.createElementNS(ns, 'g');
  layer.setAttribute('class', 'distant-mountains');
  frame.append(layer);
  svg.insertBefore(frame, svg.querySelector('.slope-frame'));
  const tiles = new Map();
  function render(camera, elapsed, still) {
    const travel = camera * .25;
    const first = Math.floor((travel + 180) / period);
    for (const [index, node] of tiles) {
      if (index < first || index > first + 1) { node.remove(); tiles.delete(index); }
    }
    for (let index = first; index <= first + 1; index++) {
      if (tiles.has(index)) continue;
      const tile = document.createElementNS(ns, 'g');
      tile.setAttribute('transform', `translate(${index * period} 0)`);
      paths.forEach(([stroke, d]) => {
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', d); path.setAttribute('stroke', stroke); tile.append(path);
      });
      layer.append(tile); tiles.set(index, tile);
    }
    layer.setAttribute('transform', `translate(${-travel} 0)`);
    // Preserve the blank opening and introduce the atmosphere with the first ink.
    frame.setAttribute('opacity', String(still ? 1 : Math.min(1, Math.max(0, (elapsed - .2) / 1.5))));
  }
  return { render };
}
