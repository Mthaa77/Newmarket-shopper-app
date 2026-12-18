import { courts, stops, route, nodes, directory, search } from './model.js';
import { shells } from './footprint.js';
const $ = (id) => document.getElementById(id);
const paths = {
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.5',
  x: 'M5 5l14 14M5 19L19 5',
  reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  cube: 'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10',
  map: 'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
  play: 'M6 4v16l14-8z',
  pause: 'M8 5v14M16 5v14',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  dot: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  bag: 'M4 8h16l1 13H3zM8 10V6a4 4 0 0 1 8 0v4',
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="${k === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
$('info').onclick = () => document.querySelector('dialog').showModal();
$('close').onclick = () => document.querySelector('dialog').close();
const motion = matchMedia('(prefers-reduced-motion: reduce)');
import { journey } from './travel.js';
const query = $('query'),
  menu = $('directory'),
  canvas = $('scene'),
  plan = $('plan');
const requested = new URLSearchParams(location.search).get('shop');
const initial = directory.find(s => s.id === requested && s.pin && Object.hasOwn(stops,s.id));
$('back-to-mall').href = initial ? '/#/place/' + encodeURIComponent(initial.id) : '/#/navigate';
let current = initial || directory.find((s) => s.id === 'food-lovers-market'),
  trip,
  progress = 0,
  playing = false,
  last,
  frame,
  view = false,
  render,
  filter = 'All',
  active = -1;
const unit = (s) => (s.unit ? (/^\d/.test(s.unit) ? 'Shop ' + s.unit : s.unit) : 'Unit unconfirmed');
const confidence = (s) =>
  s.issue ? 'Check listing' : !s.pin ? 'Directory only' : stops[s.id] ? 'Demo route' : 'Map pin only';
function show() {
  menu.hidden = false;
  const items = search(query.value, filter);
  $('count').textContent = items.length ? items.length + ' stores' : 'No stores found';
  $('results').replaceChildren();
  if (!items.length) $('results').textContent = 'Try another store name or unit.';
  for (const s of items) {
    const b = document.createElement('button');
    b.className = 'result';
    b.innerHTML = `<span>${s.name}<small>${unit(s)} · ${s.category}</small></span><em>${confidence(s)}</em>`;
    b.onclick = () => {
      current = s;
      closeMenu();
      reset();
      (trip.total ? $('play') : $('info')).focus();
    };
    $('results').append(b);
  }
  $('results').scrollTop = 0;
}
function chips() {
  $('filters').replaceChildren();
  for (const name of ['All', 'Routes', 'Mapped', 'Groceries', 'Dining']) {
    const b = document.createElement('button');
    b.textContent = name;
    b.setAttribute('aria-pressed', name === filter);
    b.onclick = () => {
      query.value = '';
      filter = name;
      chips();
      show();
      $('filters').querySelector('[aria-pressed=true]').focus();
    };
    $('filters').append(b);
  }
}
function closeMenu() {
  menu.hidden = true;
  query.value = '';
  filter = 'All';
  chips();
}
chips();
$('dismiss').onclick = () => {
  query.focus();
  closeMenu();
};
query.onfocus = query.onclick = show;
query.oninput = () => {
  filter = 'All';
  chips();
  show();
};
for (const event of ['pointerdown', 'focusin'])
  document.addEventListener(event, (e) => {
    if (!menu.hidden && !$('finder').contains(e.target)) closeMenu();
  });
$('finder').onkeydown = (e) => {
  if (e.key === 'Escape') {
    query.focus();
    closeMenu();
    return;
  }
  if (e.target !== query && !e.target.matches('.result')) return;
  if (menu.hidden && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) show();
  const items = [...menu.querySelectorAll('.result')];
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
};
function schematic() {
  const W = plan.clientWidth,
    H = plan.clientHeight;
  const y0 = 75,
    available = Math.max(75, $('card').offsetTop - y0 - 8);
  const pts = trip.path.map((id) => nodes[id]);
  const p = current.pin?.slice(1, 3);
  const bounds = pts.length
    ? [...pts, p]
    : p
      ? [p]
      : [
          [540, 95],
          [1350, 574],
        ];
  const xs = bounds.map((a) => a[0]),
    ys = bounds.map((a) => a[1]);
  const x = (Math.max(...xs) + Math.min(...xs)) / 2,
    y = (Math.max(...ys) + Math.min(...ys)) / 2;
  const scale = Math.min(
    W / Math.max(310, Math.max(...xs) - Math.min(...xs) + 125),
    available / Math.max(205, Math.max(...ys) - Math.min(...ys) + 110),
  );
  const xy = ([u, v]) => [W / 2 + (u - x) * scale, y0 + available / 2 + (v - y) * scale];
  const circle = (q, r, fill) =>
    `<circle cx="${q[0]}" cy="${q[1]}" r="${r}" fill="${fill}" stroke="white" stroke-width="3"/>`;
  const label = (point, t, dy) =>
    `<text x="${Math.min(W - 76, Math.max(76, point[0]))}" y="${point[1] + dy}" text-anchor="middle" font-size="14" font-weight="bold" fill="#123452" stroke="#fff" stroke-width="4" paint-order="stroke">${t}</text>`;
  plan.innerHTML = Object.entries(shells)
    .map(
      ([k, poly]) =>
        `<polygon points="${poly.map(xy).join(' ')}" fill="${+k === current.pin?.[0] ? '#f8c56b' : '#bdced4'}" stroke="white" stroke-width="1.5"/>`,
    )
    .join('');
  if (pts.length) {
    const path = pts.map(xy).join(' ');
    plan.innerHTML +=
      `<g fill="none" stroke-linejoin="round"><polyline points="${path}" stroke="#fff" stroke-width="10"/><polyline id="track" points="${path}" stroke="#0758d5" stroke-width="5"/></g>` +
      circle(xy(pts[0]), 8, '#1657c6') +
      circle(xy(pts.at(-1)), 9, '#ed8f00') +
      label(xy(pts[0]), trip.path[0], 29) +
      '<circle id="walker" r="5" fill="#102f4a" stroke="#fff" stroke-width="2"/>';
  }
  if (p)
    plan.innerHTML +=
      (pts.length ? '' : circle(xy(p), 10, '#ed8f00')) + label(xy(p), unit(current), -12);
  return (t) => {
    if (!trip.total) return;
    const [x, y] = xy(trip.at(t).point);
    $('walker').setAttribute('cx', x);
    $('walker').setAttribute('cy', y);
  };
}
let move, slowFrame = false;
function draw() {
  const state = trip.at(progress);
  if (view) {
    const y = render(progress, Math.min(26, 12 + trip.total * 0.16), playing && slowFrame && progress < 1);
    $('beacon').style.top = y + 'px';
    $('sign').textContent = progress === 1 ? 'Demo stop · ' + unit(current) : current.name;
  } else move(progress);
  $('progress').firstElementChild.style.width = progress * 100 + '%';
  if (state && (active !== state.i || progress === 1)) {
    active = state.i;
    $('status').textContent =
      progress === 1
        ? 'Demo ends at ' + stops[current.id][0] + '. Check signs for the door.'
        : (playing || progress
            ? 'Segment ' + (state.i + 1) + ' of ' + (trip.path.length - 1) + ' · '
            : 'Schematic demo · ') +
          (view ? 'Forward segment view · ' : '') +
          'Verify court signs on site.';
  }
}
function layout() {
  active = -1;
  view = Boolean(view && render && trip.total);
  canvas.hidden = $('beacon').hidden = !view;
  plan.toggleAttribute('hidden', view);
  $('three').disabled = !render || !trip.total;
  $('three').setAttribute('aria-pressed', view);
  $('flat').setAttribute('aria-pressed', !view);
  $('note').textContent = view ? 'Illustrative 3D · not surveyed' : '2024 plan · schematic';
  if (!view) move = schematic();
  draw();
}
function controls() {
  const [symbol, text] = playing
    ? ['pause', 'Pause']
    : progress === 1
      ? ['reset', motion.matches ? 'Reset' : 'Replay']
      : progress
        ? ['play', 'Resume']
        : ['play', 'Preview route'];
  $('play').innerHTML = icon(symbol) + text;
  $('progress').hidden = !playing && !progress;
}
function pause() {
  const restore = playing && slowFrame && view && progress < 1;
  playing = false;
  if(restore)draw()
  cancelAnimationFrame(frame);
  controls();
}
function reset() {
  progress = 0;
  active = -1;
  pause();
  trip = journey(route($('start').value, current.id));
  $('name').textContent = current.name;
  $('unit').textContent = unit(current) + ' · ' + current.category;
  $('controls').hidden = !trip.total;
  if (!trip.total)
    $('status').textContent =
      confidence(current) +
      ' · ' +
      (current.issue || 'No supported route. Search to choose another store.');
  view = want3D;
  layout();
}
function step(now) {
  // Keep expensive software frames from skipping entire sections.
  slowFrame ||= now - last > 85;
  progress = Math.min(1, progress + Math.min(450,Math.max(0, now - last)) / (6200 + trip.total * 18));
  last = now;
  draw();
  if (progress === 1) pause();
  else frame = requestAnimationFrame(step);
}
$('play').onclick = () => {
  if (playing) return pause();
  if (progress === 1 && !motion.matches) progress = 0;
  active = -1;
  if (motion.matches) {
    progress = progress === 0 ? 1 : 0;
    draw();
    controls();
    return;
  }
  playing = true;
  last = performance.now();
  controls();
  frame = requestAnimationFrame(step);
};
$('start').onchange = reset;
let want3D = !motion.matches;
$('three').onclick = () => {
  want3D = view = true;
  layout();
};
$('flat').onclick = () => {
  want3D = view = false;
  layout();
};
function fallback() {
  render = null;
  view = false;
  layout();
  $('three').title = 'WebGL unavailable';
}
canvas.addEventListener('webglcontextlost', fallback);
motion.onchange = () => {
  if (motion.matches) {
    pause();
    want3D = view = false;
    layout();
  }
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
reset();
new ResizeObserver(layout).observe(document.querySelector('main'));
async function init() {
  try {
    const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!context) return fallback();
    const { concourse } = await import('./scene.js');
    render = concourse(canvas, context);
    view = want3D;
    layout();
  } catch (error) {
    console.warn('Perspective view unavailable', error);
    fallback();
  }
}
init();
