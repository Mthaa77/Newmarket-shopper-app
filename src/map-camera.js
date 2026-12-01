import { artwork, planPoint, retailCentre } from './map-layout.js';

const maxZoom = 5;
const clamp = (value,min,max) => Math.min(max,Math.max(min,value));
const defaultCamera = () => ({zoom:1,panX:0,panY:0,bearing:0,tilt:23,focus:[artwork.width/2,artwork.height/2]});
const scenes = new WeakMap();

export function resetMapCamera(state) {
  state.camera = defaultCamera();
}

export function focusMapPoint(state, point) {
  state.camera = {...defaultCamera(),bearing:state.camera.bearing,tilt:state.camera.tilt,focus:point,zoom:2.5};
}

export function drawMapCamera(state) {
  const scene = document.querySelector('#map-canvas');
  if (!scene) return;
  scene.dataset.mode = state.mode;
  scene.dataset.layer = state.layer;
  scene.dataset.detail = String(state.camera.zoom >= 3.15);
  const {zoom,panX,panY,bearing,tilt,focus} = state.camera;
  const [focusX,focusY] = planPoint(focus);
  const values = {
    zoom,
    'pin-scale':1 / zoom,
    'pan-x':`${panX}px`,
    'pan-y':`${panY}px`,
    bearing:state.mode === '3d' ? `${bearing}deg` : '0deg',
    pitch:state.mode === '3d' ? `${tilt}deg` : '0deg',
    'focus-x':focusX,
    'focus-y':focusY,
  };
  for (const [key,value] of Object.entries(values)) scene.style.setProperty(`--${key}`,value);
  const viewer = scene.closest('.map-viewer');
  for (const button of viewer.querySelectorAll('[data-mode-choice]')) {
    button.setAttribute('aria-pressed',String(button.dataset.modeChoice === state.mode));
  }
  for (const button of viewer.querySelectorAll('[data-layer-choice]')) {
    button.setAttribute('aria-pressed',String(button.dataset.layerChoice === state.layer));
  }
  for (const button of viewer.querySelectorAll('[data-3d-control]')) {
    button.disabled = state.mode === '2d';
  }
  viewer.querySelector('[data-action="zoom-in"]').disabled = zoom >= maxZoom;
  viewer.querySelector('[data-action="zoom-out"]').disabled = zoom <= 1;
  viewer.querySelector('.map-zoom-value').textContent = `${Math.round(zoom * 100)}%`;
}

function zoomAt(state,scene,zoom,x = 0,y = 0) {
  const camera = state.camera;
  const next = clamp(zoom,1,maxZoom);
  const scale = next / camera.zoom;
  camera.panX = x + (camera.panX-x) * scale;
  camera.panY = y + (camera.panY-y) * scale;
  camera.zoom = next;
  boundPan(camera,scene);
}
function boundPan(camera,scene) {
  const width = scene.clientWidth * .53 * camera.zoom;
  const height = (scene.clientHeight * .25 + scene.clientWidth * .18 * camera.zoom);
  camera.panX = clamp(camera.panX,-width,width);
  camera.panY = clamp(camera.panY,-height,height);
}
function rotate(camera,amount) {
  camera.bearing = (camera.bearing + amount + 540) % 360 - 180;
}
function centre(points) {
  const [one,two] = points;
  return {x:(one.x+two.x)/2,y:(one.y+two.y)/2,distance:Math.hypot(one.x-two.x,one.y-two.y)};
}

