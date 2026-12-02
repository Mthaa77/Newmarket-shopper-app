import { photos } from './media.js';
import { pathFor } from './ui.js';

const tourKey = 'newmarket-guide.tour.v1';
const steps = [
  { title:'Welcome to Newmarket', text:'Take a quick look at the shopper tools you can use before you arrive and while you’re at the mall.', photo:'entrance' },
  { title:'Find your favourite stores', text:'Search for a shop, restaurant or service by name, category or shop number.', photo:'interior', route:'search', action:'Open search' },
  { title:'Find your way around', text:'Choose a shop on the interactive map, or switch to the original 2D floor plan.', photo:'aerial', route:'navigate', action:'Open the map' },
  { title:'See what’s on offer', text:'Browse published retailer promotions and check each offer’s dates and terms before visiting.', photo:'cafe', route:'promotions', action:'Browse promotions' },
  { title:'Keep your plans in My Visit', text:'Save stops as you browse. Your plan stays in this browser and is ready when you return.', photo:'forecourt', route:'wander', action:'Open My Visit' },
];

export function createShopperTour(navigate) {
  let dialog;
  let shown = false;
  let step = 0;
  let returningFocus;
  let destination;

  function showStep(index, focus = true) {
    step = index;
    const current = steps[index];
    dialog.querySelector('.tour-step').textContent = 'Step ' + (index + 1) + ' of ' + steps.length;
    const title = dialog.querySelector('#tour-title');
    title.textContent = current.title;
    dialog.querySelector('#tour-description').textContent = current.text;
    dialog.querySelector('.tour-photo').src = photos[current.photo].url;
    dialog.querySelector('[data-tour-action="back"]').hidden = index === 0;
    const tryIt = dialog.querySelector('[data-tour-action="try"]');
    tryIt.hidden = !current.route;
    tryIt.textContent = current.action ?? '';
    dialog.querySelector('[data-tour-action="next"]').textContent = index === steps.length - 1 ? 'Finish tour' : 'Next';
    dialog.querySelectorAll('[data-tour-step]').forEach((dot, position) => {
      if (position === index) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    if (focus) title.focus({preventScroll:true});
  }

  function buildDialog() {
    dialog = document.createElement('dialog');
    dialog.className = 'shopper-tour';
    dialog.setAttribute('aria-labelledby', 'tour-title');
    dialog.setAttribute('aria-describedby', 'tour-description');
    dialog.innerHTML = `
      <div class="tour-layout">
        <div class="tour-visual"><img class="tour-photo" alt=""></div>
        <div class="tour-copy">
          <img class="tour-wordmark" src="public/brand/wordmark-white.png" width="588" height="147" alt="Mall at Newmarket">
          <div class="tour-top"><span class="tour-step"></span><button type="button" class="tour-text-button" data-tour-action="skip">Skip tour</button></div>
          <h2 id="tour-title" tabindex="-1"></h2>
          <p id="tour-description"></p>
          <div class="tour-progress" role="group" aria-label="Tour steps">
            ${steps.map(({title}, index) => `<button type="button" data-tour-step="${index}" aria-label="Step ${index + 1}: ${title}"></button>`).join('')}
          </div>
          <div class="tour-actions">
            <button type="button" class="tour-secondary" data-tour-action="back">Back</button>
            <button type="button" class="tour-secondary" data-tour-action="try" hidden></button>
            <button type="button" class="tour-primary" data-tour-action="next">Next</button>
          </div>
        </div>
      </div>`;
    dialog.addEventListener('click', event => {
      const control = event.target.closest('button');
      if (!control) return;
      if (Object.hasOwn(control.dataset, 'tourStep')) {
        showStep(Number(control.dataset.tourStep));
        return;
      }
      switch (control.dataset.tourAction) {
        case 'back': showStep(step - 1); break;
        case 'next':
          if (step < steps.length - 1) showStep(step + 1);
          else dialog.close();
          break;
        case 'try':
          destination = pathFor(steps[step].route);
          dialog.close();
          break;
        case 'skip': dialog.close(); break;
      }
    });
    dialog.addEventListener('close', () => {
      try { localStorage.setItem(tourKey, 'done'); } catch {}
      if (destination && destination !== location.hash) {
        navigate(destination);
      } else {
        (returningFocus?.isConnected ? returningFocus : document.querySelector('#main'))?.focus({preventScroll:true});
      }
      destination = undefined;
    });
    document.body.append(dialog);
  }

  function open(trigger) {
    if (dialog?.open) return;
    if (!dialog) buildDialog();
    returningFocus = trigger;
    shown = true;
    showStep(0, false);
    dialog.showModal();
    dialog.querySelector('#tour-title').focus({preventScroll:true});
  }

  return {
    open,
    maybeShow() {
      if (shown) return;
      try { if (localStorage.getItem(tourKey) === 'done') return; } catch {}
      open();
    },
  };
}
