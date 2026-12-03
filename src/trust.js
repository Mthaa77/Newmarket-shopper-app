import { mall } from './data.js';
import { heading, link, pathFor, safe } from './ui.js';

const previewLinks = [
  ['reference', 'About this preview'],
  ['privacy', 'Privacy'],
  ['terms', 'Use of this preview'],
  ['accessibility', 'Accessibility'],
  ['support', 'Help and feedback'],
];

const mallContact = () => `<div class="detail-actions">
  ${link('tel:' + mall.tel, 'Call reception', 'pill primary')}
  ${link('mailto:' + mall.email, 'Email reception', 'pill')}
  ${link(mall.website, 'Official mall website', 'pill')}
</div>`;

const appContact = () => link('https://carterdigitals.co.za/contact', 'Contact Carter Digitals about this preview', 'text-link');

const correctionLink = () => link(
  'mailto:' + mall.email + '?subject=' + encodeURIComponent('Newmarket shopper preview: visitor information correction')
    + '&body=' + encodeURIComponent('Page or shop name:\nWhat needs correcting:\n'),
  'Report incorrect visitor information',
  'pill',
);

const pages = {
  privacy: {
    title: 'Privacy notice',
    intro: 'What this independent shopper demo saves and shares.',
    body: () => `
      <h2>On your device</h2>
      <p>You can browse without a shopper account. Favourites, saved stops, bookmarked offers, parking notes and display preferences are saved in this browser. In Settings, you can clear saved visit data, including local Weekend Pass copies, or restore display defaults.</p>
      <p>${link(pathFor('settings'), 'Open Settings', 'text-link')}</p>
      <h2>Promotions and Weekend Passes</h2>
      <p>Interaction counts for published campaigns include offer opens, saves, share taps and map taps. A tagged link can identify the poster or campaign placement used. Wayfinding QR links record a count for the printed starting point. Sample offers on the shopper demo do not add to campaign reports or issue passes.</p>
      <p>If you claim a Weekend Pass for a configured campaign, the app sends a random browser identifier. The service stores a pass code, a hash of that identifier, the campaign and any tagged placement, and reservation and redemption details. Clearing saved visit data removes your local copy. The service retains its own record.</p>
      <h2>Promotion Studio</h2>
      <p>Staff sign-in sets a session cookie. Staff accounts include a name, account ID, role and an assigned store where applicable. The Studio logs who submits or changes a promotion, who approves it and when. Submitted offer text and images are stored for review. Published offer details and covers can be seen by shoppers.</p>
      <h2>Services used by the demo</h2>
      <p>Vercel hosts the demo and its API. The app uses Upstash Redis to store campaign, pass and Studio records. The Getting here screen embeds Google Maps, so your browser connects to Google when the map loads. If you choose to share an offer or visit via WhatsApp, the app opens WhatsApp with the link and accompanying text.</p>
      <p>${link('https://policies.google.com/privacy', 'Google privacy policy', 'text-link')}</p>
      <h2>Questions about this demo</h2>
      <p>For questions about information handled by the app, ${link('https://carterdigitals.co.za/contact', 'contact Carter Digitals', 'text-link')}. For information you supplied directly to Mall at Newmarket, contact mall reception.</p>`,
  },
  terms: {
    title: 'Use of this preview',
    intro: 'Store information, maps and retail promotions.',
    body: () => `
      <h2>Independent shopper preview</h2>
      <p>This independent preview is a joint venture between Carter Digitals and Sihle Makama. For official visitor notices, use Mall at Newmarket’s website or contact reception.</p>
      <h2>Plan your visit</h2>
      <p>Trading hours, shop units and routes can change. The map provides a general reference. Use on-site signage and staff directions during your visit.</p>
      <h2>Retailer promotions</h2>
      <p>Check the participating branch, dates, redemption instructions and exclusions on each offer. Ask the participating retailer about availability and reception for help with a listing.</p>
      ${mallContact()}`,
  },
  accessibility: {
    title: 'Accessibility and access',
    intro: 'Find a map format that works for you or ask reception about accessible facilities.',
    body: () => `
      <h2>Using the shopper app</h2>
      <p>Use Original 2D in the map controls, or open the published mall floor plan. In Settings you can adjust text size, reduce motion and turn off autoplay.</p>
      <div class="detail-actions">${link(pathFor('navigate'), 'Open mall map', 'pill primary')}${link(mall.map, 'Published floor plan (PDF)', 'pill')}${link(pathFor('settings'), 'Display and motion settings', 'pill')}</div>
      <h2>Planning accessible access</h2>
      <p>Reception can confirm current information about entrances, accessible parking and facilities. For an accessibility issue with the app itself, tell the preview developer which page or control you were trying to use.</p>
      ${mallContact()}
      <p>${appContact()}</p>`,
  },
  support: {
    title: 'Help and feedback',
    intro: 'Contact Mall at Newmarket reception for visitor information and help with retail offers.',
    body: () => `
      <h2>Mall reception</h2>
      <p>Corner of Heidelberg Road and Ring Road East, Newmarket Park, Alberton.</p>
      ${mallContact()}
      <h2>Report a correction</h2>
      <p>Include the listing, shop number or page and describe what should change.</p>
      ${correctionLink()}
      <h2>Report an app issue</h2>
      <p>${appContact()}</p>`,
  },
};

export function trustView(page) {
  const { title, intro, body } = pages[page];
  return heading(safe(title), safe(intro)) + `<article class="trust-content">${body()}</article>`;
}

export function trustFooter() {
  return `<footer class="provenance">
    <div class="provenance-identity">
      <img class="wordmark-on-light" src="public/brand/wordmark-navy.png" width="588" height="147" loading="lazy" alt="Mall at Newmarket">
      <img class="wordmark-on-dark" src="public/brand/wordmark-white.png" width="588" height="147" loading="lazy" alt="Mall at Newmarket">
      <span>Independent preview by Carter Digitals and Sihle Makama</span>
    </div>
    <nav aria-label="Privacy and visitor support">
      ${previewLinks.map(([page, label]) => link(pathFor(page), label, 'text-link')).join('')}
    </nav>
  </footer>`;
}
