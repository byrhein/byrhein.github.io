// Coordinates are measured along the slope; camera rotation supplies the climb.
export const RADIUS = 92;
export const STRIDE = 140;
const STANCE = .64;
const smooth = t => t * t * (3 - 2 * t);

export function footAt(distance, offset = 0) {
  const travel = distance + 18;
  const cycle = travel / STRIDE + offset;
  const step = Math.floor(cycle);
  const phase = cycle - step;
  const planted = (step - offset) * STRIDE + 12;
  if (phase < STANCE) return { x: planted - travel, y: -2, planted: true };
  const swing = (phase - STANCE) / (1 - STANCE);
  return {
    x: planted + STRIDE * smooth(swing) - travel,
    y: -2 - 22 * Math.sin(Math.PI * swing), planted: false,
  };
}

export function kneeBetween(hip, foot) {
  const dx = foot.x - hip.x, dy = foot.y - hip.y;
  const length = Math.hypot(dx, dy);
  const bend = Math.sqrt(Math.max(0, 46 * 46 - length * length / 4));
  return { x: (hip.x + foot.x) / 2 + dy / length * bend,
    y: (hip.y + foot.y) / 2 - dx / length * bend };
}

export function poseAt(distance, effort = 0, ground = () => 0) {
  const breath = Math.cos(distance / STRIDE * Math.PI * 4);
  const hip = { x: -169, y: -44 + ground(-169) + breath * .7 + effort * 4 };
  const feet = [footAt(distance, .5), footAt(distance)].map(foot => ({
    ...foot, x: foot.x - 169, y: foot.y + ground(foot.x - 169),
  }));
  // Settle the hips slightly when a downhill foothold would overextend a leg.
  for (const foot of feet) {
    const reach = Math.sqrt(Math.max(0, 91 * 91 - (foot.x - hip.x) ** 2));
    hip.y = Math.max(hip.y, foot.y - reach);
  }
  const lean = effort * 7, radians = lean * Math.PI / 180;
  return { hip, feet, ground, knees: feet.map(foot => kneeBetween(hip, foot)),
    shoulder: { x: hip.x + 37 * Math.cos(radians) + 34 * Math.sin(radians),
      y: hip.y + 37 * Math.sin(radians) - 34 * Math.cos(radians) },
    lean, angle: distance / RADIUS * 180 / Math.PI };
}

export function advanceMotion(state, dt, assisting) {
  const target = assisting ? 1 : 0;
  state.effort += (target - state.effort) * (1 - Math.exp(-dt * (assisting ? 4.5 : 2.2)));
  // The same distance drives feet, rolling and scenery. A small pulse gives each step weight.
  const pace = 1 + .09 * Math.sin((state.distance + 18) / STRIDE * Math.PI * 4);
  state.distance += dt * 84 * pace * (1 + state.effort * .65);
}
