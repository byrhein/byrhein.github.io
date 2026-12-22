import { claimMobilePreview, mobilePreview, registerMobilePreview } from './mobile-preview.js';

// The inner KV uses the project's original three textures and 12-step POM shader.
// Keeping the outer frame stationary lets the carousel own pointer drags.
const vertexSource = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    vUv.y = 1.0 - vUv.y;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;
const fragmentSource = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uOrig, uBg, uDepth;
  uniform vec2 uMouse;
  void main() {
    vec2 uv = (vUv - 0.5) * 0.962 + 0.5;
    vec2 dir = uMouse * vec2(0.024, 0.018);
    float bestD = 0.0;
    vec2 bestUv = uv;
    for (int i = 0; i <= 12; i++) {
      float t = 1.0 - float(i) / 12.0;
      vec2 su = clamp(uv - dir * (t - 0.38), 0.001, 0.999);
      float d = texture2D(uDepth, su).r;
      if (d >= t - 0.04) {
        bestD = d;
        bestUv = su;
        break;
      }
    }
    vec3 bg = texture2D(uBg, clamp(uv + dir * 0.25, 0.001, 0.999)).rgb;
    vec3 fg = texture2D(uOrig, bestUv).rgb;
    vec3 col = mix(bg, fg, smoothstep(0.14, 0.36, bestD));
    float spec = exp(-distance(vUv, vec2(0.5 + uMouse.x * 0.4, 0.35 + uMouse.y * 0.3)) * 2.8) * bestD * 0.06;
    gl_FragColor = vec4(col + vec3(1.0, 0.96, 0.92) * spec, 1.0);
  }
