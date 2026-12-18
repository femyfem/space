'use strict';
const $ = (selector) => document.querySelector(selector);
const asset = (path) => window.ORBITA_FILES?.[path] || path;
const paths = {
  full: 'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
  exit: 'M4 8h4V4m12 4h-4V4M4 16h4v4m12-4h-4v4',
  plus: 'M5 12h14m-7-7v14',
  minus: 'M5 12h14',
  close: 'M5 5l14 14M5 19 19 5',
  main: 'M3 12h18m-7-7 7 7-7 7',
  next: 'M9 5l7 7-7 7',
  prev: 'M15 5l-7 7 7 7',
  back: 'M21 12H3m7 7-7-7 7-7',
  menu: 'M3 8h18M3 16h18',
  save: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4.6L5 21V4a1 1 0 0 1 1-1Z',
  target:
    'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 1v4m0 14v4M1 12h4m14 0h4M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z',
  galaxy:
    'M12 12c.7-1.7 3.3-1.2 3.5.6.3 2.7-3.2 4.4-5.9 3.1C4.8 13.4 5.3 6 11 3.8c4-1.6 8.4.2 10.4 3.7M12 12c-.7 1.7-3.3 1.2-3.5-.6-.3-2.7 3.2-4.4 5.9-3.1C19.2 10.6 18.7 18 13 20.2c-4 1.6-8.4-.2-10.4-3.7',
  globe:
    'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18m-9-9c-5.5 4.6-5.5 13.4 0 18 5.5-4.6 5.5-13.4 0-18Z',
  solar:
    'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  eclipse: 'M5 13a7 7 0 0 1 13-4M6 16a7 7 0 0 0 13-5M1 15l22-6',
  moon: 'M19 17A9 9 0 0 1 9 3.5 9 9 0 1 0 19 17Z',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  orbit: 'M3 12c0-5 18-5 18 0 0 2.8-6 3.8-12 3m3 3-3-3 3-3M5 7a9 9 0 1 1 0 10',
  outside: 'M5 19 19 5M6 5h13v13',
  drag: 'M2 12h20M6 8l-4 4 4 4m12-8 4 4-4 4M12 4v2m0 12v2',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-9v.5',
};
const icon = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
function symbol(id) {
  if (planets.includes(id)) return icon('globe');
  if (id === 'moon') return icon('moon');
  if (id === 'sun' || id === 'sirius') return icon('solar');
  return icon(id === 'blackhole' ? 'eclipse' : 'galaxy');
}
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
const atlas = $('#atlas'),
  panel = $('#panel'),
  track = $('#track'),
  art = $('#art'),
  intro = $('#intro'),
  globe = $('#globe'),
  space = $('#space');
const mobile = matchMedia('(orientation:portrait)');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
let active,
  render,
  live = false,
  transition = 0,
  saved = new Set(),
  markers = [],
  selectedPanel = '';
