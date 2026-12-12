// The depth image stores relative inverse depth. Inference is done offline.
(() => {
  const hero = document.getElementById('home');
  const scene = hero.querySelector('.scene');
  const photo = document.getElementById('landscape');
  const canvas = document.getElementById('visualization');
  const controls = hero.querySelector('.modes');
  const context = canvas.getContext('2d');
  if (!context || (location.protocol === 'file:' && !photo.src.startsWith('data:'))) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const depth = new Image();
  let depthReady;
  let requested = 'scene';
  let mode = 'scene';
  let depthMap, levels, layers, frame, pixels;
  let yaw = 0, pitch = 0, pendingFrame = 0;

  function loadDepth() {
    if (!depthReady) {
      depth.src = 'assets/distance.webp';
      depthReady = Promise.all([depth.decode(), photo.decode()]).then(
        () => true,
        () => {
          depthReady = null; // A later click can retry after a network error.
          return false;
        },
      );
    }
    return depthReady;
  }

  function prepareDepth() {
    // Use more of the palette for the distant mountains, which occupy a
    // narrow band of the depth range. Zero is the farthest visible surface.
    const stops = [
      [0, 5, 16, 32], [8, 12, 37, 69], [15, 40, 82, 143],
      [22, 73, 137, 172], [34, 132, 205, 204], [46, 238, 224, 169],
      [68, 255, 153, 87], [139, 218, 70, 54], [255, 100, 27, 65],
    ];
    const palette = Array.from({length: 256}, (_, d) => {
      const i = stops.findIndex(stop => stop[0] >= d);
      const left = stops[Math.max(0, i - 1)];
      const right = stops[i];
      const t = i ? (d - left[0]) / (right[0] - left[0]) : 0;
      return left.slice(1).map((value, k) => value + (right[k + 1] - value) * t);
    });

    const w = depth.naturalWidth;
    const h = depth.naturalHeight;
    canvas.width = w;
    canvas.height = h;
    context.drawImage(depth, 0, 0);
    depthMap = context.getImageData(0, 0, w, h);
    levels = new Uint8Array(w * h);
    const data = depthMap.data;
    for (let i = 0; i < levels.length; i++) {
      const level = data[4 * i];
      levels[i] = level;
      const color = palette[level];
      data[4 * i] = color[0];
      data[4 * i + 1] = color[1];
      data[4 * i + 2] = color[2];
    }
  }

  function preparePoints() {
    const { width: w, height: h } = depthMap;
    context.drawImage(photo, 0, 0, w, h);
    const rgb = context.getImageData(0, 0, w, h).data;
    const data = depthMap.data;

    // Equal depths have the same parallax. Group the samples far to near
    // instead of sorting individual points and projecting each one per frame.
    layers = Array.from({ length: 256 }, (_, d) => ({
      parallax: 2 * (0.35 + Math.sqrt(d / 255)) - 1.25,
      samples: [],
    }));
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const d = levels[y * w + x];
        const index = 4 * (y * w + x);
        if (!d && rgb[index] < 85) continue;
        const light = (rgb[index] + rgb[index + 1] + rgb[index + 2]) / 3;
        const red = Math.min(255, 1.18 * data[index] + light * 0.7);
        const green = Math.min(255, 1.22 * data[index + 1] + light * 0.6);
        const blue = Math.min(255, 1.3 * data[index + 2] + light * 0.5);
        const color = (255 << 24) | (blue << 16) | (green << 8) | red;
        layers[d].samples.push(x * 2, y * 2, color);
      }
    }
    frame = context.createImageData(w * 2, h * 2);
    pixels = new Uint32Array(frame.data.buffer);
  }

  function renderPoints() {
    pendingFrame = 0;
    if (mode !== 'points') return;
    const w = frame.width;
    const h = frame.height;
    pixels.fill(0xff1d1006);
    for (const { parallax, samples } of layers) {
      const dx = Math.round(yaw * parallax);
      const dy = Math.round(pitch * parallax);
      for (let j = 0; j < samples.length; j += 3) {
        const x = samples[j] + dx;
        const y = samples[j + 1] + dy;
        if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) continue;
        const i = y * w + x;
        pixels[i] = pixels[i + 1] = pixels[i + w] = pixels[i + w + 1] = samples[j + 2];
      }
    }
    context.putImageData(frame, 0, 0);
  }

  function moveCamera(x, y) {
    if (mode !== 'points' || reducedMotion.matches) return;
    yaw = x * 78;
    pitch = y * 42;
    if (!pendingFrame) pendingFrame = requestAnimationFrame(renderPoints);
  }
  hero.addEventListener('pointermove', event => {
    if (mode !== 'points') return;
    const box = hero.getBoundingClientRect();
    moveCamera((event.clientX - box.left) / box.width - 0.5,
      (event.clientY - box.top) / box.height - 0.5);
  });
  hero.addEventListener('pointerleave', () => moveCamera(0, 0));

  async function show(button) {
    const view = button.dataset.view;
    requested = view;
    controls.querySelector('[aria-busy]')?.removeAttribute('aria-busy');
    if (view === mode) return;
    if (view !== 'scene' && !depthMap) {
      button.setAttribute('aria-busy', 'true');
      const ready = await loadDepth();
      button.removeAttribute('aria-busy');
      if (!ready || requested !== view || mode === view) return;
      prepareDepth();
    }
    mode = view;
    if (mode === 'depth') {
      canvas.width = depthMap.width;
      canvas.height = depthMap.height;
      context.putImageData(depthMap, 0, 0);
    } else if (mode === 'points') {
      if (!layers) preparePoints();
      canvas.width = frame.width;
      canvas.height = frame.height;
      yaw = pitch = 0;
      renderPoints();
    }
    scene.classList.toggle('active', mode !== 'scene');
    for (const button of controls.children) {
      button.setAttribute('aria-pressed', String(button.dataset.view === mode));
    }
  }

  // The default landscape never needs the depth file.
  controls.hidden = false;
  for (const button of controls.children) {
    if (button.dataset.view !== 'scene') {
      button.addEventListener('pointerenter', loadDepth, { once: true });
      button.addEventListener('focus', loadDepth, { once: true });
    }
    button.addEventListener('click', () => show(button));
  }
})();
