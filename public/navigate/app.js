import { courts, stops, route, nodes, directory, search } from './model.js';
import { render } from './scene.js';
const $ = (id) => document.getElementById(id);
const paths = {
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  x: 'M5 5l14 14M5 19L19 5',
  reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  fit: 'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5',
  list: 'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
  cube: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
  map: 'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
  play: 'M6 4v16l14-8z',
  pause: 'M8 5v14M16 5v14',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  dot: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  bag: 'M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4',
  cup: 'M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 9h2a3 3 0 0 1 0 6h-2M7 3v1M12 3v1',
  cart: 'M2 4h3l3 12h11l3-9H6M10 20h.1M18 20h.1',
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="${k === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
$('about').onclick = () => document.querySelector('dialog').showModal();
$('close').onclick = () => document.querySelector('dialog').close();
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const camera = { flat: motion.matches || !document.createElement('canvas').getContext('webgl2') };
const map = $('map'),
  canvas = $('scene'),
  query = $('query'),
  results = $('results');
const store = (id) => directory.find((s) => s.id === id);
let current = store('checkers-hyper'),
  start = $('start').value,
  way = [],
  filter = 'All';
let frame = 0,
  progress = 0,
  project;
const unit = (s) => (s.unit ? (/^[0-9]/.test(s.unit) ? 'Shop ' + s.unit : s.unit) : 'Unit unconfirmed');
function show() {
  results.hidden = false;
  const items = search(query.value, filter);
  results.innerHTML = `<div class="row"><b role="status">${items.length ? items.length + ' stores' : 'No stores found'}</b><button id="dismiss" aria-label="Close directory">${icon('x')}</button></div>`;
  $('dismiss').onclick = hide;
  if (!items.length) results.insertAdjacentHTML('beforeend', '<p>Try another name or shop number.</p>');
  for (const s of items) {
    const el = document.createElement('button');
    el.className = 'result';
    el.innerHTML = `<span>${s.name}<small>${unit(s)} · ${s.category}</small></span><em>${s.issue ? 'Check listing' : s.pin ? (stops[s.id] ? 'Demo route' : 'Map pin') : 'Directory'}</em>`;
    el.onclick = () => choose(s);
    results.append(el);
  }
  results.scrollTop = 0;
}
function chips() {
  $('filters').replaceChildren();
  for (const name of ['All', 'Mapped', 'Groceries', 'Dining']) {
    const b = document.createElement('button');
    b.textContent = name;
    b.setAttribute('aria-pressed', filter === name);
    b.onclick = () => {
      filter = name;
      query.value = '';
      chips();
      show();
    };
    $('filters').append(b);
  }
}
function hide() {
  results.hidden = true;
  query.value = '';
  filter = 'All';
  chips();
  query.blur();
}
chips();
query.onfocus = show;
query.onclick = show;
query.oninput = () => {
  filter = 'All';
  chips();
  show();
};
$('list').onclick = () => {
  query.focus();
  show();
};
document.addEventListener('pointerdown', (e) => {
  if (!results.hidden && !$('finder').contains(e.target)) hide();
});
document.addEventListener('keydown', (e) => {
  if (results.hidden || document.querySelector('dialog').open) return;
  if (e.key === 'Escape') {
    hide();
    return;
  }
  if (e.target !== query && !e.target.matches('.result')) return;
  const items = [...results.querySelectorAll('.result')];
  if (e.key === 'Enter' && e.target === query) {
    e.preventDefault();
    items[0]?.click();
  }
  if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
    e.preventDefault();
    const i = items.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1);
    if (i < 0) query.focus();
    else items[i]?.focus();
  }
});
function choose(s) {
  hide();
  current = s;
  update();
  $('sheet').scrollTop = 0;
}
function update() {
  reset();
  way = route(start, current.id);
  const { name, pin, category, issue, id } = current;
  $('destination').innerHTML =
    icon('pin') +
    `<span class="kicker">Destination</span><h3>${name}</h3><small>${unit(current)} · ${category}</small>`;
  document.querySelector('#sheet h2').textContent = way.length ? 'Your route' : 'Store details';
  document.querySelector('.badge').textContent = way.length
    ? 'Schematic demo'
    : pin
      ? 'Map pin only'
      : 'Directory only';
  $('actions').hidden = !way.length || motion.matches;
  const intermediate = way.slice(1).filter((n) => n.startsWith('Court'));
  const landmark = intermediate.length
    ? intermediate.join(' and ')
    : way.includes('mugg-and-bean') && id !== 'mugg-and-bean'
      ? 'Mugg & Bean'
      : '';
  $('detail').innerHTML = way.length
    ? `<b>Route guide</b><p>From ${start}, ${landmark ? 'pass ' + landmark + ' and ' : ''}stop at the ${stops[id][0]}.</p><p>Unwalked demo · Check signs for the door.</p>`
    : `<b>${pin ? 'Map pin only' : 'Directory only'}</b><p>${issue || (pin ? 'No confirmed path to this store.' : 'This store has no confirmed map position.')}</p>`;
  center();
}
$('start').onchange = () => {
  start = $('start').value;
  update();
};
function center(fit = false) {
  const w = map.clientWidth,
    h = map.clientHeight;
  const slim = w < 560;
  const p = current.pin;
  const focus = way.length ? [795, 289] : p ? [p[1], p[2]] : [930, 304];
  const overview = fit || !p;
  camera.x = overview ? 940 : focus[0] + (way.length && !slim ? 75 : 0);
  camera.y = overview ? 325 : focus[1] + (slim ? -49 : 12);
  camera.scale = Math.min(
    w / (overview ? 920 : way.length ? (slim ? 368 : 735) : 410),
    h / ((camera.flat ? 1 : 0.8) * (overview ? 620 : slim ? 390 : 520)),
  );
  draw();
}
function draw() {
  project = render(canvas, camera, current.pin?.[0]);
  $('three').setAttribute('aria-pressed', !camera.flat);
  $('flat').setAttribute('aria-pressed', camera.flat);
  const pts = way.map((n) => project(nodes[n]));
  const path = pts.join(' ');
  $('line').innerHTML = way.length
    ? `<g stroke-linejoin="round" stroke-linecap="round" fill="none">
    <polyline points="${path}" stroke="white" stroke-width="10"/>
    <polyline id="track" points="${path}" stroke="#1769df" stroke-width="6"/>
    <circle cx="${pts[0][0]}" cy="${pts[0][1]}" r="7" fill="white" stroke="#1769df" stroke-width="4"/>
    <circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="8" fill="#ffb72d" stroke="white" stroke-width="3"/>
    <circle id="walker" r="7" fill="white" stroke="#113b82" stroke-width="4"/></g>`
    : '';
  marker();
  const labels = $('labels');
  labels.replaceChildren();
  const W = map.clientWidth,
    H = map.clientHeight;
  const rect = map.getBoundingClientRect();
  const clear = pts.flatMap(([x, y], i) => {
    const [a, b] = pts[i - 1] || [x, y];
    return Array.from({ length: 12 }, (_, j) => [
      rect.left + x + ((a - x) * j) / 12,
      rect.top + y + ((b - y) * j) / 12,
    ]);
  });
  const used = [$('views'), $('tools'), $('hint')].map((e) => e.getBoundingClientRect());
  function label(point, text, type, symbol, action, z = 0) {
    const [x, y] = project(point, z);
    const b = document.createElement('button');
    b.className = 'pin ' + type;
    b.innerHTML = icon(symbol) + text;
    b.style.left = x + 'px';
    b.style.top = y - 11 + 'px';
    labels.append(b);
    const width = b.offsetWidth,
      height = b.offsetHeight;
    if (x < 0 || x > W || y < 0 || y > H) return b.remove();
    for (const dy of type === 'store' ? [0] : [0, height + 23]) {
      const bx = Math.min(W - width / 2 - 5, Math.max(width / 2 + 5, x));
      if (Math.abs(x - bx) > width * 0.35) break;
      b.style.left = bx + 'px';
      b.style.top = y - 11 + dy + 'px';
      b.style.setProperty('--tip', x - bx + 'px');
      b.classList.toggle('below', !!dy);
      const r = b.getBoundingClientRect();
      if (r.top < rect.top + 4 || r.bottom > rect.bottom - 4) continue;
      if (
        used.some(
          (t) =>
            r.left < t.right + 5 && r.right > t.left - 5 && r.top < t.bottom + 5 && r.bottom > t.top - 5,
        )
      )
        continue;
      if (clear.some(([a, b]) => a > r.left - 9 && a < r.right + 9 && b > r.top - 9 && b < r.bottom + 9))
        continue;
      used.push(r);
      b.onclick = action;
      return;
    }
    b.remove();
  }
  function addStore(s, active = false) {
    const [key, x, y] = s.pin;
    label(
      [x, y],
      s.name,
      active ? 'target' : 'store',
      active ? 'pin' : s.group === 'dine' ? 'cup' : s.category === 'Groceries' ? 'cart' : 'bag',
      () => choose(s),
      [429, 544, 564, 542].includes(key) ? 14 : 5,
    );
  }
  if (current.pin) addStore(current, true);
  const court = (n) =>
    label(courts[n], n, start === n ? 'origin' : 'court', 'dot', () => {
      $('start').value = start = n;
      update();
    });
  if (way.length) court(start);
  if (way.includes('Court 1') && start !== 'Court 1') court('Court 1');
  const priority = [
    'checkers-hyper',
    'food-lovers-market',
    'builders-warehouse',
    'virgin-active',
    'mugg-and-bean',
    'outdoor-warehouse',
    'rocomamas',
    'mr-price-sport',
    'pep',
    'volpes',
  ];
  for (const id of priority) if (id !== current.id && store(id)?.pin) addStore(store(id));
  for (const n in courts) if (n !== start || !way.length) court(n);
  if (camera.scale > 2)
    for (const s of directory) if (s.pin && !priority.includes(s.id) && s !== current) addStore(s);
}
function marker() {
  if (!$('walker')) return;
  const track = $('track'),
    p = track.getPointAtLength(progress * track.getTotalLength());
  $('walker').style.display = progress > 0 && progress < 1 ? '' : 'none';
  $('walker').setAttribute('cx', p.x);
  $('walker').setAttribute('cy', p.y);
}
function pause() {
  cancelAnimationFrame(frame);
  frame = 0;
  $('play').innerHTML =
    icon('play') + (progress === 1 ? 'Replay route' : progress ? 'Resume route' : 'Play route');
}
function reset() {
  progress = 0;
  pause();
  marker();
}
$('reset').onclick = () => {
  reset();
  center();
};
$('play').onclick = () => {
  if (frame) return pause();
  if (progress === 1) progress = 0;
  const begin = performance.now() - progress * 6500;
  $('play').innerHTML = icon('pause') + 'Pause route';
  function step(t) {
    progress = Math.min(1, Math.max(0, (t - begin) / 6500));
    marker();
    if (progress === 1) pause();
    else frame = requestAnimationFrame(step);
  }
  frame = requestAnimationFrame(step);
};
motion.onchange = () => {
  camera.flat = motion.matches;
  update();
};
$('three').onclick = () => {
  camera.flat = false;
  center();
};
$('flat').onclick = () => {
  camera.flat = true;
  center();
};
$('fit').onclick = () => center(true);
function zoom(k) {
  camera.scale = Math.max(0.3, Math.min(7, camera.scale * k));
  draw();
}
$('plus').onclick = () => zoom(1.35);
$('minus').onclick = () => zoom(1 / 1.35);
canvas.onwheel = (e) => {
  e.preventDefault();
  zoom(Math.exp(-e.deltaY * 0.0015));
};
let drag;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY, camera.x, camera.y];
};
canvas.onpointermove = (e) => {
  if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
  camera.x = drag[2] - (e.clientX - drag[0]) / camera.scale;
  camera.y = drag[3] - (e.clientY - drag[1]) / camera.scale / (camera.flat ? 1 : 0.73);
  draw();
};
canvas.onlostpointercapture = () => (drag = null);
update();
new ResizeObserver(() => center()).observe(map);
