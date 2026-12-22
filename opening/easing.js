export const el = selector => document.querySelector(selector);
export const clamp = value => Math.min(1, Math.max(0, value));
export const mix = (a, b, t) => a + (b - a) * t;

export function fade(value, start = 0, end = 1) {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}
