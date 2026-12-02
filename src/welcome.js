import { photos } from './media.js';
import { icon } from './ui.js';

const entryKey = 'newmarket-guide.welcome.v1';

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
      </div>
      <div class="welcome-panel">
        <img class="welcome-wordmark" src="/public/brand/wordmark-white.png" alt="Mall at Newmarket" width="588" height="147">
        <div class="welcome-copy">
          <p class="welcome-location">${icon('pin')} Alberton, Gauteng</p>
          <h1 id="welcome-title">Welcome to <span>Newmarket</span></h1>
          <p class="welcome-description">Find your favourite stores, discover offers and plan your next visit.</p>
          <button class="welcome-enter" type="button" data-action="enter-app">Enter the app ${icon('arrow')}</button>
        </div>
        <footer class="welcome-credit">Independent preview by Carter Digitals and Sihle Makama</footer>
      </div>
    </main>`;
}
