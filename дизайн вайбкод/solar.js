// A tilted, perspective projection of the orbital plane. Units are visual, not astronomical.
function createOrrery({ root, names, reduced, onPick, onHome, onLimit, src }) {
  const sky = root.querySelector('#paths'),
    glCanvas = root.querySelector('#worlds');
  const g = sky.getContext('2d'),
    labels = root.querySelector('#destinations');
  const pause = root.querySelector('#freeze'),
    pace = root.querySelector('#timeScale');
  const tau = Math.PI * 2;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const radii = [0, 0.195, 0.278, 0.36, 0.455, 0.628, 0.764, 0.886, 1];
  const angles = [0, 197, 61, 314, 134, 11, 228, 101, 337];
  const sizes = [0.238, 0.05, 0.079, 0.087, 0.061, 0.151, 0.295, 0.101, 0.101];
  const markers = ['sun', ...planets].map((id, i) => {
    const label = document.createElement('button');
    label.className = 'destination';
    label.setAttribute('aria-label', names[id].name);
    label.dataset.world = id;
    label.innerHTML = '<i></i><span>' + names[id].name + '</span>';
    labels.append(label);
    const bitmap = new Image();
    bitmap.src = src('assets/thumb/' + id + '.webp');
    const body = {
      id,
      label,
      bitmap,
      r: radii[i],
      size: sizes[i],
      theta: (angles[i] * Math.PI) / 180,
      orbit: i ? 0.0042 / radii[i] ** 1.34 : 0,
      spin: 0,
      light: [-0.82, 0.66, 0.45],
      lit: 0,
    };
    label.onclick = (e) => {
      if (e.detail === 0) pick(body);
    };
    label.onfocus = () => {
      if (label.matches(':focus-visible')) hover = body;
    };
    label.onblur = () => {
      if (hover === body) hover = null;
    };
    return body;
  });
  const belt = Array.from({ length: 1700 }, () => ({
    r: 0.534 + (Math.random() + Math.random() - 1) * 0.066,
    theta: Math.random() * tau,
    size: 0.3 + Math.random() ** 4 * 1.4,
    z: (Math.random() - 0.5) * 0.018,
    tint: Math.random(),
  }));
  const stars = Array.from({ length: 1500 }, () => ({
    x: Math.random(),
    y: Math.random(),
    phase: Math.random() * tau,
    z: Math.random(),
  }));
  const contacts = new Map(),
    keys = new Set();
  const initial = { az: 0, tilt: 0, x: 0, y: 0, zoom: 1 };
  const camera = { ...initial },
    desired = { ...initial };
  let width, height, vertical, unit, ratio, rotX, rotY, tilt, azimuth, centerX, centerY, scale;
  let renderer,
    open = false,
    paused = reduced.matches,
    speed = 1,
    hover = null,
    nowTime = 0,
    orbitTime = 0;
  let moved = false,
    pressed = null,
    glide = 0,
    lastMove = 0,
    zoomAccum = 0,
    lastWheel = 0,
    freezeUntil = 0;
  let pinchTarget = null,
    pinchStart = 0,
    flow = 1;
  const skyImage = root.querySelector('.deep-sky');
  const solarSprite = document.createElement('canvas');
  markers[0].bitmap
    .decode()
    .then(() => {
      const dim = (solarSprite.width = solarSprite.height = markers[0].bitmap.naturalWidth);
      const layer = solarSprite.getContext('2d');
      layer.drawImage(markers[0].bitmap, 0, 0);
      layer.globalCompositeOperation = 'destination-in';
      const mask = layer.createRadialGradient(
        dim / 2,
        dim / 2,
        dim * 0.39,
        dim / 2,
        dim / 2,
        dim * 0.495,
      );
      mask.addColorStop(0, 'black');
      mask.addColorStop(1, 'transparent');
      layer.fillStyle = mask;
      layer.fillRect(0, 0, dim, dim);
    })
    .catch(() => {});
  let generation = 0;
  async function warmup() {
    const epoch = ++generation;
    await Sky.ready;
    if (epoch !== generation) return;
    try {
      renderer = Sky.renderer(glCanvas, true);
    } catch {
      renderer = null;
    }
    if (!renderer) return;
    // Stagger texture uploads to keep the opening flight responsive.
    const queue = [6, 5, 3, 4, 8, 2, 1, 7];
    async function next() {
      if (epoch !== generation || !queue.length) return;
      const b = markers[queue.shift()];
      try {
        if (epoch !== generation) return;
        await renderer.prepare(b.id);
      } catch {
        /* Keep the static thumbnail if a texture can't be read. */
      }
      if (queue.length) requestAnimationFrame(next);
    }
    next();
  }
  glCanvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    renderer = null;
    generation++;
  });
  glCanvas.addEventListener('webglcontextrestored', warmup);
  function resize() {
    width = root.clientWidth;
    height = root.clientHeight;
    if (!width || !height) return;
    vertical = width < height;
    const major = vertical ? height : width,
      minor = vertical ? width : height;
    unit = Math.min(major * (vertical ? 0.35 : 0.436), minor * 0.99);
    ratio = clamp((minor * (vertical ? 0.396 : 0.292)) / unit, 0.215, 0.88);
    const roll = vertical ? Math.PI * 0.5 - 0.12 : -0.102;
    rotX = Math.cos(roll);
    rotY = Math.sin(roll);
    const dpr = Math.min(Math.max(devicePixelRatio, 1.5), 2, Math.sqrt(3000000 / (width * height)));
    for (const canvas of [sky, glCanvas]) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const b of markers) {
      b.tw = b.label.lastChild.offsetWidth;
      b.th = b.label.lastChild.offsetHeight;
    }
    updateProjection();
  }
  function updateProjection() {
    tilt = clamp(ratio + camera.tilt, 0.16, 0.97);
    azimuth = camera.az;
    centerX = width * (vertical ? 0.535 : 0.49) + camera.x;
    centerY = height * (vertical ? 0.528 : 0.505) + camera.y;
    scale = unit * camera.zoom;
  }
  function project(r, a, z = 0) {
    const u = r * Math.cos(a),
      v = r * Math.sin(a);
    const depth = Math.sqrt(1 - tilt * tilt) * v;
    const k = 1 / (1 - 0.21 * depth),
      plane = v * tilt - z;
    return {
      x: centerX + (u * rotX - plane * rotY) * k * scale,
      y: centerY + (u * rotY + plane * rotX) * k * scale,
      k,
      depth,
    };
  }
  function setPause(value) {
    paused = value;
    pause.innerHTML = paused
      ? '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" style="stroke-width:3"/></svg>';
    pause.title = paused ? 'Запустить движение' : 'Остановить время';
    pause.setAttribute('aria-label', pause.title);
  }
  setPause(paused);
  reduced.addEventListener('change', () => setPause(reduced.matches));
  pause.onclick = () => setPause(!paused);
  pace.onclick = () => {
    speed = speed === 1 ? 5 : speed === 5 ? 20 : 1;
    pace.textContent = speed + '×';
    setPause(false);
  };
  function limit() {
    const padX = Math.max(width * 0.34, scale * 0.78),
      padY = Math.max(height * 0.36, scale * 0.68);
    desired.x = clamp(desired.x, -padX, padX);
    desired.y = clamp(desired.y, -padY, padY);
    onLimit(desired.zoom <= 0.57, desired.zoom >= 5);
  }
  function reset() {
    Object.assign(desired, initial);
    glide = zoomAccum = 0;
    hover = null;
    limit();
  }
  function zoom(factor, x = width * 0.5, y = height * 0.5) {
    const old = desired.zoom;
    desired.zoom = clamp(old * factor, 0.57, 5);
    const k = 1 - desired.zoom / old;
    desired.x += (x - width * (vertical ? 0.535 : 0.49) - desired.x) * k;
    desired.y += (y - height * (vertical ? 0.528 : 0.505) - desired.y) * k;
    limit();
  }
  function show() {
    open = true;
    hover = null;
    glide = 0;
    root.inert = false;
    root.setAttribute('aria-hidden', 'false');
    if (renderer === undefined) warmup();
    resize();
    limit();
    frame(0);
  }
  function hide() {
    root.inert = true;
    root.setAttribute('aria-hidden', 'true');
    contacts.clear();
    keys.clear();
    hover = null;
    open = false;
    glide = 0;
    moved = false;
    root.classList.remove('turning', 'aiming');
  }
  function pick(b) {
    if (!open || !b) return;
    onPick(b.id, { x: b.x, y: b.y, size: b.d, turn: b.spin, light: b.light.slice() });
  }
  function aim(x, y) {
    let best = null,
      nearest = Infinity;
    for (const b of markers) {
      if (!b.visible) continue;
      const d = Math.hypot(x - b.x, y - b.y);
      const rx = x - b.x,
        ry = y - b.y;
      const onRings =
        b.id === 'saturn' &&
        Math.hypot(
          0.925 * rx - 0.38 * ry,
          (0.38 * rx + 0.925 * ry) / Math.max(0.2, Math.sin(0.37 + camera.tilt * 0.5)),
        ) <
          b.d * 0.5;
      if ((onRings || d < Math.max(21, b.hit + 6)) && d < nearest) {
        best = b;
        nearest = d;
      }
      if (b.tagVisible && Math.abs(x - b.tx) < b.tw / 2 + 3 && Math.abs(y - b.ty) < b.th / 2 + 3)
        return b;
    }
    return best;
  }
  function aimAt(e) {
    const b = aim(e.clientX, e.clientY);
    if (hover !== b) {
      hover = b;
      root.classList.toggle('aiming', !!b);
    }
  }
  function pointer(e) {
    return { x: e.clientX, y: e.clientY, stamp: e.timeStamp };
  }
  function pinch() {
    const [a, b] = contacts.values();
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(b.x - a.x, b.y - a.y) };
  }
  const ui = (e) => e.target.closest('.map-footer');
  root.oncontextmenu = (e) => e.preventDefault();
  root.onpointerdown = (e) => {
    if (!open || ui(e)) return;
    root.setPointerCapture(e.pointerId);
    contacts.set(e.pointerId, pointer(e));
    if (contacts.size === 1) {
      pressed = aim(e.clientX, e.clientY);
      hover = pressed;
      moved = false;
      glide = 0;
    } else {
      moved = true;
      pressed = null;
      const pair = pinch();
      pinchTarget = aim(pair.x, pair.y);
      pinchStart = pair.d;
    }
  };
  root.onpointermove = (e) => {
    if (!open) return;
    const prev = contacts.get(e.pointerId);
    if (!prev) {
      if (!ui(e) && e.pointerType === 'mouse') aimAt(e);
      else hover = null;
      return;
    }
    const p = pointer(e);
    const dx = p.x - prev.x,
      dy = p.y - prev.y;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    moved = true;
    hover = null;
    root.classList.add('turning');
    if (contacts.size > 1) {
      const old = pinch();
      contacts.set(e.pointerId, p);
      const next = pinch();
      if (pinchTarget && next.d > pinchStart * 1.42 + 16) {
        pick(pinchTarget);
        return;
      }
      desired.x += next.x - old.x;
      desired.y += next.y - old.y;
      if (old.d > 4) zoom(next.d / old.d, next.x, next.y);
    } else {
      contacts.set(e.pointerId, p);
      if (e.shiftKey || e.buttons === 2 || e.buttons === 4 || desired.zoom > 1.48) {
        desired.x += dx;
        desired.y += dy;
        limit();
        glide = 0;
      } else {
        const amount = ((vertical ? dy : -dx) * 3.4) / unit;
        desired.az += amount;
        desired.tilt = clamp(
          desired.tilt + ((vertical ? dx : dy) * 1.1) / unit,
          0.16 - ratio,
          0.97 - ratio,
        );
        const duration = Math.max(6, p.stamp - prev.stamp);
        glide += (clamp(amount / duration, -0.005, 0.005) - glide) * (1 - Math.exp(-duration / 52));
        lastMove = p.stamp;
      }
    }
  };
  root.onpointerleave = () => {
    if (!contacts.size) {
      hover = null;
      root.classList.remove('aiming');
    }
  };
  function release(e) {
    if (!contacts.delete(e.pointerId)) return;
    if (contacts.size) return;
    if (e.timeStamp - lastMove > 90 || reduced.matches) glide = 0;
    root.classList.remove('turning');
    const dest = pressed;
    pressed = null;
    if (!moved && e.type === 'pointerup' && e.button === 0 && dest) pick(dest);
  }
  root.onpointerup = root.onpointercancel = root.onlostpointercapture = release;
  root.onwheel = (e) => {
    if (!open || ui(e)) return;
    e.preventDefault();
    if (performance.now() < freezeUntil) return;
    const motion = e.deltaY * (e.deltaMode === 1 ? 18 : 1);
    const target = aim(e.clientX, e.clientY);
    if (target && motion < 0) {
      if (target !== hover || e.timeStamp - lastWheel > 360) zoomAccum = 0;
      zoomAccum -= motion;
      lastWheel = e.timeStamp;
      hover = target;
      if (zoomAccum >= 70) {
        zoomAccum = 0;
        pick(target);
        return;
      }
    } else zoomAccum = 0;
    zoom(Math.exp(clamp(-motion * 0.0019, -0.37, 0.37)), e.clientX, e.clientY);
  };
  function key(e) {
    if (e.key === 'Escape') {
      onHome();
      return;
    }
    if (e.key === '+' || e.key === '=') zoom(1.3);
    if (e.key === '-') zoom(1 / 1.3);
    if (e.key === '0') reset();
    if (e.key === ' ' && !e.target.closest('button')) {
      e.preventDefault();
      setPause(!paused);
    }
    if (
      ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(
        e.code,
      )
    ) {
      e.preventDefault();
      keys.add(e.code);
    }
  }
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => {
    keys.clear();
    contacts.clear();
    glide = 0;
    root.classList.remove('turning');
  });
  function advance(ms) {
    const delta = ms * 0.001;
    flow += ((hover || contacts.size ? 0 : 1) - flow) * (1 - Math.exp(-ms / 90));
    if (!paused) orbitTime += delta * speed * flow;
    if (!reduced.matches) nowTime += delta;
    if (!contacts.size && Math.abs(glide) > 0.000001) {
      glide *= Math.exp(-ms / 255);
      desired.az += glide * ms;
    }
    if (keys.size) {
      const axes = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
      desired.x += axes('KeyA', 'KeyD') * ms * 0.6;
      desired.y += axes('KeyW', 'KeyS') * ms * 0.6;
      desired.az += axes('ArrowRight', 'ArrowLeft') * delta;
      desired.tilt = clamp(
        desired.tilt + axes('ArrowUp', 'ArrowDown') * delta * 0.5,
        0.16 - ratio,
        0.97 - ratio,
      );
      limit();
    }
    const ease = reduced.matches || !ms ? 1 : 1 - Math.exp(-ms / (contacts.size ? 34 : 117));
    for (const k of Object.keys(camera)) camera[k] += (desired[k] - camera[k]) * ease;
    updateProjection();
    for (const b of markers) {
      b.angle = b.theta + azimuth - orbitTime * b.orbit;
      Object.assign(b, project(b.r, b.angle));
      const d = b.size * unit * b.k;
      b.d = Math.max(b.id === 'saturn' ? 70 : b.id === 'sun' ? 82 : 23, d) * camera.zoom ** 0.74;
      b.hit = b.d * (b.id === 'saturn' ? 0.28 : 0.427);
      b.visible =
        b.x + b.hit * 1.6 > 0 &&
        b.x - b.hit * 1.6 < width &&
        b.y + b.hit * 1.6 > 0 &&
        b.y - b.hit * 1.6 < height;
      if (!paused) b.spin += delta * (Sky.spins[b.id] || 0) * Math.sqrt(speed);
      b.lit += ((hover === b ? 1 : 0) - b.lit) * ease;
      const dir = Math.atan2(centerY - b.y, centerX - b.x);
      b.light = [Math.cos(dir), -Math.sin(dir) + 0.19, 0.74 - b.depth * 0.48];
    }
  }
  function drawSpace() {
    g.clearRect(0, 0, width, height);
    const offX = camera.x * 0.06 + Math.sin(camera.az) * 16,
      offY = camera.y * 0.06 + camera.tilt * 34;
    skyImage.style.transform =
      'translate3d(' +
      offX * 0.4 +
      'px,' +
      offY * 0.4 +
      'px,0) scale(' +
      (1.12 + camera.zoom * 0.012) +
      ')';
    g.fillStyle = '#eef1ff';
    for (const s of stars) {
      const x = (s.x * width + offX * s.z + width) % width,
        y = (s.y * height + offY * s.z + height) % height;
      g.globalAlpha = (0.55 + 0.35 * Math.cos(nowTime * s.z + s.phase)) * (0.35 + 0.65 * s.z);
      const r = 0.3 + s.z ** 4 * 1.16;
      g.fillRect(x, y, r, r);
      if (s.z > 0.982) {
        g.globalAlpha *= 0.45;
        g.fillRect(x - 3, y, 8, 0.7);
        g.fillRect(x, y - 3, 0.7, 8);
      }
    }
    g.globalAlpha = 1;
    for (const b of markers.slice(1)) {
      g.lineWidth = 1 + b.lit * 0.4;
      g.strokeStyle = 'rgba(200,210,255,' + (0.225 + 0.52 * b.lit) + ')';
      g.beginPath();
      for (let i = 0; i < 210; i++) {
        const p = project(b.r, (i * tau) / 210);
        g.lineTo(p.x, p.y);
      }
      g.closePath();
      g.stroke();
      for (let i = 0; i < 12; i++) {
        g.beginPath();
        g.strokeStyle = 'rgba(205,215,255,' + (12 - i) * 0.025 + ')';
        for (let j = 0; j <= 5; j++) {
          const p = project(b.r, b.angle + (i * 5 + j) * 0.008);
          g.lineTo(p.x, p.y);
        }
        g.stroke();
      }
    }
    g.fillStyle = '#d9d0be';
    for (const rock of belt) {
      const p = project(rock.r, rock.theta + azimuth - (0.0042 * orbitTime) / rock.r ** 1.34, rock.z);
      const r = rock.size * p.k * Math.min(camera.zoom, 2);
      g.globalAlpha = 0.12 + 0.6 * rock.tint;
      g.fillRect(p.x, p.y, r, r);
    }
    g.globalAlpha = 1;
    const sun = markers[0],
      r = sun.d * (1.63 + 0.036 * Math.cos(nowTime * 1.2));
    const halo = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, r);
    halo.addColorStop(0, '#fff3ab');
    halo.addColorStop(0.24, '#ff9c36c4');
    halo.addColorStop(0.39, '#f58d322e');
    halo.addColorStop(1, '#ef721500');
    g.fillStyle = halo;
    g.fillRect(sun.x - r, sun.y - r, r * 2, r * 2);
  }
  function drawWorlds() {
    if (renderer) renderer.begin();
    const order = markers.filter((b) => b.visible).sort((a, b) => a.depth - b.depth);
    for (const b of order) {
      const size = b.d * (1 + 0.075 * b.lit);
      if (b.lit > 0.02) {
        const r = b.hit + 10 + 5 * b.lit;
        g.strokeStyle = 'rgba(231,229,255,' + b.lit + ')';
        g.lineWidth = 1.4;
        for (let i = 0; i < 4; i++) {
          const a = (i * tau) / 4 + nowTime * 0.09;
          g.beginPath();
          g.arc(b.x, b.y, r, a + 0.43, a + 1.14);
          g.stroke();
        }
      }
      const box = [(b.x / width) * 2 - 1, 1 - (2 * b.y) / height, size / width, size / height];
      if (renderer?.draw(b.spin, camera.tilt * 0.5, nowTime, b.id, box, b.light)) continue;
      if (!b.bitmap.naturalWidth) continue;
      g.save();
      g.drawImage(b.id === 'sun' ? solarSprite : b.bitmap, b.x - size / 2, b.y - size / 2, size, size);
      g.restore();
    }
  }
  function caption() {
    const obstacles = [];
    const visible = markers.filter((b) => b.visible);
    for (const b of markers) {
      b.label.hidden = !b.visible;
      if (!b.visible) continue;
      b.label.style.transform = 'translate3d(' + b.x + 'px,' + b.y + 'px,0)';
      b.label.classList.toggle('lit', b === hover);
      b.label.style.setProperty('--hit', Math.max(34, b.hit * 2) + 'px');
      obstacles.push([b.x, b.y, b.hit * 0.82, b.hit * 0.82]);
    }
    const order = visible.sort((a, b) => (b === hover) - (a === hover) || b.d - a.d);
    for (const b of order) {
      const gap = b.hit + 12 + b.th / 2;
      const a = b.tw / 2 + 4,
        c = b.th / 2 + 3;
      const choices = [
        [0, gap],
        [0, -gap],
        [gap + a - 8, 0],
        [-gap - a + 8, 0],
      ];
      b.tagVisible = false;
      for (const [u, v] of choices) {
        const tx = b.x + u,
          ty = b.y + v;
        if (tx < a || tx > width - a || ty < 67 || ty > height * 0.9) continue;
        if (obstacles.some(([x, y, w, h]) => Math.abs(x - tx) < w + a && Math.abs(y - ty) < h + c))
          continue;
        b.tx = tx;
        b.ty = ty;
        b.tagVisible = true;
        obstacles.push([tx, ty, a, c]);
        b.label.lastChild.style.translate = u + 'px ' + v + 'px';
        break;
      }
      b.label.lastChild.style.opacity = b.tagVisible ? '1' : '0';
    }
  }
  function frame(ms) {
    if (!open) return;
    advance(ms);
    drawSpace();
    drawWorlds();
    caption();
  }
  return {
    show,
    hide,
    frame,
    resize,
    zoom,
    reset,
    key,
    get open() {
      return open;
    },
    location(id) {
      return markers.find((b) => b.id === id);
    },
    lockWheel() {
      freezeUntil = performance.now() + 400;
    },
  };
}
