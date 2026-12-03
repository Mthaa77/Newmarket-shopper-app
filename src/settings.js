import { button, heading, icon, link, pathFor } from './ui.js';

const storageKey = 'newmarket-guide.preferences.v1';
const fields = {
  appearance: {label:'Appearance', description:'Choose a theme for the entire app or follow your device.', icon:'spark',
    options:{system:'Use device setting', light:'Light', dark:'Dark'}},
  navigationColour: {label:'Navigation colour', description:'Choose the finish for the header and floating dock.', icon:'compass',
    options:{midnight:'Old Navy', light:'Light'}},
  textSize: {label:'Text size', description:'Use larger type for easier reading.', icon:'list',
    options:{standard:'Standard', large:'Larger'}},
  motion: {label:'Motion', description:'Follow your device setting or reduce movement in the app.', icon:'layers',
    options:{system:'Use device setting', reduced:'Reduce motion'}},
  autoplay: {label:'Carousel autoplay', description:'Rotate the home hero and photo gallery automatically when visible.', icon:'play',
    options:{on:'On', off:'Off'}},
  mapMode: {label:'Default map view', description:'Choose the view used when you open the map.', icon:'map',
    options:{'3d':'3D view','2d':'Original 2D plan'}},
};
const defaults = {appearance:'light', navigationColour:'midnight', textSize:'standard', motion:'system', autoplay:'on', mapMode:'3d'};

function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved?.appearance === 'midnight') saved.appearance = 'light';
    return Object.fromEntries(Object.entries(defaults).map(([key,value]) =>
      [key,Object.hasOwn(fields[key].options,saved?.[key]) ? saved[key] : value]));
  } catch {
    return {...defaults};
  }
}

export const preferences = readPreferences();
export function reduceMotion() {
  return preferences.motion === 'reduced' || matchMedia('(prefers-reduced-motion: reduce)').matches;
}
export function autoplayEnabled() {
  return preferences.autoplay === 'on' && !reduceMotion();
}
const deviceTheme = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

function applyAppearance() {
  const appearance = preferences.appearance === 'system'
    ? (deviceTheme?.matches ? 'dark' : 'light')
    : preferences.appearance;
  document.documentElement.dataset.appearance = appearance;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', appearance === 'dark' ? '#080f1c' : '#f7f7f5');
}

deviceTheme?.addEventListener('change', () => {
  if (preferences.appearance === 'system') applyAppearance();
});

export function applyPreferences() {
  const { navigationColour, textSize, motion } = preferences;
  Object.assign(document.documentElement.dataset, { textSize, motion });
  document.documentElement.setAttribute('data-navigation-colour', navigationColour);
  applyAppearance();
}
export function writePreference(key, value) {
  if (key === null) Object.assign(preferences, defaults);
  else {
    if (!Object.hasOwn(fields,key) || !Object.hasOwn(fields[key].options,value)) return false;
    preferences[key] = value;
  }
  applyPreferences();
  try {
    localStorage.setItem(storageKey, JSON.stringify(preferences));
    return true;
  } catch {
    return false;
  }
}

export function preferenceOptions(key) {
  return Object.entries(fields[key].options).map(([value,label]) =>
    `<option value="${value}"${preferences[key] === value ? ' selected' : ''}>${label}</option>`).join('');
}

export function settingsView() {
  return `${heading('Settings','Choose how Newmarket looks and works on this device.')}
    <section class="settings-panel" aria-label="App preferences">
      ${Object.entries(fields).map(([key,field]) => `<label class="settings-row">
        <span class="settings-icon">${icon(field.icon)}</span>
        <span class="settings-copy"><strong>${field.label}</strong><small>${field.description}</small></span>
        <select data-preference="${key}" aria-label="${field.label}">
          ${preferenceOptions(key)}
        </select>
      </label>`).join('')}
    </section>
    <section class="settings-panel settings-footer" aria-label="Saved preferences">
      <p>Preferences stay in this browser. Resetting them keeps your saved stores and visit plans.</p>
      ${button('open-shopper-tour','Replay shopper tour','pill')}
      ${button('reset-preferences','Restore defaults','pill')}
      ${button('clear-visit-data','Clear saved visit data','pill')}
      ${link(pathFor('privacy'),'Privacy and device storage','text-link')}
    </section>`;
}
