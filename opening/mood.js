import { poseAt, RADIUS, STRIDE } from '../hero-model.js';
import { clamp, fade, mix } from './easing.js';

// The small drawing is a coordinate frame for the real walker and stone.
export function mountClimb(button, options) {
  const mark = button.querySelector('.paper-figure');
  const trail = button.querySelector('.stone-trail');
  const traveller = document.querySelector('.sisyphus-stage .traveller');
  const ground = traveller.querySelector('.climb-ground');
  const miniature = .307;
  let elapsed = 0;
  let speed = 1;
  let moving = false;
  let distance, effort, opacity = 0;

  function paint(time) {
    const ascent = fade(time, 0, 1.9);
    const descent = clamp((time - 2.22) / .96);
    const rebound = Math.sin(Math.PI * fade(time, 3.18, 3.6));
    const position = ascent - descent * descent + rebound * .05;
    effort = fade(time, 0, .23) * (1 - fade(time, 1.9, 2.36));
    const travel = 110 * position;
    distance = 92 + travel / miniature;
    mark.setAttribute('transform', 'translate(' + (108 + travel) + ' 0) scale(' + miniature + ')');
    trail.setAttribute('stroke-dashoffset', 1 - position);
    button.toggleAttribute('data-peak', time > 1.63 && time < 2.51);
  }

  function reset() {
    moving = false;
    elapsed = 0;
    speed = 1;
    button.removeAttribute('data-pushing');
    paint(0);
  }
  reset();
  button.addEventListener('click', () => {
    if (button.inert) return;
    if (moving) speed = Math.min(2, speed + .32);
    moving = true;
    button.setAttribute('data-pushing', '');
  }, options);

  function update(active, dt, reveal, progress) {
    button.inert = !active;
    opacity = fade(reveal, .945, 1);
    button.style.opacity = opacity * (1 - fade(progress, .025, .19));
    // Freeze a push at its actual point on the incline if scrolling interrupts it.
    if (active && moving) {
      elapsed += dt * speed;
      if (elapsed >= 3.6) reset();
      else paint(elapsed);
      return true;
    }
    return false;
  }

  function place(progress, destination, finalDistance, terrain, drawFigure, world) {
    traveller.style.opacity = opacity;
    if (!opacity) return;
    // A single curved pan passes under the nib. The initial tangent follows
    // the lower edge of the sheet, then the camera rises into the full hill.
    const across = fade(progress, 0, .94);
    const join = across * across;
    const start = mark.getScreenCTM();
    const end = new DOMPoint(destination, 0).matrixTransform(world);
    const screen = new DOMPoint(mix(start.e, end.x, across), mix(start.f, end.y, join));
    const inverse = world.inverse();
    const {x, y} = screen.matrixTransform(inverse);
    const relative = inverse.multiply(start);
    const scale = mix(Math.hypot(relative.a, relative.b), 1, across * (.33 + .67 * across));
    const angle = Math.atan2(relative.b, relative.a) * 180 / Math.PI * (1 - join);
    traveller.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + angle + ') scale(' + scale + ')');
    traveller.style.setProperty('--climb-ink', 1.6 * (1 - join) + 'px');
    traveller.style.setProperty('--landscape', fade(progress, .85, 1));

    // Match both periodic motions even when the hero has walked for minutes.
    const remaining = finalDistance - distance;
    const gait = STRIDE + remaining % STRIDE;
    const surface = offset => join * terrain(destination + offset);
    const stride = fade(progress, 0, .79);
    const pose = poseAt(distance + gait * stride, effort * (1 - stride), surface);
    // Keep the miniature's exact orientation when leaving mid-push. Any phase
    // correction is complete before the hero resumes advancing the distance.
    const turn = 2 * Math.PI * RADIUS;
    const travel = remaining % turn;
    pose.angle = (distance + travel * stride) / RADIUS * 180 / Math.PI;
    drawFigure(pose);

    // Carry a short piece of the slope under the planted feet until it meets the ink.
    const strength = fade(progress, .01, .09) * (1 - fade(progress, .81, .93));
    ground.style.opacity = strength;
    if (strength) {
      const points = [];
      for (let offset = -292; offset <= 120; offset += 8) {
        points.push(offset + ' ' + surface(offset));
      }
      ground.setAttribute('d', 'M' + points.join('L'));
      ground.setAttribute('stroke-width', mix(3.6, 1.3, join));
    }
  }

  function release() {
    reset();
    button.inert = true;
    ground.removeAttribute('d');
    traveller.style.removeProperty('--climb-ink');
    traveller.style.removeProperty('--landscape');
  }
  return { update, place, release };
}
