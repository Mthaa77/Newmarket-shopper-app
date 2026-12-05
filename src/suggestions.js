import { icon } from './ui.js';

const reviewer = {
  whatsapp: 'https://wa.me/27724026893',
  email: 'kabelo@carterdigitals.co.za',
};
const draftKey = 'newmarket-guide.suggestion.v1';
const topics = ['Design or layout', 'Feature request', 'Something isn’t working', 'Content correction', 'Other'];
const screens = {
  home: 'Home', explore: 'Explore', directory: 'Store directory', place: 'Store profile',
  search: 'Search', arrival: '360° entrances', navigate: 'Indoor map', promotions: 'Promotions',
  promotion: 'Offer details', wander: 'My Visit', commute: 'Directions and parking',
  welcome: 'Welcome screen', settings: 'Settings', other: 'Other',
};

function readDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey)) || {};
  } catch {
    return {};
  }
}

function routeScreen() {
  const [page, section] = location.hash.slice(2).split('/');
  if (page === 'navigate' && section === 'arrival') return 'arrival';
  return Object.hasOwn(screens, page) ? page : 'other';
}

function compose({ screen, topic, details }) {
  return [
    'Mall at Newmarket app feedback',
    `Screen — ${screens[screen]}`,
    `Type — ${topic}`,
    '',
    details.trim(),
  ].join('\n');
}

export function mountSuggestions(assist) {
  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'assist-button assist-suggest';
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-controls', 'newmarket-suggestions');
  launcher.innerHTML = `${icon('chat')}<span>Suggestions</span>`;
  assist.append(launcher);

  let dialog;
  let form;
  let status;
  let copyArea;
  let clearDraft;
  let draft = readDraft();

  function formDraft() {
    const { screen, topic, details } = form.elements;
    return { screen: screen.value, topic: topic.value, details: details.value };
  }

  function persist() {
    draft = formDraft();
    status.textContent = '';
    copyArea.hidden = true;
    clearDraft.hidden = !draft.details.trim();
    try {
      if (draft.details.trim()) sessionStorage.setItem(draftKey, JSON.stringify(draft));
      else sessionStorage.removeItem(draftKey);
    } catch {}
  }

  async function handOff(event) {
    event.preventDefault();
    const input = formDraft();
    if (!input.details.trim()) {
      status.textContent = 'Describe what you’d like us to change.';
      form.elements.details.focus();
      return;
    }
    const message = compose(input);
    const channel = event.submitter?.value;
    if (channel === 'email') {
      status.textContent = 'Send the prepared message from your email app.';
      const subject = 'Newmarket app feedback — ' + screens[input.screen];
      location.href = `mailto:${reviewer.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
    } else if (channel === 'copy') {
      try {
        await navigator.clipboard.writeText(message);
        status.textContent = 'Suggestion copied.';
      } catch {
        copyArea.hidden = false;
        copyArea.value = message;
        copyArea.select();
        status.textContent = 'The message is ready to copy.';
      }
    } else {
      status.textContent = 'Tap Send in WhatsApp to deliver your suggestion.';
      window.open(`${reviewer.whatsapp}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    }
  }

  function build() {
    dialog = document.createElement('dialog');
    dialog.id = 'newmarket-suggestions';
    dialog.className = 'suggestion-dialog';
    dialog.setAttribute('aria-labelledby', 'suggestion-title');
    dialog.setAttribute('aria-describedby', 'suggestion-description');
    dialog.innerHTML = `
      <header class="suggestion-heading">
        <div>
          <p class="eyebrow">Newmarket review</p>
          <h2 id="suggestion-title">What should change?</h2>
        </div>
        <button class="tour-icon" type="button" data-close-suggestion aria-label="Close suggestions">${icon('close')}</button>
      </header>
      <form class="suggestion-form">
        <p id="suggestion-description">Tell Carter Digitals what to change, redesign or fix.</p>
        <div class="suggestion-fields">
          <div class="suggestion-field">
            <label for="suggestion-screen">Screen</label>
            <select id="suggestion-screen" name="screen">${Object.entries(screens).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select>
          </div>
          <div class="suggestion-field">
            <label for="suggestion-topic">Feedback type</label>
            <select id="suggestion-topic" name="topic">${topics.map(label => `<option>${label}</option>`).join('')}</select>
          </div>
        </div>
        <div class="suggestion-field">
          <label for="suggestion-details">What would you change?</label>
          <textarea id="suggestion-details" name="details" rows="5" maxlength="1200" required placeholder="Describe what you saw and what you’d like to see instead."></textarea>
        </div>
        <p class="suggestion-hint">Your message opens in WhatsApp or email for you to send. The draft stays in this tab.</p>
        <div class="suggestion-actions">
          <button type="submit" name="channel" value="whatsapp" class="tour-primary">${icon('chat')} Open WhatsApp</button>
          <button type="submit" name="channel" value="email" class="tour-secondary">${icon('mail')} Open email</button>
          <button type="submit" name="channel" value="copy" class="tour-text-button">Copy message</button>
        </div>
        <p class="suggestion-status" role="status"></p>
        <textarea class="suggestion-copy-area" aria-label="Message to copy" readonly hidden></textarea>
        <button type="button" class="tour-text-button suggestion-clear" hidden>Clear draft</button>
      </form>`;
    form = dialog.querySelector('form');
    status = dialog.querySelector('.suggestion-status');
    copyArea = dialog.querySelector('.suggestion-copy-area');
    clearDraft = dialog.querySelector('.suggestion-clear');
    dialog.querySelector('[data-close-suggestion]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => launcher.focus({ preventScroll: true }));
    form.addEventListener('input', persist);
    form.addEventListener('submit', handOff);
    clearDraft.addEventListener('click', () => {
      form.reset();
      form.elements.screen.value = routeScreen();
      persist();
      form.elements.details.focus();
    });
    document.body.append(dialog);
  }

  launcher.addEventListener('click', () => {
    if (!dialog) build();
    form.elements.screen.value = draft.details && Object.hasOwn(screens, draft.screen) ? draft.screen : routeScreen();
    form.elements.topic.value = topics.includes(draft.topic) ? draft.topic : topics[0];
    form.elements.details.value = typeof draft.details === 'string' ? draft.details : '';
    persist();
    dialog.showModal();
  });
}
