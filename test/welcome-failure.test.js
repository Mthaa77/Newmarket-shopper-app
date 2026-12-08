import test from 'node:test';
import assert from 'node:assert/strict';
import {playWelcomeTransition} from '../src/welcome.js';

test('welcome reveals home and removes its overlay when animation setup fails', async t => {
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document');
  let removed=false, revealed=0;
  const scene={setAttribute(){},animate(){throw Error('Animation unavailable');},remove(){removed=true;}};
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>scene,body:{append(){}}}});
  t.after(()=>previous ? Object.defineProperty(globalThis,'document',previous) : delete globalThis.document);
  await playWelcomeTransition(()=>{revealed++;return true;});
  assert.equal(revealed,1);
  assert.equal(removed,true);
});
