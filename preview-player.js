// Each low-bitrate clip is published in both formats under the same basename.
export function compatibleStream(video, webm, withSound = false) {
  if (!webm) return;
  const codecs = withSound ? 'vp9, opus' : 'vp9';
  if (video.canPlayType(`video/webm; codecs="${codecs}"`)) return webm;
  if (video.canPlayType('video/mp4')) return webm.replace(/\.webm$/, '.mp4');
}

export function limitedConnection() {
  const connection = navigator.connection;
  return connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType)
    || (connection?.downlink > 0 && connection.downlink < 2);
}

// The card decides when to play. This player owns the source and pending requests.
export function previewPlayer(video, onPlaying, onFailure) {
  const source = video.querySelector('source');
  const original = source?.src || video.src;
  const backup = compatibleStream(video, video.dataset.fallback);
  const needsBackup = !video.canPlayType('video/mp4; codecs="avc1.42E01E"');
  let usingBackup = Boolean(backup && (needsBackup || limitedConnection()));
  let active = false, request = 0, timeout = 0;

  function prepare() {
    if (active || video.preload === 'metadata' || navigator.connection?.saveData) return;
    video.preload = 'metadata';
    if (usingBackup) video.src = backup;
  }

  function pause() {
    active = false;
    request++;
    clearBuffer();
    video.pause();
  }

  function recover(error) {
    if (!active) return;
    if (backup && !usingBackup && error?.name !== 'NotAllowedError') {
      const position = video.currentTime;
      usingBackup = true;
      play(position);
      return;
    }
    pause();
    onFailure();
  }

  function watchBuffer() {
    if (!active || !backup || usingBackup || timeout) return;
    timeout = setTimeout(() => {
      timeout = 0;
      if (active && video.readyState < 3) recover();
    }, 4200);
  }
  function clearBuffer() {
    clearTimeout(timeout);
    timeout = 0;
  }

  async function play(position) {
    const ticket = ++request;
    active = true;
    clearBuffer();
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
