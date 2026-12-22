const canvas = document.createElement('canvas');
canvas.width = 64;
canvas.height = 36;
const context = canvas.getContext('2d', { willReadFrequently: true });

export function sampleFilmColor(source) {
  if (!context || !source || (source instanceof HTMLVideoElement && source.readyState < 2)) return null;
  try {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const buckets = new Map();
    let dominant;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 3] < 128) continue;
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
      const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
      let bucket = buckets.get(key);
      if (!bucket) { bucket = { count: 0, r: 0, g: 0, b: 0 }; buckets.set(key, bucket); }
      bucket.count++;
      bucket.r += r; bucket.g += g; bucket.b += b;
      if (!dominant || bucket.count > dominant.count) dominant = bucket;
    }
    if (!dominant) return null;
    const rgb = [dominant.r, dominant.g, dominant.b].map(value => Math.round(value / dominant.count));
    const linear = rgb.map(value => {
      const channel = value / 255;
      return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
    });
    const luminance = linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
    return { color: `rgb(${rgb.join(', ')})`, logoFilter: luminance < .179 ? 'invert(1)' : 'none' };
  } catch {
    // A not-yet-decoded or cross-origin frame must not block opening the film.
    return null;
  }
}
