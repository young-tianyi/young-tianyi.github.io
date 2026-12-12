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
  depth.src = 'assets/distance.png';
  let mode = 'scene';
  let depthMap, points, frame, pixels;
  let yaw = 0, pitch = 0, pendingFrame = 0;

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

  function prepare() {
    const w = depth.naturalWidth;
    const h = depth.naturalHeight;
    canvas.width = w;
    canvas.height = h;
    context.drawImage(depth, 0, 0);
    depthMap = context.getImageData(0, 0, w, h);
    context.drawImage(photo, 0, 0, w, h);
    const rgb = context.getImageData(0, 0, w, h).data;
    const data = depthMap.data;

    // Back-project alternate samples with a pinhole camera. Compress the
    // range so a small camera move reveals parallax even in the distance.
    points = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const index = 4 * (y * w + x);
        const d = data[index];
        const [r, g, b] = palette[d];
        data[index] = r;
        data[index + 1] = g;
        data[index + 2] = b;
        if (x % 2 || y % 2 || (!d && rgb[index] < 85)) continue;
        const z = 1 / (0.35 + Math.sqrt(d / 255));
        const light = (rgb[index] + rgb[index + 1] + rgb[index + 2]) / 3;
        const red = Math.min(255, 1.18 * r + light * 0.7);
        const green = Math.min(255, 1.22 * g + light * 0.6);
        const blue = Math.min(255, 1.3 * b + light * 0.5);
        const color = (255 << 24) | (blue << 16) | (green << 8) | red;
        points.push({x: (x - w / 2) * z, y: (y - h / 2) * z, z, color});
      }
    }
    points.sort((a, b) => b.z - a.z);
    frame = context.createImageData(w * 2, h * 2);
    pixels = new Uint32Array(frame.data.buffer);
  }

  function renderPoints() {
    pendingFrame = 0;
    if (mode !== 'points') return;
    const w = frame.width;
    const h = frame.height;
    pixels.fill(0xff1d1006);
    for (const point of points) {
      const scale = 2 / point.z;
      const x = Math.round((point.x + yaw) * scale + w / 2 - yaw * 1.25);
      const y = Math.round((point.y + pitch) * scale + h / 2 - pitch * 1.25);
      if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) continue;
      const i = y * w + x;
      pixels[i] = pixels[i + 1] = pixels[i + w] = pixels[i + w + 1] = point.color;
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

  function show(view) {
    if (view === mode) return;
    if (view !== 'scene' && !depthMap) prepare();
    mode = view;
    if (mode === 'depth') {
      canvas.width = depthMap.width;
      canvas.height = depthMap.height;
      context.putImageData(depthMap, 0, 0);
    } else if (mode === 'points') {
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

  // Leave the original image and all navigation usable on a failed load.
  Promise.all([depth.decode(), photo.decode()]).then(() => {
    controls.hidden = false;
    for (const button of controls.children) {
      button.addEventListener('click', () => show(button.dataset.view));
    }
  }).catch(() => { controls.hidden = true; });
})();
