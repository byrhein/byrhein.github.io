import { mobilePreview } from './mobile-preview.js';

// Each low-bitrate clip is published in both formats under the same basename.
export function compatibleStream(video, webm, withSound = false) {
  if (!webm) return;
  const codecs = withSound ? 'vp9, opus' : 'vp9';
  const avc = withSound ? 'avc1.42E01E, mp4a.40.2' : 'avc1.42E01E';
  if (mobilePreview.matches && video.canPlayType(`video/mp4; codecs="${avc}"`)) return webm.replace(/\.webm$/, '.mp4');
  if (video.canPlayType(`video/webm; codecs="${codecs}"`)) return webm;
  if (video.canPlayType('video/mp4')) return webm.replace(/\.webm$/, '.mp4');
}

function slowTransfers() {
  // Count time spent receiving data only once when several images arrive in parallel.
  const since = performance.now() - 45000;
  const samples = performance.getEntriesByType('resource')
    .filter(entry => entry.transferSize >= 65536 && entry.responseStart > 0
      && entry.responseEnd > since && entry.responseEnd > entry.responseStart)
    .sort((a, b) => a.responseStart - b.responseStart);
  if (samples.length < 2) return false;
  let bytes = 0, elapsed = 0, end = 0;
  for (const sample of samples) {
    bytes += sample.transferSize;
    elapsed += Math.max(0, sample.responseEnd - Math.max(end, sample.responseStart));
    end = Math.max(end, sample.responseEnd);
  }
  const mbps = bytes * 8 / (elapsed * 1000);
  return bytes >= 327680 && mbps < 4;
}

export function limitedConnection() {
  const connection = navigator.connection;
  return connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType)
    || (connection?.downlink > 0 && connection.downlink < 2) || slowTransfers();
}

// The card decides when to play. This player owns the source and pending requests.
export function previewPlayer(video, onPlaying, onFailure) {
  const source = video.querySelector('source');
  const original = source?.src || video.src;
  const backup = compatibleStream(video, video.dataset.fallback);
  const needsBackup = !video.canPlayType('video/mp4; codecs="avc1.42E01E"');
  let usingBackup = Boolean(backup && (needsBackup || mobilePreview.matches));
  let active = false, request = 0, timeout = 0;
  let triedOther = false;

  function prepare() {
    if (active || video.preload === 'metadata' || navigator.connection?.saveData) return;
    if (backup && limitedConnection()) usingBackup = true;
    video.preload = 'metadata';
    if (usingBackup) video.src = backup;
  }

  function pause() {
    active = false;
    request++;
    triedOther = false;
    clearBuffer();
    video.pause();
  }

  function recover(error) {
    if (!active) return;
    if (backup && !triedOther && (!usingBackup || !needsBackup) && error?.name !== 'NotAllowedError') {
      const position = video.currentTime;
      triedOther = true;
      usingBackup = !usingBackup;
      play(position);
      return;
    }
    pause();
    onFailure();
  }

  function watchBuffer() {
    if (!active || !backup || timeout) return;
    timeout = setTimeout(() => {
      timeout = 0;
      if (active && video.readyState < 3) recover();
    }, usingBackup || triedOther ? 10500 : 4200);
  }
  function clearBuffer() {
    clearTimeout(timeout);
    timeout = 0;
  }

  async function play(position) {
    const ticket = ++request;
    active = true;
    clearBuffer();
    if (!triedOther && backup && !video.readyState && (mobilePreview.matches || limitedConnection())) usingBackup = true;
    const target = usingBackup ? backup : original;
    const selected = video.src || video.currentSrc || source?.src;
    if (video.error || video.networkState === 3 || selected !== new URL(target, document.baseURI).href) {
      video.src = target;
    }
    if (position !== undefined) video.currentTime = position;
    watchBuffer();
    try {
      await video.play();
      if (ticket !== request) return;
      clearBuffer();
      onPlaying();
    } catch (error) {
      if (ticket === request) recover(error);
    }
  }

  video.addEventListener('waiting', watchBuffer);
  video.addEventListener('playing', clearBuffer);
  video.addEventListener('error', () => { if (video.error) recover(video.error); });
  source?.addEventListener('error', () => { if (!video.hasAttribute('src')) recover(); });
  return { prepare, play, pause };
}