try {
  saved = new Set(JSON.parse(localStorage.getItem('orbita-saved') || '[]'));
} catch {}
function thumb(id) {
  const src = asset('assets/thumb/' + (id === 'sirius' ? 'sun' : id) + '.webp');
  return `<img alt="" draggable="false" class="${id === 'sirius' ? 'blue' : ''}" src="${src}">`;
}
function tile(o) {
  return `<button class="tile" data-go="${o.id}" style="--glow:${o.glow}"><span class="thumb">${thumb(o.id)}</span><span><strong>${o.name}</strong><small>${o.type}</small></span></button>`;
}
const itinerary = [
  'milkyway',
  'sun',
  'mercury',
  'venus',
  'earth',
  'moon',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'orion',
  'sirius',
  'blackhole',
].map((id) => byId[id]);
const route = createRoute(track, itinerary, thumb, reduced, (id) => go(id), stopTour);
$('#prev').onclick = () => route.advance(-1);
$('#next').onclick = () => route.advance(1);
const mapRoot = $('#orrery');
let wheelHold = 0;
const system = createOrrery({
  root: mapRoot,
  names: byId,
  reduced,
  src: asset,
  onLimit(min, max) {
    $('#minus').disabled = min;
    $('#plus').disabled = max;
  },
  onPick(id, start) {
    wheelHold = performance.now() + 780;
    go(id, false, false, start);
  },
  onHome() {
    go('milkyway');
  },
});
const viewSwitch = [$('#space'), intro, $('#deck'), $('#pullout')];
function showSystem() {
  if (panel.open) panel.close();
  stopTour();
  if (system.open) {
    system.reset();
    return;
  }
  const origin = art.getBoundingClientRect();
  atlas.classList.remove('focus', 'adjusting');
  atlas.classList.add('in-system');
  viewSwitch.forEach((node) => (node.inert = true));
  system.show();
  system.lockWheel();
  const body = system.location(active.id);
  if (!reduced.matches) {
    const k = body?.visible ? Math.min(5, origin.width / body.d) : 0.55;
    const offset = body?.visible
      ? 'translate(' +
        (origin.x + origin.width / 2 - body.x) +
        'px,' +
        (origin.y + origin.height / 2 - body.y) +
        'px) '
      : '';
    mapRoot.style.transformOrigin = body?.visible ? body.x + 'px ' + body.y + 'px' : '50% 50%';
    mapRoot.animate(
      [
        { transform: offset + 'scale(' + k + ')', opacity: 0.15 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 1150, easing: 'cubic-bezier(.18,.74,.2,1)' },
    );
  }
  chime(196);
  document.title = 'ORBITA — Солнечная система';
}
function hideSystem() {
  system.hide();
  mapRoot.getAnimations().forEach((a) => a.cancel());
  atlas.classList.remove('in-system');
  viewSwitch.forEach((node) => (node.inert = false));
}
function saveButton(id) {
  const on = saved.has(id),
    label = on ? 'Убрать из избранного' : 'Добавить в избранное';
  return `<button title="${label}" aria-label="${label}" aria-pressed="${on}" data-save="${id}" class="circle ${on ? 'saved' : ''}">${icon('save')}</button>`;
}
function toggleSave(id) {
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  try {
    localStorage.setItem('orbita-saved', JSON.stringify([...saved]));
  } catch {}
  document.querySelectorAll('[data-save="' + id + '"]').forEach((button) => {
    const focused = button === document.activeElement;
    const parent = button.parentNode;
    button.outerHTML = saveButton(id);
    if (focused) parent.querySelector('[data-save]').focus({ preventScroll: true });
  });
  if (selectedPanel === 'saved') catalogList();
  if (saved.has(id) && !reduced.matches)
    document
      .querySelectorAll('[data-save="' + id + '"] svg')
      .forEach((el) =>
        el.animate(
          [
            { transform: 'scale(.65)' },
            { transform: 'scale(1.27) rotate(-8deg)' },
            { transform: 'none' },
          ],
          { duration: 420, easing: 'cubic-bezier(.2,.75,.25,1)' },
        ),
      );
  chime(saved.has(id) ? 660 : 330);
}
const annotations = {
  milkyway: [
    [0, 0, 'Стрелец A*', 'north', 'blackhole'],
    [-0.175, 0.183, 'Солнечная система', '', ':solar'],
    [0.19, -0.166, 'Туманность Ориона', 'west', 'orion'],
  ],
  sun: [
    [
      -0.295,
      -0.29,
      'Протуберанец',
      'west',
      'Удерживаемая магнитным полем плазма поднимается над краем Солнца. Такие дуги могут протянуться на сотни тысяч километров.',
    ],
    [
      0.17,
      -0.115,
      'Солнечное пятно',
      '',
      'В этом месте сильное магнитное поле мешает горячей плазме подниматься. Участок остывает и выглядит темнее окружающей поверхности.',
    ],
  ],
  sirius: [
    [
      0,
      -0.235,
      'Сириус A',
      'west',
      'Самая яркая звезда ночного неба. Её свет проходит путь до нас примерно за восемь с половиной лет.',
    ],
    [
      0.36,
      0.29,
      'Сириус B',
      'west',
      'Белый карлик размером с Землю, но по массе близкий к Солнцу. Размеры и расстояния на этой иллюстрации условны.',
    ],
  ],
  blackhole: [
    [
      -0.135,
      -0.122,
      'Тень',
      'west',
      'Тёмная область возникает там, где гравитация не даёт свету достичь наблюдателя. Из-за искривления света видимая тень шире горизонта событий.',
    ],
    [
      0.196,
      -0.04,
      'Горячий газ',
      'north',
      'Газ разогревается и излучает свет, пока движется вокруг чёрной дыры. Здесь поток показан ярче, чем у относительно спокойного Стрельца A*.',
    ],
  ],
  orion: [
    [
      -0.03,
      -0.033,
      'Трапеция Ориона',
      'north',
      'Группа молодых массивных звёзд освещает окружающий газ. Четыре самые заметные звезды образуют фигуру, давшую скоплению имя.',
    ],
  ],
};
function makePins() {
  $('#markers').replaceChildren();
  markers = (annotations[active.id] || []).map(([x, y, label, side, dest]) => {
    const el = document.createElement('button');
    el.className = 'pin ' + side;
    el.innerHTML = '<b></b><span class="tag">' + label + '</span>';
    el.onclick = () => {
      if (byId[dest]) go(dest);
      else if (dest === ':solar') openPanel('solar');
      else openPanel('note', { label, body: dest });
    };
    $('#markers').append(el);
    return { el, x, y };
  });
}
const moon = document.createElement('button');
moon.id = 'satellite';
moon.hidden = true;
moon.title = 'Подлететь к Луне';
moon.innerHTML = thumb('moon') + '<span>Луна</span>';
$('#camera').append(moon);
let lunarAngle = 0;
moon.onclick = () => {
  const b = moon.getBoundingClientRect();
  go('moon', false, false, {
    x: b.x + b.width / 2,
    y: b.y + b.height / 2,
    size: b.width,
    turn: 0,
    light: [-0.82, 0.66, 0.45],
  });
};
function positionMoon(dt) {
  if (active.id !== 'earth') return;
  if (!reduced.matches && !moon.matches(':hover,:focus-visible')) lunarAngle -= dt * 0.000127;
  const a = Math.cos(lunarAngle),
    b = Math.sin(lunarAngle);
  const size = artWidth * (0.119 + b * 0.02);
  const small = mobile.matches && w < 600;
  const x = a * (small ? 0.526 : 0.602) + b * (small ? 0.11 : 0.058),
    y = -a * (small ? 0.32 : 0.194) + b * 0.18,
    z = b * 0.603;
  moon.style.width = size + 'px';
  moon.style.translate = x * artWidth + 'px ' + y * artWidth + 'px';
  moon.style.zIndex = b > 0 ? 1 : -1;
  moon.classList.toggle('transit', Math.hypot(x, y) < 0.49);
  moon.inert = b < 0 && Math.hypot(x, y) < 0.45;
  return [x / 0.4325, -y / 0.4325, z / 0.4325];
}
let artWidth, artHeight, cx, cy, w, h;
const target = { zoom: 1, x: 0, y: 0, turn: 0, pitch: 0, focus: 0 },
  view = { ...target };
let mx = 0,
  my = 0,
  dx = 0,
  dy = 0,
  velocity = 0,
  drift = 0;
function measure() {
  w = atlas.clientWidth;
  h = atlas.clientHeight;
  artWidth = art.offsetWidth;
  artHeight = art.offsetHeight;
  cx = $('#camera').offsetLeft;
  cy = $('#camera').offsetTop;
  const resolution = Math.min(1440, Math.round(artWidth * Math.min(2, devicePixelRatio * 1.32)));
  if (Sky.settings[active.id] && globe.width !== resolution) globe.width = globe.height = resolution;
  particles.resize(w, h);
  needsPaint = true;
  positionScene();
}
function positionScene() {
  const x = view.x + view.focus * (w * 0.5 - cx),
    y = view.y + view.focus * (h * 0.5 - cy);
  const zoom =
    view.zoom * (active.id === 'milkyway' ? 1 + drift * 0.025 : 1 + drift * 0.008) * (1 + tourZoom);
  $('#camera').style.transform = `translate3d(${x + dx}px,${y + dy}px,0) scale(${zoom})`;
  for (const { el, x: u, y: v } of markers) {
    let px = cx + x + dx + u * artWidth * zoom,
      py = cy + y + dy + v * artHeight * zoom;
    if (mobile.matches && active.id === 'milkyway' && u > 0) {
      py = cy + y + dy - h * 0.095 * zoom;
      px = Math.min(w - 38, px);
    }
    el.style.translate = px + 'px ' + py + 'px';
  }
  return { x: cx + x + dx, y: cy + y + dy, size: artWidth * zoom, zoom };
}
function reset(instant = false) {
  Object.assign(target, { zoom: 1, x: 0, y: 0, turn: 0, pitch: 0, focus: 0 });
  if (instant) Object.assign(view, target);
  velocity = 0;
  updateFocus();
}
function updateFocus() {
  target.focus = target.zoom > 1.35 ? 1 : 0;
  atlas.classList.toggle(
    'focus',
    !!target.focus || Math.abs(target.x) > w * 0.12 || Math.abs(target.y) > h * 0.12,
  );
  atlas.classList.toggle(
    'adjusting',
    target.zoom > 1.1 || Math.abs(target.x) > 18 || Math.abs(target.y) > 18,
  );
  $('#minus').disabled = target.zoom <= 0.72;
  $('#plus').disabled = target.zoom >= 3;
}
function zoomBy(n) {
  stopTour();
  if (system.open) {
    system.zoom(n);
    return;
  }
  if ((system.location(active.id) || active.id === 'moon') && target.zoom * n < 0.815 && n < 1) {
    if (press.size) {
      press.clear();
      space.classList.remove('drag');
    }
    showSystem();
    return;
  }
  target.zoom = Math.min(3, Math.max(0.72, target.zoom * n));
  if (target.zoom <= 1) target.x = target.y = 0;
  updateFocus();
}
$('#reset').onclick = $('#leave').onclick = () => {
  stopTour();
  if (system.open) {
    system.reset();
    return;
  }
  reset();
};
$('#plus').onclick = () => zoomBy(1.28);
$('#minus').onclick = () => zoomBy(1 / 1.28);
space.onwheel = (e) => {
  e.preventDefault();
  if (performance.now() < wheelHold) return;
  if (active.id === 'milkyway' && e.deltaY < 0) {
    const gate = markers[1].el.getBoundingClientRect();
    if (Math.hypot(e.clientX - gate.left - 23, e.clientY - gate.top - 23) < 90) {
      showSystem();
      return;
    }
  }
  zoomBy(Math.exp(-Math.sign(e.deltaY) * Math.min(0.22, Math.abs(e.deltaY) * 0.0022)));
};
let press = new Map(),
  dragged = false;
function distance() {
  let [a, b] = press.values();
  return Math.hypot(b.x - a.x, b.y - a.y);
}
space.onpointerdown = (e) => {
  if (e.button !== 0 || e.target.closest('button')) return;
  stopTour();
  space.setPointerCapture(e.pointerId);
  press.set(e.pointerId, { x: e.clientX, y: e.clientY, time: e.timeStamp });
  velocity = 0;
  dragged = false;
  space.classList.add('drag');
};
space.onpointermove = (e) => {
  if (!press.has(e.pointerId)) return;
  let p = press.get(e.pointerId),
    a = e.clientX - p.x,
    b = e.clientY - p.y;
  const stepTime = Math.max(4, e.timeStamp - p.time);
  p.time = e.timeStamp;
  if (press.size > 1) {
    const d = distance();
    p.x = e.clientX;
    p.y = e.clientY;
    if (d > 0) zoomBy(distance() / d);
    dragged = true;
    return;
  }
  if (!dragged && Math.hypot(a, b) < 3) return;
  dragged = true;
  p.x = e.clientX;
  p.y = e.clientY;
  if (live) {
    const turn = -a / (artWidth * view.zoom * (active.id === 'saturn' ? 1.38 : 2));
    velocity +=
      (Math.max(-0.018, Math.min(0.018, (turn * 16.667) / stepTime)) - velocity) *
      (1 - Math.exp(-stepTime / 34));
    target.turn += turn;
    target.pitch = Math.min(1.23, Math.max(-1.65, target.pitch + (b / (artHeight * view.zoom)) * 3));
  } else {
    let limitX = w * 0.36,
      limitY = h * 0.32;
    target.x = Math.max(-limitX, Math.min(limitX, target.x + a));
    target.y = Math.max(-limitY, Math.min(limitY, target.y + b));
    updateFocus();
  }
};
space.onlostpointercapture = (e) => {
  if (e.timeStamp - press.get(e.pointerId)?.time > 90) velocity = 0;
  press.delete(e.pointerId);
  if (!press.size) space.classList.remove('drag');
};
space.ondblclick = (e) => {
  if (!e.target.closest('button')) target.zoom > 1 ? reset() : zoomBy(1.65);
};
window.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && !reduced.matches) {
    mx = 18 * (0.5 - e.clientX / w);
    my = 15 * (0.5 - e.clientY / h);
    particles.pointer(e.clientX, e.clientY);
  }
});
document.documentElement.addEventListener('pointerleave', () => {
  mx = my = 0;
  particles.pointer(-1000, -1000);
});
function leaveScene() {
  // Keep the departing frame visible during the first part of the flight.
  const box = art.getBoundingClientRect();
  const layer = document.createElement('div');
  const image = live ? document.createElement('canvas') : art.firstElementChild.cloneNode();
  if (live) {
    image.width = image.height = Math.min(900, globe.width);
    render.draw(view.turn, view.pitch, sceneAge);
    image.getContext('2d').drawImage(globe, 0, 0, image.width, image.height);
  } else {
    const style = getComputedStyle(art.firstElementChild);
    image.style.filter = style.filter;
    image.style.maskImage = style.maskImage;
    image.className = '';
  }
  layer.style.cssText =
    'position:absolute;inset:0;pointer-events:none;transform-origin:var(--cx) var(--cy)';
  Object.assign(image.style, {
    position: 'absolute',
    left: box.left + 'px',
    top: box.top + 'px',
    width: box.width + 'px',
    height: box.height + 'px',
  });
  if (active.id === 'milkyway') {
    image.style.maskImage = getComputedStyle(art).maskImage;
    image.style.maskComposite = 'intersect';
  }
  layer.append(image);
  $('#flight').before(layer);
  space.querySelector('.departure')?.remove();
  layer.className = 'departure';
  const exit = layer.animate(
    [
      { opacity: 1, transform: 'scale(1)' },
      { opacity: 0, transform: 'scale(2.05)' },
    ],
    { duration: 550, easing: 'cubic-bezier(.52,0,.55,1)', fill: 'forwards' },
  );
  exit.onfinish = () => layer.remove();
}
let arrival = null;
function go(id, first = false, automatic = false, start = null) {
  const fromMap = system.open;
  if (fromMap) {
    if (!start) {
      const body = system.location(id);
      if (body?.visible)
        start = { x: body.x, y: body.y, size: body.d, turn: body.spin, light: body.light.slice() };
    }
    hideSystem();
  }
  if (!automatic) stopTour();
  if (panel.open) panel.close();
  if (!first && !fromMap && active.id !== id && !reduced.matches) leaveScene();
  reset(first || fromMap || active.id !== id);
  if (!first && !fromMap && active.id === id) {
    revealTile();
    return;
  }
  const o = (active = byId[id]);
  moon.hidden = id !== 'earth';
  lunarAngle = 3.42;
  arrival = reduced.matches ? null : start;
  if (start) target.turn = view.turn = start.turn % 1;
  tourZoom = 0;
  sceneAge = 0;
  $('#flight')
    .getAnimations()
    .forEach((animation) => animation.cancel());
  $('#markers')
    .getAnimations()
    .forEach((animation) => animation.cancel());
  const token = ++transition;
  live = false;
  globe.classList.remove('ready');
  atlas.dataset.current = id;
  atlas.classList.toggle('local', !!system.location(id) || id === 'moon');
  atlas.style.setProperty('--glow', o.glow);
  document.title = 'ORBITA — ' + o.name;
  const sphere = !!Sky.settings[id];
  const src = asset('assets/' + (id === 'sirius' ? 'sun' : id) + '.webp');
  art.innerHTML = sphere
    ? thumb(id)
    : `<img alt="" draggable="false" src="${src}" class="${id === 'sirius' ? 'blue' : ''}">`;
  if (id === 'sirius')
    art.insertAdjacentHTML(
      'beforeend',
      `<img class="companion blue" alt="" src="${asset('assets/thumb/sun.webp')}">`,
    );
  art.firstElementChild.classList.add('art-img');
  if (!sphere && id !== 'milkyway' && !art.firstElementChild.complete) {
    const fullImage = art.firstElementChild;
    const placeholder = document.createElement('img');
    placeholder.alt = '';
    placeholder.className = fullImage.className;
    placeholder.src = asset('assets/thumb/' + (id === 'sirius' ? 'sun' : id) + '.webp');
    fullImage.after(placeholder);
    fullImage
      .decode()
      .then(() => {
        if (token !== transition) return;
        if (reduced.matches) placeholder.remove();
        else
          placeholder.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 240,
            fill: 'forwards',
          }).onfinish = () => placeholder.remove();
      })
      .catch(() => {});
  }
  art.style.visibility = 'visible';
  $('#hint').innerHTML = '';
  if (sphere) loadGlobe(id, token);
  intro.innerHTML = `<div class="copy">
    <div class="eyebrow">${symbol(id)}${o.label}</div>
    <h1 class="${o.name.length > 12 || id === 'blackhole' ? 'long' : ''}">${o.name.replace('Млечный Путь', 'Млечный <br>Пу<span>ть</span>')}</h1>
    <p>${o.description}</p>
    <div class="actions">${
      id === 'milkyway'
        ? `<button class="primary" data-panel="solar">Начать полёт ${icon('main')}</button>
      <button class="circle" data-panel="info" title="О галактике" aria-label="О галактике">${icon('info')}</button>`
        : `<button class="primary" data-panel="info">Исследовать ${icon('main')}</button>`
    }${saveButton(id)}</div>
    </div>`;
  makePins();
  measure();
  revealTile();
  if (start && !reduced.matches) {
    flightStart = -2000;
    const scale = start.size / artWidth;
    const transform =
      'translate3d(' + (start.x - cx) + 'px,' + (start.y - cy) + 'px,0) scale(' + scale + ')';
    $('#flight').animate([{ transform }, { transform: 'none' }], {
      duration: 1180,
      easing: 'cubic-bezier(.25,.04,.14,1)',
    });
    $('#backdrop').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 880 });
    $('#stars').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 880 });
  } else if (!first && !reduced.matches) {
    flightStart = performance.now();
    $('#flight').animate(
      [
        { opacity: 0, transform: 'scale(.29)' },
        { opacity: 0.95, transform: 'scale(.94)', offset: 0.76 },
        { opacity: 1, transform: 'scale(1)' },
      ],
      { duration: 1060, delay: 240, fill: 'backwards', easing: 'cubic-bezier(.18,.55,.23,1)' },
    );
  }
  if (!reduced.matches) {
    markers.forEach(({ el }, i) =>
      el.animate(
        [
          { opacity: 0, scale: 0.87 },
          { opacity: 1, scale: 1 },
        ],
        {
          duration: 490,
          delay: (first ? 430 : 705) + i * 85,
          easing: 'cubic-bezier(.17,.8,.22,1)',
          fill: 'backwards',
        },
      ),
    );
    if (first)
      $('#flight').animate(
        [
          { opacity: 0.35, transform: 'scale(1.15)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 1650, easing: 'cubic-bezier(.16,.75,.14,1)' },
      );
  }
  if (!first) chime(220 + objects.indexOf(o) * 22);
}
function revealTile() {
  route.sync(active.id);
}
async function loadGlobe(id, token) {
  try {
    await Sky.ready;
    if (transition !== token) return;
    if (!render) render = Sky.renderer(globe);
    if (!render) return;
    await render.select(id);
    if (transition !== token) return;
    render.draw(view.turn, view.pitch, sceneAge, undefined, undefined, arrival?.light, positionMoon(0));
    globe.classList.add('ready');
    if (reduced.matches) art.style.visibility = 'hidden';
    else {
      globe.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240 }).onfinish = () => {
        if (transition === token && live) art.style.visibility = 'hidden';
      };
    }
    live = true;
    $('#hint').innerHTML = icon('orbit') + 'Потяните, чтобы вращать';
  } catch {
    if (transition === token) live = false;
  }
}
globe.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  render = null;
  live = false;
  art.style.visibility = 'visible';
  globe.classList.remove('ready');
  $('#hint').innerHTML = '';
});
globe.addEventListener('webglcontextrestored', () => {
  if (Sky.settings[active.id]) loadGlobe(active.id, transition);
});

