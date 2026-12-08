import { preferences, reduceMotion } from './settings.js';
import { photos } from './media.js';
import { icon, link, pathFor, safe } from './ui.js';

const scenes = [
  {photo: photos.entrance, copy:'Look for the horse sculpture by the main entrance.', action:'View entrances', path:['navigate','amenity','parking']},
  {photo: photos.interior, copy:'Take a look inside the renovated shopping corridor.', action:'Browse stores', path:['directory','shop']},
  {photo: photos.cafe, copy:'Find a spot for coffee or a meal inside the centre.', action:'View Mugg & Bean', path:['place','mugg-and-bean']},
  {photo: photos.exterior, copy:'See the storefronts and parking area before you arrive.', action:'Plan your arrival', path:['commute']},
  {photo: photos.forecourt, copy:'See the forecourt and storefront signs on approach.', action:'Get directions', path:['commute']},
  {photo: photos.expansion, copy:'See the entrance as photographed for the centre’s 2023 expansion.', action:'Browse the directory', path:['directory','shop']},
  {photo: photos.aerial, copy:'Get your bearings with a view of the mall from above.', action:'Open mall map', path:['navigate']},
];

const wheel = { cardWidth:220, aspectRatio:1.333, speed:14, perspective:1800 };
const sceneCount = scenes.length;
const spacing = 360 / sceneCount;
const radians = Math.PI / 180;
const wrapIndex = index => ((index % sceneCount) + sceneCount) % sceneCount;
const frontIndex = angle => wrapIndex(Math.round(angle / spacing));
const closestAngle = (index,angle) => index * spacing +
  360 * Math.round((angle - index * spacing) / 360);

export function galleryView() {
  return `<div class="photo-gallery" role="region" aria-label="Newmarket photo gallery">
    <div class="photo-stage wheel-stage" tabindex="0" aria-label="Circular gallery. Use the left and right arrow keys to change photos." style="--card-width:${wheel.cardWidth}px;--card-ratio:${wheel.aspectRatio};--wheel-perspective:${wheel.perspective}px">
      <div class="wheel-floor" aria-hidden="true"></div>
      ${scenes.map(({photo,path},index) => `<button type="button" class="photo-card" data-scene="${index}" aria-label="View ${safe(photo.label)}" style="--rise-delay:${index * 45}ms">
        <span class="wheel-card-face"><img src="${photo.url}" alt="" loading="lazy" decoding="async" draggable="false">
          <span class="wheel-card-caption"><small>${path[0] === 'place' ? 'Dining' : path[0] === 'directory' ? 'Shopping' : 'Newmarket'}</small><strong>${safe(photo.label)}</strong></span>
        </span></button>`).join('')}
    </div>
    <div class="photo-controls">
      <button type="button" data-step="-1" class="icon-button" aria-label="Previous gallery photo">${icon('left')}</button>
      <span class="photo-position" aria-hidden="true"></span>
      <button type="button" data-step="1" class="icon-button" aria-label="Next gallery photo">${icon('right')}</button>
      <button type="button" data-gallery-play class="icon-button" aria-describedby="gallery-motion-note"></button>
    </div>
    <p id="gallery-motion-note" class="photo-motion-note" hidden></p>
    <span class="visually-hidden photo-announcement" role="status"></span>
    <div class="photo-thumbnails" role="group" aria-label="Choose a photo">
      ${scenes.map(({photo},index) => `<button type="button" data-jump="${index}" aria-label="${safe(photo.label)}"><img src="${photo.url}" alt="" loading="lazy" decoding="async"></button>`).join('')}
    </div>
    <div class="photo-caption"></div>
    <dialog class="photo-dialog" aria-label="Gallery photo">
      <div class="photo-dialog-toolbar">
        <button type="button" data-step="-1" class="icon-button" aria-label="Previous enlarged photo">${icon('left')}</button>
        <button type="button" data-step="1" class="icon-button" aria-label="Next enlarged photo">${icon('right')}</button>
        <form method="dialog"><button class="pill" autofocus>Close photo</button></form>
      </div>
      <figure><img alt=""><figcaption></figcaption></figure>
    </dialog>
  </div>`;
}