`;

async function loadImage(file) {
  const image = new Image();
  image.src = new URL('./assets/sbd-forge-kv/' + file, import.meta.url);
  await image.decode().catch(() => { throw new Error('Could not decode ' + file); });
  return image;
}

async function createScene(canvas) {
  const textures = [
    ['uOrig', '00_KV_A_Original.jpg'],
    ['uBg', '01_Layer0_CleanRibbonBG.jpg'],
    ['uDepth', '02_DepthMap_ZPass.jpg']
  ];
  const images = await Promise.all(textures.map(([, file]) => loadImage(file)));
  const gl = canvas.getContext('webgl', {antialias: true});
  if (!gl) throw new Error('WebGL unavailable');
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  images.forEach((image, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform1i(gl.getUniformLocation(program, textures[unit][0]), unit);
  });
  const mouse = gl.getUniformLocation(program, 'uMouse');
  return (x, y) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(mouse, x, y);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}

function bindPreview(stage) {
  const scene = stage.querySelector('.forge-scene');
  const type = stage.querySelector('.forge-type');
  const chalk = stage.querySelector('.forge-chalk');
  const ctx = chalk.getContext('2d');
  if (!ctx) return;
  const control = stage.querySelector('.work-film-toggle');
  const dragControl = stage.querySelector('.forge-drag-toggle');
  const surface = stage.querySelector('.forge-drag-surface');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  const dust = Array.from({length:44}, () => ({
    x:Math.random(), y:Math.random(), depth:.4 + Math.random() * .85,
    radius:1 + Math.random() * 2, opacity:.25 + Math.random() * .48,
    vx:(Math.random() - .5) * .0096, vy:.0084 + Math.random() * .012
  }));
  let draw, loading, frame, dwell;
  let visible = false, playing = false, manual = false, paused = false, mobileAuto = false;
  let dragPointer = null;
  let x = 0, y = 0, targetX = 0, targetY = 0, previous = 0, time = 0;

  function animate(now) {
    const dt = Math.min(.05, (now - previous) / 1000);
    previous = now;
    time += dt;
    const f = 1 - Math.exp(-7 * dt);
    const dragging = stage.hasAttribute('data-forge-drag');
    const automatic = mobilePreview.matches && !dragging;
    const phase = Math.min(time / 7, 1) * Math.PI;
    let aimX = manual ? .35 * Math.sin(time * .65) : targetX * .94 + .06 * Math.sin(time * 1.3);
    let aimY = manual ? -.22 * Math.cos(time * .48) : targetY * .95 - .05 * Math.sin(time * .92);
    if (automatic) {
      aimX = .57 * Math.sin(phase * 2) * Math.sin(phase);
      aimY = -.22 * Math.sin(phase);
    } else if (dragging) {
      aimX = targetX;
      aimY = targetY;
    }
    x += (aimX - x) * f;
    y += (aimY - y) * f;
    draw(x, y);
    type.style.transform = `translate(${-x * .75}%, ${-y * .89}%) rotateY(${x * 2.8}deg) rotateX(${-y * 1.8}deg)`;
    stage.style.setProperty('--forge-x', x);
    stage.style.setProperty('--forge-y', y);
    ctx.clearRect(0, 0, chalk.width, chalk.height);
    for (const p of dust) {
      p.x += p.vx * dt;
      p.y -= p.vy * dt;
      if (p.y < -.04) { p.y = 1.04; p.x = Math.random(); }
      ctx.beginPath();
      ctx.arc((p.x - x * .026 * p.depth) * chalk.width, (p.y - y * .02 * p.depth) * chalk.height,
        p.radius * chalk.width / 1280 * p.depth, 0, 2 * Math.PI);
      ctx.fillStyle = `rgba(255,255,255,${p.opacity})`;
      ctx.fill();
    }
    frame = automatic && time >= 7.4 ? 0 : requestAnimationFrame(animate);
  }

  function stop() {
    clearTimeout(dwell);
    cancelAnimationFrame(frame);
    frame = 0;
    playing = manual = paused = mobileAuto = false;
    if (dragControl) setDrag(false);
    stage.dataset.state = 'cover';
    control.setAttribute('aria-label', '播放作品预览');
    control.setAttribute('aria-pressed', 'false');
    control.textContent = '▷';
  }
  function allowed() {
    return visible && !document.hidden && !stage.hasAttribute('aria-hidden')
      && !stage.closest('.dragging, .moving, .switching') && !paused
      && (manual || (!reduced.matches && (mobileAuto || (hover.matches && stage.matches(':hover')))));
  }
  function prepare() {
    if (loading || draw) return;
    // Match the original 1080 CSS pixel hero at 2x on both portfolio layouts.
    scene.width = chalk.width = 2160;
    scene.height = chalk.height = 1215;
    loading = Promise.all([createScene(scene), type.decode()]).then(([render]) => {
      draw = render;
      if (playing) play();
    }).catch(error => {
      console.warn('SBD preview:', error.message);
      stop();
    }).finally(() => { loading = null; });
  }

  function start() {
    if (!allowed() || playing) return;
    playing = true;
    stage.dataset.state = 'loading';
    control.setAttribute('aria-label', '暂停作品预览');
    control.setAttribute('aria-pressed', 'true');
    control.textContent = 'Ⅱ';
    if (draw) play();
    else prepare();
  }

  function play() {
    if (!allowed()) return stop();
    x = y = time = 0;
    previous = performance.now();
    animate(previous);
    stage.dataset.state = 'playing';
  }

  function enter() {
    clearTimeout(dwell);
    if (allowed()) dwell = setTimeout(start, 180);
  }
  function track(event) {
    if (event.pointerType === 'touch') return;
    const rect = stage.getBoundingClientRect();
    targetX = (event.clientX - rect.left) * 2 / rect.width - 1;
    targetY = (event.clientY - rect.top) * 2 / rect.height - 1;
  }
  function setDrag(enabled) {
    stage.toggleAttribute('data-forge-drag', enabled);
    dragControl.setAttribute('aria-pressed', String(enabled));
    dragControl.textContent = enabled ? '退出拖动' : '拖动体验';
    if (dragPointer !== null && surface.hasPointerCapture(dragPointer)) surface.releasePointerCapture(dragPointer);
    dragPointer = null;
    targetX = x;
    targetY = y;
    if (playing && draw) {
      if (!enabled) time = 0;
      if (!frame) {
        previous = performance.now();
        frame = requestAnimationFrame(animate);
      }
    }
  }
  if (surface && dragControl) {
    dragControl.addEventListener('click', () => {
      if (mobilePreview.matches && playing) setDrag(!stage.hasAttribute('data-forge-drag'));
    });
    surface.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' || !event.isPrimary) return;
      event.stopPropagation();
      dragPointer = event.pointerId;
      surface.setPointerCapture(dragPointer);
    });
    surface.addEventListener('pointermove', event => {
      if (event.pointerId !== dragPointer) return;
      const rect = surface.getBoundingClientRect();
      targetX = Math.max(-1, Math.min(1, (event.clientX - rect.left) * 2 / rect.width - 1));
      targetY = Math.max(-1, Math.min(1, (event.clientY - rect.top) * 2 / rect.height - 1));
    });
    surface.addEventListener('lostpointercapture', () => { dragPointer = null; });
  }
  registerMobilePreview(stage, {
    start() {
      mobileAuto = true;
      paused = false;
      start();
    },
    stop,
  });
  stage.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    track(event);
    enter();
  });
  stage.addEventListener('pointermove', track);
  stage.addEventListener('pointerleave', event => {
    if (event.pointerType !== 'touch') stop();
  });
  control.addEventListener('click', () => {
    claimMobilePreview(stage, !playing);
    if (playing) {
      stop();
      paused = true;
    } else {
      manual = true;
      paused = false;
      start();
    }
  });
  stage.addEventListener('focusout', event => {
    if (!mobilePreview.matches && !stage.contains(event.relatedTarget) && !stage.matches(':hover')) stop();
  });
  stage.addEventListener('railstop', stop);
  stage.addEventListener('railsettled', enter);
  scene.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    stop();
    draw = null;
  });
  document.addEventListener('visibilitychange', stop);
  window.addEventListener('blur', stop);
  reduced.addEventListener('change', stop);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .4;
    if (!visible) {
      stop();
      return;
    }
    if (!reduced.matches && hover.matches) prepare();
    if (mobileAuto && !playing) start();
    else enter();
  }, {threshold:[0,.4]}).observe(stage);
  control.parentElement.hidden = false;
}

const stage = document.querySelector('[data-forge-preview]');
if (stage) bindPreview(stage);