export function connectMapCamera(state) {
  const scene = document.querySelector('#map-canvas');
  const viewer = scene.closest('.map-viewer');
  const dialog = document.querySelector('#map-dialog');
  const host = viewer.parentElement;
  const full = viewer.querySelector('[data-action="map-expand"]');
  scenes.set(scene, {viewer,dialog,host,full});
  drawMapCamera(state);

  const pointers = new Map();
  scene.addEventListener('pointerdown',event => {
    if (event.target.classList.contains('map-webgl') || event.button !== 0 || event.target.closest('button,a')) return;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    scene.setPointerCapture(event.pointerId);
  });
  scene.addEventListener('pointermove',event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const before = [...pointers.values()];
    const next = {x:event.clientX,y:event.clientY};
    pointers.set(event.pointerId,next);
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    if (!dx && !dy) return;
    scene.classList.add('is-dragging');
    const camera = state.camera;
    if (pointers.size >= 2) {
      const old = centre(before);
      const move = centre([...pointers.values()]);
      const rect = scene.getBoundingClientRect();
      if (old.distance > 0 && move.distance > 0) zoomAt(state,scene,camera.zoom * move.distance / old.distance,move.x-rect.left-rect.width/2,move.y-rect.top-rect.height/2);
      camera.panX += move.x-old.x;
      camera.panY += move.y-old.y;
    } else if (event.shiftKey && state.mode === '3d') {
      rotate(camera,dx * .35);
      camera.tilt = clamp(camera.tilt + dy * .20,12,64);
    } else {
      camera.panX += dx;
      camera.panY += dy;
    }
    boundPan(camera,scene);
    drawMapCamera(state);
  });
  const end = event => {
    pointers.delete(event.pointerId);
    if (!pointers.size) scene.classList.remove('is-dragging');
  };
  for (const name of ['pointerup','pointercancel','lostpointercapture']) scene.addEventListener(name,end);
  scene.addEventListener('wheel',event => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    const rect = scene.getBoundingClientRect();
    zoomAt(state,scene,state.camera.zoom * Math.exp(-event.deltaY * .004),event.clientX-rect.left-rect.width/2,event.clientY-rect.top-rect.height/2);
    drawMapCamera(state);
  },{passive:false});
  scene.addEventListener('keydown',event => {
    if (event.target !== scene) return;
    const camera = state.camera;
    const pan = {ArrowLeft:[-36,0],ArrowRight:[36,0],ArrowUp:[0,-36],ArrowDown:[0,36]}[event.key];
    if (pan && event.shiftKey && state.mode === '3d') {
      if (pan[0]) rotate(camera,pan[0]/3);
      if (pan[1]) camera.tilt = clamp(camera.tilt + pan[1]/6,12,64);
    } else if (pan) {
      camera.panX += pan[0];
      camera.panY += pan[1];
      boundPan(camera,scene);
    } else if (['+','=','-'].includes(event.key)) {
      zoomAt(state,scene,camera.zoom + (event.key === '-' ? -.35 : .35));
    } else if (event.key === '0') resetMapCamera(state);
    else return;
    event.preventDefault();
    drawMapCamera(state);
  });
  dialog.addEventListener('close',() => {
    document.body.classList.remove('map-full-open');
    host.prepend(viewer);
    full.setAttribute('aria-label','Expand map');
    full.setAttribute('aria-expanded','false');
    full.focus({preventScroll:true});
  });
}

export function operateMapCamera(action,el,state) {
  const scene = document.querySelector('#map-canvas');
  const {viewer,dialog,full} = scenes.get(scene);
  const camera = state.camera;
  if (action === 'map-mode') {
    if (state.mode === el.dataset.modeChoice) return;
    state.mode = el.dataset.modeChoice;
    state.layer = state.entrance ? 'access' : 'shops';
    if (!state.selected && !state.entrance) resetMapCamera(state);
  } else if (action === 'map-layer') {
    state.layer = el.dataset.layerChoice;
  } else if (action === 'map-expand') {
    if (dialog.open) dialog.close();
    else {
      dialog.append(viewer);
      dialog.showModal();
      document.body.classList.add('map-full-open');
      full.setAttribute('aria-label','Close expanded map');
      full.setAttribute('aria-expanded','true');
      full.focus({preventScroll:true});
    }
  } else if (action === 'map-retail') {
    state.layer = 'shops';
    focusMapPoint(state,retailCentre);
  } else if (action === 'zoom-reset') resetMapCamera(state);
  else if (action === 'map-tilt') camera.tilt = camera.tilt >= 50 ? 23 : camera.tilt + 12;
  else if (action === 'map-rotate') rotate(camera,Number(el.dataset.amount));
  else zoomAt(state,scene,camera.zoom + (action === 'zoom-in' ? .35 : -.35));
  drawMapCamera(state);
}