export function connectGallery(gallery, entry) {
  const stage = gallery.querySelector('.photo-stage');
  const cards = [...gallery.querySelectorAll('[data-scene]')];
  const caption = gallery.querySelector('.photo-caption');
  const dialog = gallery.querySelector('dialog');
  const thumbnails = [...gallery.querySelectorAll('[data-jump]')];
  const play = gallery.querySelector('[data-gallery-play]');
  const motionNote = gallery.querySelector('#gallery-motion-note');
  const positionText = gallery.querySelector('.photo-position');
  const announcement = gallery.querySelector('.photo-announcement');
  const preferencesSignal = new AbortController();
  let hovering = false;
  let active;
  let angle = (entry.galleryIndex ?? 0) * spacing;
  let targetAngle = angle;
  let start;
  let lastFrame = 0;
  let frameId;
  let isVisible = false;
  let hasRisen = false;
  let radius;
  let reduced = reduceMotion();
  let introEnd = 0;
  let resumeAt = 0;
  let suppressClickUntil = 0;

  function playing() {
    return !reduced && (entry.galleryPlaying ?? (preferences.autoplay === 'on'));
  }
  function syncPlaybackButton() {
    const enabled = playing();
    play.disabled = reduced;
    motionNote.hidden = enabled;
    motionNote.textContent = enabled ? '' : reduced
      ? 'Reduced motion is on. Use the arrows or thumbnails to change photos.'
      : 'Gallery paused. Press Play to start it.';
    play.innerHTML = icon(enabled ? 'pause' : 'play');
    play.setAttribute('aria-label', enabled ? 'Pause gallery autoplay' : 'Play gallery autoplay');
    play.title = reduced ? motionNote.textContent : play.getAttribute('aria-label');
  }
  function updateDialog() {
    const {photo} = scenes[active];
    const enlarged = dialog.querySelector('img');
    enlarged.src = photo.url;
    enlarged.alt = photo.alt;
    dialog.querySelector('figcaption').textContent = `${photo.label} · ${photo.credit}`;
  }

  function renderSelection(index, announce = false) {
    active = wrapIndex(index);
    entry.galleryIndex = active;
    for (const [position,card] of cards.entries()) {
      const front = position === active;
      card.dataset.active = String(front);
      card.tabIndex = front ? 0 : -1;
      card.setAttribute('aria-hidden',String(!front));
      thumbnails[position].setAttribute('aria-pressed',String(front));
    }
    const {photo,copy,path,action} = scenes[active];
    positionText.textContent = `${active + 1} / ${scenes.length} · ${photo.label}`;
    if (announce) announcement.textContent = positionText.textContent;
    if (dialog.open) updateDialog();
    caption.innerHTML = `<div><strong>${safe(photo.label)}</strong><p>${safe(copy)}</p>
      <a class="photo-credit" href="${photo.source}" target="_blank" rel="noopener noreferrer">${safe(photo.credit)}</a></div>
      ${link(pathFor(...path),safe(action) + icon('arrow'),'pill primary')}`;
  }

  function draw() {
    for (const [position,card] of cards.entries()) {
      const bearing = (position * spacing - angle) * radians;
      const depth = (1 + Math.cos(bearing)) / 2;
      const x = Math.sin(bearing) * radius;
      const y = 28 - (1 - depth) * Math.min(radius * .47, 144);
      const z = (depth - 1) * radius * 1.45;
      const scale = .78 + depth * .30;
      const yaw = Math.sin(bearing) * -32;
      card.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,${z.toFixed(1)}px) rotateY(${yaw.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      card.style.zIndex = String(Math.round(depth * 100));
      card.style.opacity = String((.32 + depth * .68).toFixed(3));
      const frontHalf = String(depth > .48);
      if (card.dataset.frontHalf !== frontHalf) card.dataset.frontHalf = frontHalf;
    }
  }

  function select(index) {
    const next = wrapIndex(index);
    targetAngle = closestAngle(next,angle);
    resumeAt = performance.now() + 2200;
    if (reduced || dialog.open) angle = targetAngle;
    renderSelection(next,true);
    draw();
    scheduleFrame();
  }

  function tick(now) {
    frameId = undefined;
    // Keep the wheel moving at its intended speed even when a slow device drops frames.
    const seconds = Math.max(0,Math.min((now - (lastFrame || now)) / 1000,.25));
    lastFrame = now;
    if (!isVisible || document.hidden || reduced || start || !gallery.isConnected) return;
    const focus = document.activeElement;
    const keyboardFocus = focus !== play && gallery.contains(focus) && focus.matches(':focus-visible');
    const delta = targetAngle - angle;
    const rotating = playing() && !hovering && !keyboardFocus && !dialog.open && now >= Math.max(introEnd,resumeAt);
    if (Math.abs(delta) > .08) angle += delta * (1 - Math.exp(-seconds * 11));
    else if (rotating) {
      angle = (angle + seconds * wheel.speed) % 360;
      targetAngle = angle;
      const index = frontIndex(angle);
      if (index !== active) renderSelection(index);
    } else {
      angle = targetAngle;
    }
    draw();
    if (Math.abs(targetAngle - angle) > .08 ||
        (playing() && !hovering && !keyboardFocus && !dialog.open)) scheduleFrame();
    else lastFrame = 0;
  }

  function scheduleFrame() {
    if (frameId === undefined && isVisible && !reduced && !document.hidden && !start && gallery.isConnected) {
      frameId = requestAnimationFrame(tick);
      if (!lastFrame) lastFrame = performance.now();
    }
  }

  function stopFrame() {
    if (frameId !== undefined) cancelAnimationFrame(frameId);
    frameId = undefined;
    lastFrame = 0;
  }

  function beginRise() {
    if (hasRisen || reduced) return;
    hasRisen = true;
    introEnd = performance.now() + 850;
    stage.classList.add('wheel-rise');
  }

  function measure() {
    radius = Math.min(stage.clientWidth * .36,335);
    draw();
  }

  gallery.addEventListener('click',event => {
    const card = event.target.closest('[data-scene]');
    if (card) {
      if (performance.now() < suppressClickUntil) return;
      const index = Number(card.dataset.scene);
      if (index !== active) {
        select(index);
        cards[active].focus({preventScroll:true});
        return;
      }
      angle = targetAngle = closestAngle(active,angle);
      draw();
      updateDialog();
      dialog.showModal();
    }
    if (event.target.closest('[data-gallery-play]')) {
      entry.galleryPlaying = !playing();
      hovering = false;
      if (!playing()) targetAngle = closestAngle(active,angle);
      syncPlaybackButton();
      scheduleFrame();
    }
    const jump = event.target.closest('[data-jump]');
    if (jump) select(Number(jump.dataset.jump));
    const step = event.target.closest('[data-step]');
    if (step) select(active + Number(step.dataset.step));
  });

  stage.addEventListener('keydown',event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    select(active + (event.key === 'ArrowLeft' ? -1 : 1));
    if (event.target !== stage) cards[active].focus({preventScroll:true});
  });

  dialog.addEventListener('keydown',event => {
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    select(active + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  dialog.addEventListener('close',() => {
    cards[active].focus({preventScroll:true});
    scheduleFrame();
  });
  // A mouse parked over the page while it scrolls must not stop autoplay.
  stage.addEventListener('pointermove',event => {
    if (event.pointerType === 'mouse') hovering = true;
  });
  stage.addEventListener('pointerleave',() => { hovering = false; scheduleFrame(); });
  gallery.addEventListener('focusout',scheduleFrame);
  stage.addEventListener('dragstart',event => event.preventDefault());
  stage.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button !== 0) return;
    start = {x:event.clientX,y:event.clientY,id:event.pointerId,angle};
    stopFrame();
  });
  function clearDrag() {
    stage.classList.remove('is-dragging');
    start = undefined;
    targetAngle = closestAngle(active,angle);
    scheduleFrame();
  }
  stage.addEventListener('pointercancel',clearDrag);
  stage.addEventListener('lostpointercapture',() => { if (start) clearDrag(); });
  stage.addEventListener('pointermove',event => {
    if (start?.id !== event.pointerId || !event.buttons) return;
    const offset = event.clientX - start.x;
    if (Math.abs(offset) < 8 || Math.abs(offset) < Math.abs(event.clientY - start.y)) return;
    if (!stage.classList.contains('is-dragging')) stage.setPointerCapture(event.pointerId);
    stage.classList.add('is-dragging');
    if (!reduced) {
      angle = start.angle - offset / Math.max(radius,100) / radians;
      draw();
    }
  });
  window.addEventListener('pointerup',event => {
    if (start?.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    clearDrag();
    if (Math.abs(dx) < 35 || Math.abs(dx) < Math.abs(dy)) return;
    suppressClickUntil = performance.now() + 250;
    select(active + (dx < 0 ? 1 : -1));
  },{signal:preferencesSignal.signal});
  renderSelection(frontIndex(angle));
  syncPlaybackButton();
  measure();

  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
  resize?.observe(stage);
  function updateVisibility(visible) {
    isVisible = visible;
    if (isVisible) {
      beginRise();
      scheduleFrame();
    } else {
      hovering = false;
      stopFrame();
    }
  }
  function checkViewport() {
    const bounds = stage.getBoundingClientRect();
    const visibleHeight = Math.min(bounds.bottom, window.innerHeight) - Math.max(bounds.top, 0);
    updateVisibility(bounds.height > 0 && visibleHeight / bounds.height >= .18);
  }
  const visibility = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(([event]) => updateVisibility(event.isIntersecting && event.intersectionRatio >= .18), {threshold:.18})
    : null;
  if (visibility) visibility.observe(stage);
  else {
    window.addEventListener('scroll', checkViewport, {passive:true,signal:preferencesSignal.signal});
    checkViewport();
  }
  if (!resize || !visibility) window.addEventListener('resize', () => {
    if (!resize) measure();
    if (!visibility) checkViewport();
  }, {signal:preferencesSignal.signal});
  document.addEventListener('visibilitychange',() => document.hidden ? stopFrame() : scheduleFrame(),
    {signal:preferencesSignal.signal});
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',() => {
    reduced = reduceMotion();
    if (reduced) {
      stopFrame();
      angle = targetAngle = closestAngle(active,angle);
      draw();
    } else if (isVisible) {
      beginRise();
      scheduleFrame();
    }
    syncPlaybackButton();
  },{signal:preferencesSignal.signal});
  return () => {
    stopFrame();
    resize?.disconnect();
    visibility?.disconnect();
    preferencesSignal.abort();
  };
}
