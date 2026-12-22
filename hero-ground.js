// One world-space profile keeps ink, feet, rock and new growth on the same hill.
export function groundAt(x) {
  return 14 * Math.sin(x / 160) + 6 * Math.sin(x / 65);
}
