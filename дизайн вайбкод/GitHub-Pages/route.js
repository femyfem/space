// An endless filmstrip. Coordinates count destinations rather than pixels, including on resize.
function createRoute(track, order, image, reduced, navigate, stop) {
  const count = order.length;
  const wrap = (n) => ((n % count) + count) % count;
  const gap = (n, from) => wrap(n - from + count / 2) - count / 2;
  const spans = {
    sun: 1.18,
    earth: 1,
    moon: 0.68,
    mars: 0.79,
    mercury: 0.64,
    venus: 0.93,
    saturn: 1.48,
    jupiter: 1.1,
    uranus: 0.89,
    neptune: 0.89,
    sirius: 1.05,
    blackhole: 1.42,
    milkyway: 1.42,
    orion: 1.36,
  };
  const nodes = order.map((o, i) => {
    const node = document.createElement('button');
    node.className = 'stop';
    node.dataset.place = o.id;
    node.style.setProperty('--accent', o.glow);
    node.style.setProperty('--size', spans[o.id]);
    const label = o.id === 'orion' ? 'Орион' : o.name;
    node.innerHTML =
      '<span class="orb">' + image(o.id) + '</span><span class="caption">' + label + '</span>';
    node.setAttribute('aria-label', o.name);
    node.tabIndex = -1;
    node.onclick = (e) => {
      if (e.detail === 0) select(i);
    };
    track.append(node);
    return node;
  });
  let current = 0,
    position = 0,
    goal = 0,
    drag = null,
    step,
    width,
    inertia = 0,
    wheelDelay,
    raf = 0,
    last = 0;
  function place() {
    const center = width / 2;
    nodes.forEach((node, i) => {
      const d = gap(i, position),
        dist = Math.abs(d);
      const x = d * step + Math.tanh(d * 2) * Math.min(14, step * 0.11);
      const k = Math.exp(-dist * dist * 3.7);
      const fade = Math.max(0, Math.min(1, (center - Math.abs(x) + step * 0.5) / (step * 0.68)));
      const show = fade > 0.02;
      if (node.hidden !== !show) node.hidden = !show;
      if (!show) return;
      node.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
      node.style.opacity = fade.toFixed(3);
      node.style.setProperty('--near', k.toFixed(3));
      node.classList.toggle('chosen', dist < 0.5);
    });
  }
  function measure() {
    width = track.clientWidth;
    const desired = width < 450 ? 83 : width < 860 ? 102 : 118;
    const slots = Math.min(11, Math.max(3, Math.floor((width / desired - 1) / 2) * 2 + 1));
    step = (width - 12) / slots;
    track.style.setProperty('--step', step + 'px');
    place();
  }
  function tick(time) {
    raf = 0;
    const dt = Math.min(45, time - last);
    last = time;
    position += (goal - position) * (1 - Math.exp(-dt / (drag ? 30 : 94)));
    if (Math.abs(goal - position) < 0.0008 || reduced.matches) position = goal;
    place();
    if (position !== goal) raf = requestAnimationFrame(tick);
  }
  function animate() {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }
  function sync(id) {
    clearTimeout(wheelDelay);
    current = order.findIndex((o) => o.id === id);
    nodes.forEach((node, i) => {
      node.setAttribute('aria-current', i === current);
      node.tabIndex = i === current ? 0 : -1;
    });
    if (!drag) goal = position + gap(current, position);
    animate();
  }
  function select(i) {
    const index = wrap(Math.round(i));
    goal = position + gap(index, position);
    animate();
    if (current !== index) navigate(order[index].id);
  }
  function advance(direction) {
    stop();
    select(current + direction);
  }
  function down(e) {
    if (e.button !== 0 || drag) return;
    clearTimeout(wheelDelay);
    stop();
    inertia = 0;
    drag = {
      id: e.pointerId,
      downX: e.clientX,
      from: position,
      x: e.clientX,
      stamp: e.timeStamp,
      scroll: false,
      place: e.target.closest('.stop')?.dataset.place,
    };
    track.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const delta = e.clientX - drag.downX;
    if (!drag.scroll && Math.abs(delta) < 5) return;
    track.classList.add('moving');
    drag.scroll = true;
    const dt = Math.max(5, e.timeStamp - drag.stamp);
    const v = (drag.x - e.clientX) / step / dt;
    inertia += (v - inertia) * (1 - Math.exp(-dt / 52));
    goal = drag.from - delta / step;
    drag.x = e.clientX;
    drag.stamp = e.timeStamp;
    animate();
  }
  function up(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const gesture = drag;
    drag = null;
    track.classList.remove('moving');
    if (e.type === 'pointercancel') select(current);
    else if (gesture.scroll) {
      const coast = e.timeStamp - gesture.stamp < 80 ? Math.min(2.1, Math.max(-2.1, inertia * 99)) : 0;
      select(goal + coast);
    } else if (gesture.place) select(order.findIndex((o) => o.id === gesture.place));
    else select(position + (e.clientX - track.getBoundingClientRect().left - width / 2) / step);
  }
  track.onpointerdown = down;
  track.onpointermove = move;
  track.onpointerup = track.onlostpointercapture = track.onpointercancel = up;
  track.onwheel = (e) => {
    e.preventDefault();
    if (drag) return;
    stop();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    goal += Math.min(1, Math.max(-1, delta / (e.deltaMode ? 3 : 100)));
    animate();
    clearTimeout(wheelDelay);
    wheelDelay = setTimeout(() => select(goal), 135);
  };
  measure();
  return { measure, sync, advance };
}
