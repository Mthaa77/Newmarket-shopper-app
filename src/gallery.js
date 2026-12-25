import { preferences, reduceMotion } from './settings.js';
import { photos } from './media.js';
import { icon, link, pathFor, safe } from './ui.js';

const scenes = [
  {photo: photos.entrance, copy:'Look for the horse sculpture by the main entrance.', action:'Explore in 360°', path:['navigate','arrival','a','streetview']},
  {photo: photos.interior, copy:'Follow the renovated walkway between the shops.', action:'Browse stores', path:['directory','shop']},
  {photo: photos.cafe, copy:'Stop for coffee or lunch along the shopping walkway.', action:'View Mugg & Bean', path:['place','mugg-and-bean']},
  {photo: photos.exterior, copy:'Spot the storefronts from the car park before you arrive.', action:'Plan your arrival', path:['commute']},
  {photo: photos.forecourt, copy:'Find your bearings as you approach the main doors.', action:'Get directions', path:['commute']},
  {photo: photos.expansion, copy:'The entrance as it looked when the centre expanded in 2023.', action:'Browse the directory', path:['directory','shop']},
  {photo: photos.aerial, copy:'Trace the curve of the shops around the open car park.', action:'Open mall map', path:['navigate']},
];

const duration = 7000;
const wrap = i => ((i % scenes.length) + scenes.length) % scenes.length;
const twoDigits = n => String(n).padStart(2,'0');

function arrows(context) {
  return [-1,1].map(step => `<button type="button" class="photo-round" data-step="${step}"
    aria-label="${step < 0 ? 'Previous' : 'Next'} ${context} photo">${icon(step < 0 ? 'left' : 'right')}</button>`).join('');
}

function filmstrip() {
  return `<div class="photo-thumbnails" role="group" aria-label="Choose a photo">
    ${scenes.map(({photo},index) => `<button type="button" data-jump="${index}" aria-label="${safe(photo.label)}"><img src="${photo.url}" alt="" loading="lazy" decoding="async" draggable="false"></button>`).join('')}
  </div>`;
}

