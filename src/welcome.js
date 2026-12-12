import { brochureMedia } from './brochure-content.js';
import { preferenceOptions } from './settings.js';
import { icon } from './ui.js';

const entryKey = 'newmarket-guide.welcome.v1';
const wordmark = '/public/brand/wordmark-white.png';

export function hasEnteredApp() {
  try {
    if (sessionStorage.getItem(entryKey) === 'entered') return true;
  } catch {}
  try {
    return localStorage.getItem(entryKey) === 'entered';
  } catch {
    return false;
  }
}

export function rememberAppEntry() {
  try {
    sessionStorage.setItem(entryKey, 'entered');
  } catch {}
  try { localStorage.setItem(entryKey, 'entered'); } catch {}
}

export function welcomeView() {
  return `
    <main id="main" class="welcome" tabindex="-1" aria-labelledby="welcome-title">
      <div class="welcome-visual">
        <img src="${brochureMedia('entrance')}" alt="" width="1440" height="1155" fetchpriority="high">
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
          <p class="welcome-description"><strong>Plan your visit</strong>
            Find a shop, pick an entrance and keep your favourite stops together.</p>
          <button class="welcome-enter" type="button" data-action="enter-app">Enter the app ${icon('arrow')}</button>
          <a class="welcome-fast" href="#/search">${icon('search')} Search the directory</a>
        </div>
        <footer class="welcome-credit">Independent preview by Carter Digitals and Sihle Makama</footer>
      </div>
    </main>`;
}

export async function playWelcomeTransition(revealHome) {
  const scene = document.createElement('div');
  scene.className = 'welcome-transition';
  scene.setAttribute('aria-hidden', 'true');
  scene.innerHTML = `
    <div class="welcome-transition-mark">
      <img src="${wordmark}" width="588" height="147" alt="">
      <span></span>
    </div>`;
  document.body.append(scene);

  try {
    try {
      await scene.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 360, easing: 'cubic-bezier(.32,0,.28,1)', fill: 'forwards' },
      ).finished.catch(() => {});
    } catch { /* Unsupported or failed animation must not block entry. */ }

    if (!revealHome()) return;
    try {
      await scene.animate(
        [{ opacity: 1 }, { opacity: 1, offset: .42 }, { opacity: 0 }],
        { duration: 1100, easing: 'cubic-bezier(.42,0,.22,1)', fill: 'forwards' },
      ).finished.catch(() => {});
    } catch { /* The home view is already available. */ }
  } finally {
    scene.remove();
  }
}
