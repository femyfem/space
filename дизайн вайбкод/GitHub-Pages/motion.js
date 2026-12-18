// All particles are projected relative to the camera. Distances and periods are illustrative.
function createSkyMotion(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  const tau = Math.PI * 2;
  const stars = [],
    traces = [];
  let width = 0,
    height = 0,
    distance = 0,
    streak = 0,
    last = 0;
  let px = -1000,
    py = -1000;
  const clamp = (x) => Math.max(0, Math.min(1, x));

  function sprite(rgb) {
    const sheet = document.createElement('canvas');
    sheet.width = sheet.height = 48;
    const g = sheet.getContext('2d'),
      light = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    light.addColorStop(0, 'white');
    light.addColorStop(0.1, 'rgba(' + rgb + ',.94)');
    light.addColorStop(0.28, 'rgba(' + rgb + ',.4)');
    light.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = light;
    g.fillRect(0, 0, 48, 48);
    return sheet;
  }
  const cool = sprite('160,193,255'),
    ice = sprite('217,206,255'),
    gold = sprite('255,161,73');
  function light(brush, x, y, r, a) {
    ctx.globalAlpha = clamp(a);
    ctx.drawImage(brush, x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 900; i++) {
    const radius = 0.028 + Math.random() ** 1.4 * 0.465;
    traces.push({
      radius,
      angle: ((i % 4) * tau) / 4 + Math.log(radius) * 1.53 + (0.5 - Math.random()) * 0.68,
      speed: 0.0028 / Math.pow(radius, 1.41),
      phase: Math.random() * tau,
      size: Math.random(),
    });
  }
  function resize(w, h) {
    if (width === w && height === h) return;
    width = w;
    height = h;
    const ratio = Math.min(devicePixelRatio, 1.55, Math.max(1, Math.sqrt(2100000 / (w * h))));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    stars.length = 0;
    const count = Math.max(440, Math.min(1900, (w * h) / 865));
    for (let i = 0; i < count; i++) {
      stars.push({
        x: (Math.random() * 1.42 - 0.21) * w,
        y: (Math.random() * 1.42 - 0.21) * h,
        seed: Math.random(),
        lum: Math.random() ** 3,
        hue: i % 9 === 0 ? gold : i % 3 === 0 ? cool : ice,
      });
    }
  }
  // The projected disc has a low inclination. Particles nearest the bulge orbit faster.
  function galaxy(s, t) {
    ctx.rotate(-0.433);
    for (const p of traces) {
      const a = p.angle + p.speed * t;
      const x = s * p.radius * Math.cos(a),
        y = s * p.radius * 0.463 * Math.sin(a);
      const shimmer = 0.5 + 0.5 * Math.sin(t * (0.85 + p.size) + p.phase);
      const alpha = shimmer * (1 - p.radius * 1.5);
      if (alpha < 0.1) continue;
      if (p.size > 0.9) light(p.radius < 0.14 ? gold : cool, x, y, 2 + 5 * alpha, 0.82 * alpha);
      else {
        ctx.globalAlpha = 0.7 * alpha;
        ctx.fillRect(x, y, 0.7 + p.size, 0.7 + p.size);
      }
    }
    light(gold, 0, 0, s * 0.075, 0.17 + 0.07 * Math.sin(t * 0.86));
  }
  // Short lived loops follow the star's limb. Each loop has a separate magnetic footpoint.
  function prominences(s, t, brush) {
    const r = s * 0.393;
    for (let i = 0; i < 17; i++) {
      const phase = (t * (0.076 + 0.017 * (i % 5)) + i * 0.285) % 1;
      const height = (0.035 + 0.06 * Math.cos(i * 1.82) ** 2) * Math.sin(phase * Math.PI);
      const a = i * 2.4 + t * 0.012;
      const u = Math.cos(a),
        v = Math.sin(a);
      light(brush, r * u, r * v, s * (0.055 + height * 0.5), 0.14 + height * 1.8);
      for (let j = 0; j < 25; j++) {
        const f = (j / 25 + phase * 2) % 1;
        const x = r * (0.99 + height * Math.sin(Math.PI * f));
        const y = r * height * (f - 0.5) * 1.25;
        light(brush, x * u - y * v, x * v + y * u, Math.max(1.7, s * 0.006), height * 3.5);
      }
    }
  }
  function accretion(s, t) {
    ctx.rotate(-0.207);
    ctx.strokeStyle = '#ffae55';
    for (let i = 0; i < 560; i++) {
      const p = traces[i],
        r = 0.194 + p.size * 0.311;
      const a = p.phase + (t * 0.072) / Math.pow(r, 1.5);
      const x = r * Math.cos(a),
        z = r * Math.sin(a);
      if (z < 0 && Math.abs(x) < 0.202) continue;
      const y = z * 0.094 + (p.radius - 0.21) * 0.16;
      const fade = clamp((0.5 - r) * 6) * (0.57 + 0.43 * Math.sin(3 * a + p.phase));
      ctx.globalAlpha = fade * 0.75;
      ctx.lineWidth = 0.4 + p.radius * 1.7;
      ctx.beginPath();
      ctx.moveTo(s * x, s * y);
      ctx.lineTo(s * (x - z * 0.05), s * (y + 0.0047 * x));
      ctx.stroke();
      if (i % 10 === 0) light(gold, s * x, s * y, 6, fade * 0.68);
    }
  }
  function meteor(t) {
    const cycle = t / 7.8 + 0.72;
    const f = (cycle % 1) * 8;
    if (f >= 1) return;
    const x = width * (0.58 + Math.sin(Math.floor(cycle) * 32) * 0.18 - 0.33 * f),
      y = height * (0.05 + 0.32 * f);
    const tail = ctx.createLinearGradient(x, y, x + width * 0.135, y - height * 0.13);
    tail.addColorStop(0, '#ffffff');
    tail.addColorStop(1, '#abbfff00');
    const glow = Math.sin(Math.PI * f);
    ctx.globalAlpha = glow;
    ctx.strokeStyle = tail;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width * 0.135, y - height * 0.13);
    ctx.stroke();
    light(ice, x, y, 6, glow);
  }

  function draw({
    now,
    t,
    id,
    satellite,
    x,
    y,
    zoom,
    size,
    originX,
    originY,
    shiftX,
    shiftY,
    progress,
    staticMode,
  }) {
    const dt = Math.min(0.06, (now - last) / 1000);
    last = now;
    const rush = progress < 1 ? Math.sin(Math.PI * progress) ** 3 : 0;
    // Positive travel even on deceleration. Stars wrap at the near clipping plane.
    if (!staticMode) distance += dt * (0.008 + rush * 1.9);
    streak = staticMode ? 0 : rush * 0.115;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#f4edff';
    ctx.strokeStyle = '#dbd7ff';
    ctx.lineCap = 'round';
    const exclusion =
      id === 'milkyway' || id === 'orion'
        ? 0
        : size * (id === 'saturn' ? 0.214 : id === 'blackhole' ? 0.204 : 0.425);
    for (const p of stars) {
      const z = (p.seed + distance) % 1;
      const depth = 1.32 - z * 0.95;
      const k = (1 + 0.2 * (zoom - 1)) / depth;
      const sx = originX + (p.x - originX) * k + shiftX * (0.36 + z * 2);
      const sy = originY + (p.y - originY) * k + shiftY * (0.36 + z * 2);
      if (sx < 0 || sx > width || sy < 0 || sy > height) continue;
      if (progress > 0.55 && (sx - x) ** 2 + (sy - y) ** 2 < exclusion ** 2) continue;
      if (
        satellite &&
        (sx - x - satellite[0] * 0.4325 * size) ** 2 + (sy - y + satellite[1] * 0.4325 * size) ** 2 <
          (0.057 * size) ** 2
      )
        continue;
      const strength =
        Math.min(1, z * 7, (1 - z) * 12) * (0.6 + 0.34 * Math.sin(p.seed * 66 + t * (0.53 + p.lum)));
      const pointer = staticMode ? 0 : Math.max(0, 1 - ((px - sx) ** 2 + (py - sy) ** 2) / 8300);
      const a = strength * (id === 'milkyway' ? 0.72 : 0.9);
      const r = (0.48 + p.lum * 1.23) * k;
      if (rush > 0.01) {
        const stretch = streak / depth;
        ctx.globalAlpha = clamp(strength * (0.63 + rush * 0.5));
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + (sx - originX) * stretch, sy + (sy - originY) * stretch);
        ctx.lineWidth = Math.min(1.6, r * 0.75);
        ctx.stroke();
      } else {
        ctx.globalAlpha = clamp(a + pointer);
        ctx.fillRect(sx - r * 0.5, sy - r * 0.5, r, r);
        if (pointer || p.lum > 0.84) {
          light(p.hue, sx, sy, 3 + r * 2.5 + pointer * 10, a * 0.76 + pointer * 0.86);
          const l = 6 * clamp((a - 0.34) * 3) * p.lum + pointer * 7;
          ctx.globalAlpha = clamp(a * 0.44 + pointer * 0.4);
          ctx.fillRect(sx - l, sy - 0.38, l * 2, 0.76);
          ctx.fillRect(sx - 0.38, sy - l, 0.76, l * 2);
        }
      }
    }
    if (progress < 0.94 || staticMode) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (id === 'milkyway' || id === 'orion') meteor(t);
    ctx.translate(x, y);
    if (id === 'milkyway') galaxy(size, t);
    if (id === 'blackhole') accretion(size, t);
    if (id === 'sun' || id === 'sirius') prominences(size, t, id === 'sun' ? gold : cool);
    if (id === 'orion') {
      light(ice, -size * 0.03, -size * 0.03, size * 0.098, 0.17 + 0.11 * Math.sin(1.33 * t));
      light(cool, -size * 0.075, -size * 0.035, size * 0.053, 0.17 + 0.11 * Math.cos(2.3 * t));
    }
    ctx.restore();
  }
  return {
    draw,
    resize,
    pointer(x, y) {
      px = x;
      py = y;
    },
  };
}
