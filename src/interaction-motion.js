import { reduceMotion } from './settings.js';
import { icon } from './ui.js';

const presses = new WeakMap();
const settle = 'cubic-bezier(.2,.78,.24,1)';

// Feedback must never block a navigation or a save, even if the
// browser cancels its animation when the control is re-rendered.
function play(element, frames, options, cleanup) {
  try {
    const animation = element.animate(frames, options);
    if (cleanup) animation.finished.then(cleanup, cleanup);
    return animation;
  } catch {
    cleanup?.();
  }
}

export function playPressFeedback(control) {
  if (!control?.animate || reduceMotion()) return;
  presses.get(control)?.cancel();
  const animation = play(control, [
    {scale:control.offsetWidth > 180 ? .985 : .947},
    {scale:1.012, offset:.64},
    {scale:1},
  ], {duration:245, easing:settle});
  if (animation) presses.set(control, animation);
}

// Retain only the previous image until the next one is ready. Headings
// and interactive controls stay unique in the accessibility tree.
export function blendStory(previous, next) {
  if (!previous || !next || previous === next || reduceMotion()) return;
  const image = next.querySelector('img');
  const scene = previous.querySelector('.nm-scene').cloneNode(true);
  scene.setAttribute('aria-hidden','true');
  scene.classList.add('story-outgoing');
  const stage = next.closest('.nm-hero-stage');
  stage.querySelector('.story-outgoing')?.remove();
  stage.append(scene);
  const remove = () => scene.remove();
  const fade = () => {
    if (!scene.isConnected || next.hidden) return remove();
    play(scene, [{opacity:1},{opacity:0}], {duration:450,easing:settle}, remove);
  };
  if (!image.decode || image.complete) return fade();
  image.decode().then(fade, remove);
}

// Draw at viewport coordinates outside #app, which can be replaced on save.
export function pinToVisit(control) {
  if (!control?.animate || reduceMotion()) return;
  const start = control.getBoundingClientRect();
  const end = [...document.querySelectorAll('[data-visit-dock],.nm-visit')]
    .map(el => el.getBoundingClientRect()).find(rect => rect.width);
  if (!end || !start.width) return;
  const x = start.left + start.width / 2;
  const y = start.top + start.height / 2;
  const dx = end.left + end.width / 2 - x;
  const dy = end.top + end.height / 2 - y;
  const token = document.createElement('span');
  token.className = 'visit-flight';
  token.setAttribute('aria-hidden','true');
  token.innerHTML = icon('pin');
  token.style.left = x - 16 + 'px';
  token.style.top = y - 16 + 'px';
  document.body.append(token);
  // Sample a shallow arc so velocity is continuous through the midpoint.
  const frames = Array.from({length:21}, (_,i) => {
    const t = i/20;
    const lift = 4*t*(1-t);
    return {
      transform:'translate('+dx*t+'px,'+(dy*t-56*lift)+'px) scale('+(.8+.48*lift-.45*t)+')',
      opacity:Math.min(1,(1-t)*6),
    };
  });
  play(token, frames, {duration:480,easing:'cubic-bezier(.26,.56,.26,1)'}, () => {
    token.remove();
    if (!reduceMotion()) {
      const badge = document.querySelector('.dock-count:not([hidden])');
      const total = document.querySelector('[data-visit-total]:not([hidden])');
      const target = badge?.offsetWidth ? badge : total;
      if (target) play(target, [{scale:1},{scale:1.26},{scale:1}], {duration:260,easing:settle});
    }
  });
}

// Retain relative positions across the planner's DOM replacement. Match
// draft objects, since changing the store does not change the errand.
export function captureStops(root, items) {
  if (reduceMotion()) return;
  const before = new Map();
  root.querySelectorAll('.vb-entry').forEach((row,i) => {
    before.set(items[i], row.offsetTop);
  });
  return before;
}

export function animateStops(root, items, before) {
  if (!before || reduceMotion()) return;
  root.querySelectorAll('.vb-entry').forEach((row,i) => {
    const top = before.get(items[i]);
    if (top === undefined) {
      play(row, [{opacity:.45, translate:'0 10px'}, {opacity:1, translate:'0 0'}],
        {duration:300, delay:Math.min(i,4)*28, fill:'backwards', easing:settle});
    } else {
      const delta = top - row.offsetTop;
      if (delta) play(row, [{translate:'0 '+delta+'px'},{translate:'0 0'}],
        {duration:350, easing:settle});
    }
  });
}

export function advanceVisit(previousWidth) {
  if (reduceMotion() || !previousWidth) return;
  const bar = document.querySelector('.visit-progress-bar span');
  if (bar) play(bar, [{width:previousWidth}, {width:bar.style.width}],
    {duration:480,easing:settle});
  const next = document.querySelector('.visit-next-place');
  if (next) play(next, [{opacity:.55,translate:'0 6px'},{opacity:1,translate:'0 0'}],
    {duration:300,easing:settle});
}
