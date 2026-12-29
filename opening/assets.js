// The public HTML carries a screen-sized set of the opening artwork. It can
// also be served from the unbundled source directory during development.
const packed = JSON.parse(document.getElementById('opening-art')?.textContent || '{}');
const touch = matchMedia('(pointer: coarse) and (hover: none)');

async function decode(src, limit) {
  const image = new Image();
  image.src = src;
  let timer;
  try {
    await Promise.race([
      image.decode(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Image timeout')), limit);
      }),
    ]);
    return image;
  } finally {
    clearTimeout(timer);
  }
}

export async function openingImage(name) {
  const original = 'assets/opening/' + name + '.webp';
  const compact = packed[name] || 'assets/mobile/' + name + '.webp';
  const [first, second] = touch.matches ? [compact, original] : [original, compact];
  try {
    return await decode(first, 5000);
  } catch {
    return decode(second, 10000);
  }
}