const particles = createSkyMotion($('#stars'));
const tour = $('#tour'),
  meter = $('#elapsed');
const tourDuration = 9500;
let touring = false,
  tourTime = 0,
  tourZoom = 0;
function setTour(on) {
  if (on === touring) return;
  touring = on;
  tourTime = 0;
  meter.style.strokeDashoffset = '100';
  tour.setAttribute('aria-pressed', on);
  tour.title = on ? 'Остановить автополёт' : 'Начать автополёт';
  tour.querySelector('span').textContent = on ? 'Остановить' : 'Автополёт';
  if (on) nextStop();
}
function nextStop() {
  tourTime = 0;
  go(itinerary[(itinerary.indexOf(active) + 1) % itinerary.length].id, false, true);
}
tour.onclick = () => setTour(!touring);
function stopTour() {
  setTour(false);
}
track.addEventListener('pointerdown', stopTour);
document.addEventListener('visibilitychange', () => {
  last = performance.now();
});

let last = 0,
  elapsed = 0,
  lastPaint = 0,
  flightStart = -2000,
  needsPaint = true;
let sceneAge = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(64, now - last));
  const step = dt / 16.667;
  last = now;
  if (panel.open || document.hidden) return;
  if (system.open) {
    system.frame(dt);
    return;
  }
  if (touring) {
    tourTime += dt;
    if (tourTime >= tourDuration) nextStop();
    meter.style.strokeDashoffset = 100 - (100 * tourTime) / tourDuration;
  }
  const still = reduced.matches;
  if (!still) {
    elapsed += dt * 0.001;
    sceneAge += dt * 0.001;
  }
  drift = still ? 0 : Math.sin(elapsed * 0.255);
  const ease = still ? 1 : 1 - Math.exp(-dt / (press.size ? 42 : 102));
  const follow = still ? 1 : 1 - Math.exp(-dt / 185);
  const dolly = touring && !still ? 0.062 * Math.sin((Math.PI * tourTime) / tourDuration) ** 2 : 0;
  tourZoom += (dolly - tourZoom) * follow;
  dx += ((still ? 0 : mx) - dx) * follow;
  dy += ((still ? 0 : my) - dy) * follow;
  if (live && !press.size && !still) {
    target.turn += ((Sky.spins[active.id] || 0.014) / 60 + velocity) * step;
    velocity *= Math.exp(-dt / 210);
  }
  let moving = false;
  for (const k in target) {
    if (Math.abs(target[k] - view[k]) > 0.00001) moving = true;
    view[k] += (target[k] - view[k]) * ease;
  }
  if (still && !moving && !needsPaint) return;
  const progress = still ? 1 : Math.max(0, Math.min(1, (now - flightStart) / 1050));
  const pose = positionScene();
  const satellite = positionMoon(dt);
  if (live) {
    let light;
    if (arrival && sceneAge < 1.4) {
      const f = 0.5 - 0.5 * Math.cos((sceneAge / 1.4) * Math.PI);
      light = arrival.light.map((v, i) => v * (1 - f) + [-0.82, 0.66, 0.45][i] * f);
    }
    render.draw(view.turn, view.pitch, sceneAge, undefined, undefined, light, satellite);
  }
  // Draw at the refresh rate during motion, with a lower cap for slow ambient drift.
  if (
    still ||
    moving ||
    progress < 1 ||
    now - lastPaint >= 15 ||
    needsPaint ||
    Math.abs(mx - dx) + Math.abs(my - dy) > 0.1
  ) {
    particles.draw({
      now,
      t: elapsed,
      id: active.id,
      satellite,
      ...pose,
      originX: cx,
      originY: cy,
      shiftX: dx + view.x * 0.19,
      shiftY: dy + view.y * 0.19,
      progress,
      staticMode: still,
    });
    lastPaint = now;
    needsPaint = false;
  }
}
reduced.addEventListener('change', () => {
  needsPaint = true;
  velocity = 0;
  mx = my = 0;
});
let filter = '';
function openPanel(name, data) {
  stopTour();
  if (name === 'solar') {
    showSystem();
    return;
  }
  selectedPanel = name;
  panel.className = name;
  const content = $('#content');
  const title = (text) => '<h2 id="panel-title">' + text + '</h2>';
  if (name === 'menu') {
    content.innerHTML = title('Навигация') + $('nav').innerHTML.replace('id="home"', '');
  } else if (name === 'catalog' || name === 'saved') {
    filter = '';
    const all = name === 'catalog';
    content.innerHTML =
      title(all ? 'Каталог объектов' : 'Избранное') +
      (all
        ? `
      <label class="search">${icon('search')}<input id="query" placeholder="Поиск по названию или типу" type="search" aria-label="Поиск" autocomplete="off"></label>
      <div class="filters">${[
        ['', 'Все'],
        ['Планета', 'Планеты'],
        ['Звезда', 'Звёзды'],
        ['other', 'Другие'],
      ]
        .map(([v, label]) => `<button data-filter="${v}" aria-pressed="${!v}">${label}</button>`)
        .join('')}</div>`
        : '') +
      '<div id="results"></div>';
    catalogList();
    if (all) $('#query').oninput = catalogList;
    // Populated by catalogList on changes to the search field.
  } else if (name === 'info') {
    const o = active;
    content.innerHTML = `<div class="detail-hero" data-go="${o.id}" style="--glow:${o.glow}">${thumb(o.id)}</div>
      <div class="eyebrow">${symbol(o.id)}${o.label}</div>${title(o.name)}
      <p>${o.story}</p><dl>${o.stats.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      <div class="sources"><a href="${o.source}" target="_blank" rel="noopener">Данные NASA ${icon('outside')}</a>
      <button data-panel="credits">Об атласе</button></div>
      <div class="actions"><button class="primary" data-go="${itinerary[(itinerary.indexOf(o) + 1) % itinerary.length].id}">Следующий объект ${icon('main')}</button>${saveButton(o.id)}</div>`;
  } else if (name === 'note') {
    content.innerHTML =
      title(data.label) +
      '<p>' +
      data.body +
      '</p><button class="glass" data-panel="info">' +
      active.name +
      icon('main') +
      '</button>';
  } else if (name === 'credits') {
    content.innerHTML =
      title('Об атласе') +
      `
    <p>ORBITA — интерактивный путеводитель по Млечному Пути. Колесо мыши и жест двумя пальцами меняют масштаб. Перетаскивайте планеты, чтобы вращать их. Стрелки на клавиатуре переключают объекты.</p>
    <p>Ориентиры на панораме, размеры, скорости и расстояния показаны условно. Галактика, звёзды, чёрная дыра и туманность — художественные иллюстрации, созданные с помощью ImageGen.</p>
    <p>Данные — <a href="https://science.nasa.gov/" target="_blank" rel="noopener">NASA Science</a>. Текстуры — <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noopener">Solar System Scope</a>, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Карты преобразованы в WebP и визуализированы с освещением и атмосферой.</p>
    <button class="glass" data-panel="info">${icon('back')} Назад</button>`;
  }
  if (!panel.open) panel.showModal();
  else if (!reduced.matches)
    content.animate(
      [
        { opacity: 0, translate: '0 12px' },
        { opacity: 1, translate: '0 0' },
      ],
      { duration: 350, easing: 'ease-out' },
    );
  panel.scrollTop = 0;
  $('#dismiss').focus({ preventScroll: true });
}
function catalogList() {
  const list = $('#results');
  const clean = (s) => s.toLowerCase().replaceAll('ё', 'е').trim();
  const q = clean($('#query')?.value || '');
  const matches = objects.filter(
    (o) =>
      (selectedPanel !== 'saved' || saved.has(o.id)) &&
      (!filter ||
        o.type === filter ||
        (filter === 'other' && !['Звезда', 'Планета'].includes(o.type))) &&
      clean([o.name, o.type, o.label, o.id].join(' ')).includes(q),
  );
  list.innerHTML = matches
    .map((o) => `<div class="result">${tile(o)}${saveButton(o.id)}</div>`)
    .join('');
  if (!matches.length)
    list.innerHTML =
      selectedPanel === 'saved'
        ? `<div class="empty">${icon('save')}<h3>Здесь появятся ваши объекты</h3><p>Нажмите на закладку рядом с объектом, чтобы сохранить его на этом устройстве.</p><button class="glass" data-panel="catalog">Открыть каталог ${icon('main')}</button></div>`
        : '<div class="empty">Ничего не найдено. Измените запрос или фильтр.</div>';
}
panel.onclose = () => {
  if (!panel.open) {
    selectedPanel = '';
  }
};
panel.onclick = (e) => {
  if (e.target !== panel) return;
  const box = panel.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
    panel.close();
};
$('#dismiss').onclick = () => panel.close();
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.go) go(b.dataset.go);
  if (b.dataset.panel) openPanel(b.dataset.panel);
  if (b.dataset.save) toggleSave(b.dataset.save);
  if (b.hasAttribute('data-filter')) {
    filter = b.dataset.filter;
    document
      .querySelectorAll('[data-filter]')
      .forEach((el) => el.setAttribute('aria-pressed', el === b));
    catalogList();
  }
});
document.addEventListener('keydown', (e) => {
  if (panel.open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (system.open) {
    system.key(e);
    return;
  }
  if (e.key === 'Escape') {
    stopTour();
    reset();
  }
  if (e.key === '+' || e.key === '=') zoomBy(1.28);
  if (e.key === '-') zoomBy(1 / 1.28);
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    route.advance(e.key === 'ArrowLeft' ? -1 : 1);
    if (track.contains(document.activeElement))
      track.querySelector('[aria-current=true]').focus({ preventScroll: true });
  }
});
const full = $('#full');
if (!document.fullscreenEnabled) full.style.display = 'none';
full.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    full.style.display = 'none';
  }
};
document.onfullscreenchange = () => {
  const on = !!document.fullscreenElement;
  full.innerHTML = icon(on ? 'exit' : 'full');
  full.title = on ? 'Выйти из полноэкранного режима' : 'На весь экран';
  full.setAttribute('aria-label', full.title);
};
let audio,
  master,
  playing = false;
