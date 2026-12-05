import { photos } from './media.js';
import { reduceMotion } from './settings.js';
import { icon, pathFor } from './ui.js';

const tourKey = 'newmarket-guide.tour.v1';
const progressKey = 'newmarket-guide.tour-progress.v1';
const steps = [
  { label: 'Welcome', glyph: 'home', title: 'Welcome to Newmarket', text: 'Find a store, choose an entrance before you arrive, and keep the stops you want to make in one place.', photo: 'entrance' },
  { label: 'Search', glyph: 'search', title: 'Find a store or service', text: 'Search by name, category or shop number. Try Checkers Hyper, then open its store profile.', photo: 'interior', route: ['search'], action: 'Try store search' },
  { label: '360° arrival', glyph: 'compass', title: 'Preview your entrance in 360°', text: 'Pick an entrance from A to E to switch Street View angles. Use the matching directions when you’re ready to go.', photo: 'forecourt', route: ['navigate', 'arrival'], action: 'Try 360° Street View' },
  { label: 'Mall map', glyph: 'map', title: 'Find your way inside', text: 'Choose an entrance and a shop to see a walking route. Use the 2D plan or explore the 3D map.', photo: 'aerial', route: ['navigate'], action: 'Try the mall map' },
  { label: 'Offers', glyph: 'tag', title: 'See what’s on offer', text: 'Open an offer to check where it’s available, when it ends and how to use it.', photo: 'cafe', route: ['promotions'], action: 'Browse offers' },
  { label: 'My Visit', glyph: 'list', title: 'Keep your stops in My Visit', text: 'Add shops from their store profiles. My Visit keeps your stops together and can suggest an entrance for your trip.', photo: 'expansion', route: ['wander'], action: 'Open My Visit' },
];

function readProgress() {
  try {
    const stored = sessionStorage.getItem(progressKey);
    const index = Number(stored);
    if (stored !== null && Number.isInteger(index) && steps[index]) return index;
  } catch {}
  return null;
}

export function createShopperTour(navigate, assist) {
  const resume = document.createElement('button');
  resume.type = 'button';
  resume.className = 'assist-button assist-resume';
  resume.setAttribute('aria-haspopup', 'dialog');
  resume.setAttribute('aria-controls', 'shopper-tour');
  resume.innerHTML = `${icon('play')}<span>Continue tour</span>`;
  assist.prepend(resume);

  let dialog;
  let shown = false;
  let step = 0;
  let savedStep = readProgress();
  let returningFocus;

  function saveProgress(index) {
    savedStep = index;
    resume.hidden = index === null;
    try {
      if (index === null) sessionStorage.removeItem(progressKey);
      else sessionStorage.setItem(progressKey, String(index));
    } catch {}
  }

  function showStep(index) {
    if (!steps[index]) return;
    step = index;
    const current = steps[index];
    dialog.querySelector('.tour-step').textContent = `Step ${index + 1} of ${steps.length}`;
    const title = dialog.querySelector('#tour-title');
    title.textContent = current.title;
    dialog.querySelector('#tour-description').textContent = current.text;
    const photo = dialog.querySelector('.tour-photo');
    photo.src = photos[current.photo].url;
    const back = dialog.querySelector('[data-tour-action="back"]');
    back.disabled = index === 0;
    const tryIt = dialog.querySelector('[data-tour-action="try"]');
    tryIt.hidden = !current.route;
    tryIt.querySelector('span').textContent = current.action || '';
    dialog.querySelector('[data-tour-action="next"] span').textContent =
      index === steps.length - 1 ? 'Finish tour' : index === 0 ? 'Start tour' : 'Next';
    dialog.querySelectorAll('[data-tour-step]').forEach((control, position) => {
      if (position === index) control.setAttribute('aria-current', 'step');
      else control.removeAttribute('aria-current');
    });
    dialog.scrollTop = 0;
    if (dialog.open) {
      title.focus({ preventScroll: true });
      if (!reduceMotion()) title.animate?.([
        { opacity: .4, translate: '0 4px' }, { opacity: 1, translate: '0 0' },
      ], { duration: 230, easing: 'ease-out' });
    }
  }

  function buildDialog() {
    dialog = document.createElement('dialog');
    dialog.id = 'shopper-tour';
    dialog.className = 'shopper-tour';
    dialog.setAttribute('aria-labelledby', 'tour-title');
    dialog.setAttribute('aria-describedby', 'tour-description');
    dialog.innerHTML = `
      <div class="tour-layout">
        <div class="tour-visual">
          <img class="tour-photo" alt="">
          <img class="tour-wordmark" src="/public/brand/wordmark-white.png" width="588" height="147" alt="Mall at Newmarket">
        </div>
        <div class="tour-copy">
          <div class="tour-top">
            <span class="tour-step"></span>
            <button type="button" class="tour-icon" data-tour-action="pause" aria-label="Pause tour" title="Pause tour">${icon('close')}</button>
          </div>
          <h2 id="tour-title" tabindex="-1"></h2>
          <p id="tour-description"></p>
          <button type="button" class="tour-try" data-tour-action="try" hidden><span></span>${icon('arrow')}</button>
          <div class="tour-progress" role="group" aria-label="Jump to a tour step">
            ${steps.map(({ label, title, glyph }, index) => `<button type="button" data-tour-step="${index}" aria-label="Step ${index + 1}: ${title}" title="${title}">${icon(glyph)}<span>${label}</span></button>`).join('')}
          </div>
          <div class="tour-actions">
            <button type="button" class="tour-secondary" data-tour-action="back">${icon('left')} Back</button>
            <button type="button" class="tour-text-button" data-tour-action="skip">Skip tour</button>
            <button type="button" class="tour-primary" data-tour-action="next"><span></span>${icon('right')}</button>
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
          else dialog.close('finish');
          break;
        case 'try': dialog.close('try'); break;
        case 'pause': dialog.close('pause'); break;
        case 'skip': dialog.close('skip'); break;
      }
    });
    dialog.addEventListener('keydown', event => {
      const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!offset || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      showStep(step + offset);
    });
    dialog.addEventListener('close', () => {
      const outcome = dialog.returnValue;
      if (outcome === 'finish' || outcome === 'skip') {
        saveProgress(null);
        try { localStorage.setItem(tourKey, 'done'); } catch {}
      } else {
        saveProgress(outcome === 'try' ? Math.min(step + 1, steps.length - 1) : step);
      }
      const destination = outcome === 'try' && pathFor(...steps[step].route);
      if (destination && destination !== location.hash) {
        navigate(destination);
      } else {
        const target = returningFocus?.isConnected && !returningFocus.hidden
          ? returningFocus : savedStep !== null ? resume : document.querySelector('#main');
        target?.focus({ preventScroll: true });
      }
    });
    document.body.append(dialog);
  }

  function open(trigger, index = 0) {
    if (dialog?.open) return;
    if (!dialog) buildDialog();
    returningFocus = trigger;
    shown = true;
    dialog.returnValue = '';
    showStep(index);
    dialog.showModal();
    dialog.querySelector('#tour-title').focus({ preventScroll: true });
  }

  resume.hidden = savedStep === null;
  resume.addEventListener('click', () => open(resume, savedStep ?? 0));

  return {
    open(trigger) { open(trigger, savedStep ?? 0); },
    maybeShow() {
      if (shown || savedStep !== null) return;
      try { if (localStorage.getItem(tourKey) === 'done') return; } catch {}
      open();
    },
  };
}
