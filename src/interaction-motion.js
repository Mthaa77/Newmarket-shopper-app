import { reduceMotion } from './settings.js';

const presses = new WeakMap();

export function playPressFeedback(control) {
  if (!control?.animate || reduceMotion()) return;
  presses.get(control)?.cancel();
  presses.set(control, control.animate(
    [{ translate: '0 2px' }, { translate: '0 0' }],
    { duration: 190, easing: 'cubic-bezier(.18,.78,.28,1)' },
  ));
}
