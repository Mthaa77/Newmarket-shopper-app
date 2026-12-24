import assert from 'node:assert/strict';
import test from 'node:test';
import { connectGallery } from '../src/gallery.js';
import { mallImage } from '../src/media.js';

class ElementStub extends EventTarget {
  constructor() {
    super();
    this.isConnected = true;
    this.clientWidth = 800;
    this.dataset = {};
    this.style = {};
    this.attrs = new Map();
    const names = new Set();
    this.classList = {add: name => names.add(name), remove: name => names.delete(name), contains: name => names.has(name)};
  }
  setAttribute(k, v) { this.attrs.set(k, v); }
  getAttribute(k) { return this.attrs.get(k); }
  getBoundingClientRect() { return {top: 0, bottom: 400, height: 400}; }
}

function event(target, type, detail) {
  target.dispatchEvent(Object.assign(new Event(type),detail));
}

function fixture(t, {reduced=false, observers=true}={}) {
  const frameQueue = new Map();
  let id = 0;
  const media = new EventTarget();
  media.matches = reduced;
  const win = new EventTarget();
  win.innerHeight = 900;
  const doc = new EventTarget();
  doc.activeElement = new ElementStub();
  const nodes = new Map(['.photo-stage','.photo-timer','.photo-caption','dialog','[data-gallery-play]','.photo-position','.photo-announcement','#gallery-motion-note'].map(key => [key,new ElementStub()]));
  const cards = Array.from({length:7},() => new ElementStub());
  const thumbs = Array.from({length:7},() => new ElementStub());
  const gallery = new ElementStub();
  gallery.querySelector = key => nodes.get(key);
  gallery.querySelectorAll = key => key === '[data-scene]' ? cards : thumbs;
  gallery.contains = () => false;
  let observe;
  const globals = {
    window: win,
    document: doc,
    matchMedia: () => media,
    requestAnimationFrame: callback => { frameQueue.set(++id,callback); return id; },
    cancelAnimationFrame: key => frameQueue.delete(key),
    ResizeObserver: observers ? class { observe() {} disconnect() {} } : undefined,
    IntersectionObserver: observers ? class {
      constructor(c) { observe=c; }
      observe() {}
      disconnect() {}
    } : undefined,
  };
  let dispose;
  t.after(() => dispose?.());
  for (const [key,value] of Object.entries(globals)) install(key,value,t);
  const entry = {};
  dispose = connectGallery(gallery,entry);
  const stage = nodes.get('.photo-stage');
  const play = nodes.get('[data-gallery-play]');
  function click(button, data={}) {
    gallery.closest = selector => selector === button ? {dataset:data} : null;
    try { gallery.dispatchEvent(new Event('click')); }
    finally { delete gallery.closest; }
  }
  return {
    stage, play, entry, get card(){return cards[entry.galleryIndex]}, media, click, frameQueue, note:nodes.get('#gallery-motion-note'),
    visible: (ratio=1) => observe([{isIntersecting:ratio > 0,intersectionRatio:ratio}]),
    frame: time => {
      const jobs = [...frameQueue.values()];
      frameQueue.clear();
      for (const callback of jobs) callback(time);
    },
  };
}
function install(key,value,t) {
  const before = Object.getOwnPropertyDescriptor(globalThis,key);
  Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
  t.after(() => before ? Object.defineProperty(globalThis,key,before) : delete globalThis[key]);
}

test('gallery rotates in view with a parked pointer; leaving hover or pressing Play resumes it', t => {
  const f = fixture(t);
  const now = performance.now()+1000;
  f.visible(.1);
  assert.equal(f.frameQueue.size,0);
  f.visible();
  assert.equal(f.frameQueue.size,1);
  const initial = f.card.style.transform;
  event(f.stage,'pointerenter',{pointerType:'mouse'});
  f.frame(now);
  assert.notEqual(f.card.style.transform,initial);
  event(f.stage,'pointermove',{pointerType:'mouse'});
  const hovered = f.card.style.transform;
  f.frame(now+50);
  assert.equal(f.card.style.transform,hovered);
  event(f.stage,'pointerleave',{pointerType:'mouse'});
  f.frame(now+100);
  assert.notEqual(f.card.style.transform,hovered);
  f.click('[data-gallery-play]');
  assert.equal(f.entry.galleryPlaying,false);
  assert.match(f.note.textContent,/Gallery paused/);
  event(f.stage,'pointermove',{pointerType:'mouse'});
  f.click('[data-gallery-play]');
  assert.equal(f.entry.galleryPlaying,true);
  assert.equal(f.note.hidden,true);
  const resumed = f.card.style.transform;
  f.frame(now+150);
  assert.notEqual(f.card.style.transform,resumed);
  f.visible(0);
  assert.equal(f.frameQueue.size,0);
});

test('gallery retains manual controls in reduced motion and recovers without viewport observers', t => {
  const f = fixture(t,{reduced:true,observers:false});
  assert.equal(f.play.disabled,true);
  assert.equal(f.note.hidden,false);
  assert.equal(f.frameQueue.size,0);
  f.click('[data-step]',{step:'1'});
  assert.equal(f.entry.galleryIndex,1);
  f.media.matches=false;
  event(f.media,'change',{});
  assert.equal(f.play.disabled,false);
  assert.equal(f.note.hidden,true);
  const prior=f.card.style.transform;
  f.frame(performance.now()+3000);
  assert.notEqual(f.card.style.transform,prior);
});

test('gallery advances only while visible and manual navigation wraps in both directions',t => {
  const f=fixture(t);
  f.visible();
  const now=performance.now();
  for (let i=1;i<=75;i++) f.frame(now+i*100);
  assert.equal(f.entry.galleryIndex,1);
  f.visible(0);
  f.frame(now+180000);
  assert.equal(f.entry.galleryIndex,1);
  f.click('[data-jump]',{jump:'0'});
  f.click('[data-step]',{step:'-1'});
  assert.equal(f.entry.galleryIndex,6);
  f.click('[data-step]',{step:'1'});
  assert.equal(f.entry.galleryIndex,0);
});

test('the map artwork never renders a missing source link', () => {
  assert.doesNotMatch(mallImage('layout'), /href="undefined"|Open source/);
  assert.match(mallImage('entrance'), /https:\/\/www\.mallatnewmarket\.co\.za/);
});
