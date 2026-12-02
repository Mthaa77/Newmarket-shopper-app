import { reduceMotion } from './settings.js';

const presses = new WeakMap();

export function playPressFeedback(control) {
  if (!control?.animate || reduceMotion()) return;
  presses.get(control)?.cancel();
  presses.set(control, control.animate(
    [
      {scale:.965, filter:'brightness(1.04)'},
      {scale:1.018, filter:'brightness(1.07)', offset:.48},
      {scale:1, filter:'brightness(1)'},
    ],
    {duration:285, easing:'cubic-bezier(.2,.78,.22,1)'},
  ));
}
