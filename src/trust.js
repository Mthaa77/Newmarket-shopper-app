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
    intro: 'How this independent preview handles information.',
    body: () => `
      <h2>Information saved in this browser</h2>
      <p>Favourite shops, saved stops, bookmarked offers, Weekend Pass codes, parking notes, display preferences and whether you’ve seen the shopper tour stay in this browser. You can clear visit data in Settings and restore display defaults separately. Browsing and saving a visit require no shopper account.</p>
      <p>${link(pathFor('settings'), 'Open Settings', 'text-link')}</p>
      <h2>Information sent to services</h2>
      <p>The app sends offer opens, saves, WhatsApp share taps and map taps to update aggregate campaign counters. A tagged poster or campaign link carries a placement code, which this tab remembers for the visit. Wayfinding signs count map opens by published starting point. Promotion Studio sends retailer submissions, including offer text and any uploaded cover image, for review. Approved campaign content may be shown publicly.</p>
      <p>Weekend Passes use a random browser identifier to recognise a retry. The service records the campaign, placement, reservation expiry and redemption time. Reservation limits use a short-lived, hashed connection identifier where available.</p>
      <p>Vercel serves the app and its API. Upstash stores campaign records and counters. Hosting and connectivity services may handle request information such as IP addresses. Opening an external link, emailing reception or choosing to share on WhatsApp takes you to a separate service.</p>
      <h2>Questions about your information</h2>
      <p>Contact the preview developer if you have a question or want help accessing, correcting or removing personal information related to this preview. For information held by the mall through its own channels, contact mall reception.</p>
      <p>${appContact()}</p>`,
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
      <img src="public/brand/wordmark-navy.png" width="588" height="147" loading="lazy" alt="Mall at Newmarket">
      <span>Independent preview by Carter Digitals and Sihle Makama</span>
    </div>
    <nav aria-label="Privacy and visitor support">
      ${previewLinks.map(([page, label]) => link(pathFor(page), label, 'text-link')).join('')}
    </nav>
  </footer>`;
}
