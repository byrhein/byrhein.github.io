const formats = [
  { id: 'hevc', codec: 'hvc1.2.4.L156.B0', bitrate: 31500000 },
  { id: 'avc', codec: 'avc1.640034', bitrate: 23000000 },
];

async function checkFormat(film, format) {
  const contentType = `video/mp4; codecs="${format.codec}"`;
  if (!film.canPlayType(contentType)) return null;
  // Some browsers support playback but cannot report decoding performance.
  const provisional = { id: format.id, smooth: true };
  if (!navigator.mediaCapabilities?.decodingInfo) return provisional;
  let timeout;
  try {
    const result = await Promise.race([
      navigator.mediaCapabilities.decodingInfo({
        type: 'file',
        video: { contentType, width: 3840, height: 2160, framerate: 60, bitrate: format.bitrate },
      }),
      new Promise(resolve => { timeout = setTimeout(() => resolve(null), 350); }),
    ]);
    if (!result) return provisional;
    return result.supported ? { id: format.id, smooth: result.smooth } : null;
  } catch {
    return provisional;
  } finally {
    clearTimeout(timeout);
  }
}

export async function filmFormats(film) {
  const results = await Promise.all(formats.map(format => checkFormat(film, format)));
  return results.filter(Boolean).sort((a, b) => Number(b.smooth) - Number(a.smooth));
}

export function selectFilm(formats, mode) {
  if (mode === 'hd') return 'hd';
  if (mode === 'uhd') return formats[0]?.id || 'hd';
  const connection = navigator.connection;
  // A reported 10 Mbps can be the browser's ceiling even on fast connections.
  if (connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType)
      || (connection?.downlink > 0 && connection.downlink < 10)) return 'hd';
  return formats.find(format => format.smooth)?.id || 'hd';
}