export function galleryView() {
  return `<section class="section gallery-section" tabindex="-1" aria-labelledby="gallery-title">
    <div class="gallery-heading">
      <div><p class="eyebrow">Photo gallery</p><h2 id="gallery-title">A look around</h2></div>
      ${link(pathFor('navigate'), icon('map')+' Mall map '+icon('arrow'),'gallery-map')}
    </div>
    <div class="photo-gallery" role="region" aria-roledescription="carousel" aria-label="Newmarket photo gallery">
      <div class="photo-window">
        <button type="button" class="photo-stage" aria-label="Enlarge photo">
          ${scenes.map(({photo},index) => `<img data-scene="${index}" data-active="${index===0}" src="${photo.url}" alt="${safe(photo.alt)}" loading="lazy" decoding="async" draggable="false">`).join('')}
        </button>
        <span class="photo-position" aria-hidden="true"></span>
        <button class="photo-round" type="button" data-enlarge aria-label="Enlarge gallery photo">${icon('expand')}</button>
        <div class="photo-controls">
          <button class="photo-round" type="button" data-gallery-play aria-describedby="gallery-motion-note"></button>
          <span id="gallery-motion-note" class="visually-hidden" hidden></span>
          <span class="photo-arrows">${arrows('gallery')}</span>
        </div>
        <span class="photo-timer" aria-hidden="true"></span>
      </div>
      <div class="photo-details">
        <div class="photo-caption"></div>
        ${filmstrip()}
        <span class="visually-hidden photo-announcement" role="status"></span>
      </div>
      <dialog class="photo-dialog" aria-label="Gallery photo">
        <div class="photo-dialog-toolbar">
          <span class="photo-dialog-count"></span>
          <form method="dialog"><button class="photo-close" autofocus>Close photo ${icon('close')}</button></form>
        </div>
        <figure><img alt="" draggable="false"><figcaption aria-live="polite"></figcaption></figure>
        <div class="photo-dialog-nav">${arrows('enlarged')}${filmstrip()}</div>
      </dialog>
    </div>
  </section>`;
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
  const timer = gallery.querySelector('.photo-timer');
  const listeners = new AbortController();
  const {signal} = listeners;
  let active = 0, elapsed = 0, lastFrame, frameId;
  let reduced = reduceMotion();
  let visible = false, hovering = false, focused = false;
  let drag, suppressClickUntil = 0;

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
    dialog.querySelector('.photo-dialog-count').textContent=positionText.textContent;
    const enlarged = dialog.querySelector('figure img');
    if (dialog.open && !reduced) {
      enlarged.getAnimations().forEach(animation=>animation.cancel());
      enlarged.animate([{opacity:.64},{opacity:1}],{duration:240,easing:'ease-out'});
    }
    enlarged.src = photo.url;
    enlarged.alt = photo.alt;
    dialog.querySelector('figcaption').innerHTML = `<strong>${safe(photo.label)}</strong>
      <a href="${safe(photo.source)}" target="_blank" rel="noopener noreferrer">${safe(photo.credit)} ${icon('arrow')}</a>`;
  }

  function draw() {
    const progress = elapsed / duration;
    cards[active].style.transform = `scale(${1 + .055 * progress})`;
    timer.style.transform = `scaleX(${progress})`;
  }

  function select(index,announce = true) {
    active = wrap(index);
    entry.galleryIndex = active;
    elapsed = 0;
    draw();
    cards.forEach((card,i) => {
      card.dataset.active = String(i === active);
      card.setAttribute('aria-hidden',String(i !== active));
    });
    // The filmstrip in the enlarged viewer mirrors the one on the page.
    thumbnails.forEach((thumb,i) => {
      const current = i % scenes.length === active;
      thumb.setAttribute('aria-pressed',String(current));
      thumb.tabIndex = current ? 0 : -1;
    });
    const {photo,copy,path,action} = scenes[active];
    positionText.textContent = `${twoDigits(active+1)} / ${twoDigits(scenes.length)}`;
    stage.setAttribute('aria-label',`Enlarge ${photo.alt}. Use arrow keys to change photos.`);
    if (announce && !dialog.open) announcement.textContent = `${active+1} of ${scenes.length}. ${photo.label}`;
    if (dialog.open) updateDialog();
    caption.innerHTML = `<div><strong>${safe(photo.label)}</strong><p>${safe(copy)}</p>
      ${link(pathFor(...path),safe(action) + icon('arrow'),'photo-action')}</div>`;
  }

  // A single clock drives the zoom and progress bar. Time spent in a
  // background tab or viewing an enlarged photo never advances a slide.
  function tick(time) {
    frameId = undefined;
    elapsed += Math.min(100,Math.max(0,time-lastFrame));
    lastFrame = time;
    if (elapsed >= duration) select(active+1,false);
    else draw();
    syncClock();
  }
  function syncClock() {
    if (!playing() || !visible || document.hidden || dialog.open || drag || focused || hovering) {
      if (frameId !== undefined) cancelAnimationFrame(frameId);
      frameId = undefined;
      lastFrame = undefined;
    } else if (frameId === undefined) {
      lastFrame ??= performance.now();
      frameId = requestAnimationFrame(tick);
    }
  }

  gallery.addEventListener('click',event => {
    const target = event.target;
    const step = target.closest('[data-step]');
    const jump = target.closest('[data-jump]');
    if (step) select(active+Number(step.dataset.step));
    else if (jump) select(Number(jump.dataset.jump));
    else if (target.closest('[data-gallery-play]') && !reduced) {
      entry.galleryPlaying = !playing();
      hovering = focused = false;
      syncPlaybackButton();
      syncClock();
    } else if (target.closest('[data-enlarge],.photo-stage') && performance.now() >= suppressClickUntil) {
      updateDialog();
      dialog.showModal();
      syncClock();
    }
  },{signal});
  dialog.addEventListener('close',syncClock,{signal});
  dialog.addEventListener('click',event => {
    if (event.target!==dialog) return;
    const {left,right,top,bottom}=dialog.getBoundingClientRect();
    if (event.clientX<left || event.clientX>right || event.clientY<top || event.clientY>bottom) dialog.close();
  },{signal});
  gallery.addEventListener('keydown',event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const next = {ArrowLeft:active-1, ArrowRight:active+1, Home:0, End:scenes.length-1}[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    select(next);
    if (event.target.closest('[data-jump]')) {
      thumbnails[(dialog.open ? scenes.length : 0) + active].focus({preventScroll:true});
    }
  },{signal});
  gallery.addEventListener('focusin',event => {
    focused = event.target.matches(':focus-visible');
    syncClock();
  },{signal});
  gallery.addEventListener('focusout',() => { focused = false; syncClock(); },{signal});
  for (const surface of [stage,dialog]) {
    surface.addEventListener('pointerdown',event => {
      if (!event.isPrimary || event.button !== 0 || (surface === dialog && !event.target.closest('figure img'))) return;
      drag = {x:event.clientX, y:event.clientY, id:event.pointerId};
      event.target.setPointerCapture(event.pointerId);
      syncClock();
    },{signal});
    surface.addEventListener('lostpointercapture',() => { drag = undefined; syncClock(); },{signal});
    surface.addEventListener('pointerup',event => {
      if (drag?.id !== event.pointerId) return;
      const dx = event.clientX-drag.x, dy = event.clientY-drag.y;
      drag = undefined;
      if (Math.abs(dx) > Math.max(32, Math.abs(dy))) {
        suppressClickUntil = performance.now() + 300;
        select(active + (dx < 0 ? 1 : -1));
      }
      syncClock();
    },{signal});
  }
  for (const area of [stage,caption]) {
    area.addEventListener('pointermove',event => {
      if (event.pointerType === 'mouse' && !hovering) { hovering = true; syncClock(); }
    },{signal});
    area.addEventListener('pointerleave',() => { hovering = false; syncClock(); },{signal});
  }

  select(entry.galleryIndex ?? 0,false);
  syncPlaybackButton();
  function updateVisibility(inView) {
    visible = inView;
    if (!visible) hovering = false;
    syncClock();
  }
  function checkViewport() {
    const bounds = stage.getBoundingClientRect();
    const height = Math.min(bounds.bottom,window.innerHeight)-Math.max(bounds.top,0);
    updateVisibility(bounds.height > 0 && height/bounds.height >= .18);
  }
  const observer = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(([event]) => updateVisibility(event.isIntersecting && event.intersectionRatio >= .18),{threshold:.18})
    : null;
  if (observer) observer.observe(stage);
  else {
    window.addEventListener('scroll',checkViewport,{passive:true,signal});
    window.addEventListener('resize',checkViewport,{signal});
    checkViewport();
  }
  document.addEventListener('visibilitychange',syncClock,{signal});
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',() => {
    reduced = reduceMotion();
    if (reduced) { elapsed = 0; draw(); }
    syncPlaybackButton();
    syncClock();
  },{signal});
  return () => {
    listeners.abort();
    observer?.disconnect();
    updateVisibility(false);
  };
}