function initAudio() {
  audio = new AudioContext();
  master = audio.createGain();
  master.gain.value = 0;
  master.connect(audio.destination);
  [65.41, 98, 130.81, 196.15, 246.94, 293.66, 392].forEach((freq, i) => {
    const tone = audio.createOscillator(),
      amp = audio.createGain();
    tone.frequency.value = freq;
    const lfo = audio.createOscillator(),
      depth = audio.createGain();
    lfo.frequency.value = 0.033 + i * 0.014;
    amp.gain.value = 0.066 / (1 + i * 0.45);
    depth.gain.value = amp.gain.value * 0.86;
    lfo.connect(depth).connect(amp.gain);
    tone.connect(amp).connect(master);
    tone.start();
    lfo.start();
  });
}
function chime(freq) {
  if (!playing) return;
  const time = audio.currentTime;
  for (const f of [freq, 1.5 * freq, 2 * freq]) {
    const tone = audio.createOscillator(),
      amp = audio.createGain();
    tone.frequency.value = f;
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(0.027, time + 0.12);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + 2.5);
    tone.connect(amp).connect(master);
    tone.start();
    tone.stop(time + 2.6);
  }
}
$('#sound').onclick = async () => {
  if (!audio) initAudio();
  await audio.resume();
  playing = !playing;
  master.gain.setTargetAtTime(playing ? 0.72 : 0, audio.currentTime, playing ? 0.4 : 0.09);
  $('#sound').setAttribute('aria-pressed', playing);
  $('#sound').title = playing ? 'Выключить звук' : 'Включить звук';
  $('#sound-text').textContent = playing ? 'Звук вкл.' : 'Звук выкл.';
  chime(392);
};
window.addEventListener('resize', () => {
  route.measure();
  if (system.open) {
    system.resize();
    return;
  }
  reset(true);
  measure();
  revealTile();
  if (live) render.draw();
});
go('milkyway', true);
requestAnimationFrame(frame);
