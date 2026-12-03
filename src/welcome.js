import { photos } from './media.js';
import { preferenceOptions } from './settings.js';
import { welcomeArtwork } from './welcome-artwork.js';
import { icon } from './ui.js';

const entryKey = 'newmarket-guide.welcome.v1';
const wordmark = '/public/brand/wordmark-white.png';

export function hasEnteredApp() {
  try {
    return sessionStorage.getItem(entryKey) === 'entered';
  } catch {
    return false;
  }
}

export function rememberAppEntry() {
  try {
    sessionStorage.setItem(entryKey, 'entered');
  } catch {
    // Entry still works for the current page when browser storage is blocked.
  }
}

export function welcomeView() {
  return `
    <main id="main" class="welcome" tabindex="-1" aria-labelledby="welcome-title">
      <div class="welcome-visual">
        <img src="${photos.entrance.url}" alt="" width="1000" height="569" fetchpriority="high">
        ${welcomeArtwork()}
      </div>
      <div class="welcome-panel">
        <div class="welcome-panel-top">
          <img class="welcome-wordmark" src="${wordmark}" alt="Mall at Newmarket" width="588" height="147">
          <label class="welcome-theme">
            ${icon('spark')}
            <select data-preference="appearance" aria-label="Appearance">${preferenceOptions('appearance')}</select>
          </label>
        </div>
        <div class="welcome-copy">
          <p class="welcome-location">${icon('pin')} Alberton, Gauteng</p>
          <h1 id="welcome-title">Welcome to <span>Newmarket</span></h1>
          <p class="welcome-description"><strong>Your shopping and dining guide</strong>
            Find stores and restaurants, explore the interactive 3D map, browse offers and save stops for your visit.</p>
          <button class="welcome-enter" type="button" data-action="enter-app">Enter the app ${icon('arrow')}</button>
        </div>
        <footer class="welcome-credit">Independent preview by Carter Digitals and Sihle Makama</footer>
      </div>
    </main>`;
}

export async function playWelcomeTransition(welcome, revealHome) {
  const scene = document.createElement('div');
  scene.className = 'welcome-transition';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = `
    <img class="welcome-transition-photo" src="${photos.entrance.url}" alt="">
    <div class="welcome-transition-grade"></div>
    <div class="welcome-transition-light"></div>
    <div class="welcome-transition-frame"></div>
    <div class="welcome-transition-mark">
      <img src="${wordmark}" width="588" height="147" alt="">
      <span></span>
    </div>`;
  welcome.classList.add('welcome-entering');
  document.body.append(scene);

  try {
    await scene.animate(
      [{opacity:0}, {opacity:.14, offset:.18}, {opacity:1}],
      {duration:840, easing:'ease-out', fill:'forwards'},
    ).finished.catch(() => {});

    if (!revealHome()) return;
    await scene.animate(
      [
        {opacity:1, clipPath:'inset(0)'},
        {opacity:1, clipPath:'inset(0)', offset:.51, easing:'cubic-bezier(.55,.05,.25,1)'},
        {opacity:.75, clipPath:'inset(0 0 27% 0)', offset:.78},
        {opacity:0, clipPath:'inset(0 0 100% 0)'},
      ],
      {duration:1800, fill:'forwards'},
    ).finished.catch(() => {});
  } finally {
    scene.remove();
    welcome.classList.remove('welcome-entering');
  }
}
