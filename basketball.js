// A short first pass when the footer appears. Tap or press Enter to send it back.
(() => {
  const court = document.querySelector('.court');
  const ball = court.querySelector('.basketball');
  const panels = court.querySelector('.panels');
  const shadow = court.querySelector('.ball-shadow');
  const trail = court.querySelector('.trajectory');
  const path = trail.querySelector('path');
  const gradient = trail.querySelector('linearGradient');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const gravity = 780; // CSS pixels per second squared
  const restitution = 0.57;
  const rollTime = 0.32;
  let hops, flightTime, travel, speed, diameter, peak, turns;
  let played = reducedMotion.matches;
  let reverse = false;
  let frame = 0;

  function layout() {
    diameter = shadow.offsetWidth;
    if (!diameter) return;
    travel = court.clientWidth - diameter;
    peak = Math.min(court.clientHeight - diameter - 5, 42 + travel * .16);
    if (peak <= 0) return;

    // Flight time scales with vertical speed. Each impact loses energy.
    hops = [];
    flightTime = 0;
    for (let height = peak; height > 1; height *= restitution ** 2) {
      const duration = Math.sqrt(8 * height / gravity);
      hops.push({start: flightTime, duration, height});
      flightTime += duration;
    }
    speed = travel / (flightTime + rollTime / 2);
    turns = Math.max(.5, Math.round(2 * travel / (Math.PI * diameter)) / 2);

    // Each quadratic segment traces exactly the same parabola as the ball.
    const floor = court.clientHeight - diameter / 2;
    let curve = 'M ' + diameter / 2 + ' ' + floor;
    for (const {start, duration, height} of hops) {
      const end = diameter / 2 + (start + duration) * speed;
      const middle = end - duration * speed / 2;
      curve += ' Q ' + middle + ' ' + (floor - 2 * height) + ' ' + end + ' ' + floor;
    }
    path.setAttribute('d', curve);
    gradient.setAttribute('x2', court.clientWidth);
    trail.style.display = travel < 130 ? 'none' : '';
    court.disabled = false;
    if (!frame) draw(played ? flightTime + rollTime : 0);
  }

  function draw(time) {
    let distance = speed * time;
    let height = 0;
    let compression = 0;
    if (time < flightTime) {
      const hop = hops.find(h => time < h.start + h.duration);
      const t = time - hop.start;
      height = gravity * t * (hop.duration - t) / 2;
      const impact = Math.max(0, 1 - Math.min(t, hop.duration - t) / .045);
      if (time > 0) compression = .065 * impact * Math.sqrt(hop.height / peak);
    } else {
      // Linear deceleration brings the last few pixels of roll to a stop.
      const remaining = Math.max(0, flightTime + rollTime - time);
      distance = travel - speed * remaining ** 2 / (2 * rollTime);
    }

    const x = reverse ? travel - distance : distance;
    const offset = x - travel;
    const rotation = turns * 360 * x / Math.max(1, travel);
    ball.style.transform = `translate(${offset}px, ${-height}px) scale(${1 + compression}, ${1 - compression})`;
    panels.style.transform = `rotate(${rotation - 28}deg)`;
    shadow.style.transform = `translateX(${offset}px) scaleX(${1 + height / peak})`;
    shadow.style.opacity = 1 - .87 * height / peak;
    trail.style.transform = reverse ? 'scaleX(-1)' : 'none';
    trail.style.clipPath = `inset(0 ${travel - distance + diameter / 2}px 0 0)`;
  }

  function bounce() {
    if (frame || court.disabled) return;
    if (played) reverse = !reverse;
    played = true;
    if (reducedMotion.matches) {
      draw(flightTime + rollTime);
      return;
    }
    const start = performance.now();
    function step(now) {
      const time = Math.max(0, now - start) / 1000;
      draw(time);
      frame = time < flightTime + rollTime ? requestAnimationFrame(step) : 0;
    }
    frame = requestAnimationFrame(step);
  }

  function settle() {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
    draw(flightTime + rollTime);
  }

  layout();
  new ResizeObserver(layout).observe(court);
  court.addEventListener('click', bounce);
  reducedMotion.addEventListener('change', settle);
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) settle();
    if (!played && entry.intersectionRatio >= .65) bounce();
  }, {threshold: [0, .65]});
  observer.observe(court);
})();
