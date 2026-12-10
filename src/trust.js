import { mall, places } from './data.js';
import {
  centreTrustPillars, emergencyContacts, provenanceSources, trustMetadata,
} from './mall-experience.js';
import { button, heading, icon, link, pathFor, safe } from './ui.js';

const previewLinks = [
  ['reference', 'About & governance'],
  ['privacy', 'Privacy (POPIA)'],
  ['terms', 'Use & standards'],
  ['accessibility', 'Accessibility'],
  ['support', 'Safety & support'],
];

const mallContact = () => `<div class="detail-actions">
  ${link('tel:' + mall.tel, `${icon('phone')} Call reception · ${mall.phone}`, 'pill primary')}
  ${link('mailto:' + mall.email, `${icon('mail')} Email reception`, 'pill')}
  ${link(mall.website, 'Official mall website', 'pill')}
</div>`;

const appContact = () => link('https://carterdigitals.co.za/contact', 'Contact Carter Digitals about this preview', 'text-link');

const correctionLink = () => link(
  'mailto:' + mall.email + '?subject=' + encodeURIComponent('Newmarket shopper preview: visitor information correction')
    + '&body=' + encodeURIComponent('Page or shop name:\nWhat needs correcting:\n'),
  'Email correction directly',
  'pill',
);

const storeOptions = () => [...places]
  .sort((a, b) => a.name.localeCompare(b.name))
  .map(place => `<option value="${safe(place.name)} (${safe(place.unit ? 'Shop ' + place.unit : 'Centre listing')})">${safe(place.name)}</option>`)
  .join('');

const pages = {
  privacy: {
    title: 'Privacy & POPIA notice',
    intro: 'Transparent data handling on your device and in Promotion Hub.',
    body: () => `
      <section class="trust-summary-grid" aria-label="POPIA privacy highlights">
        <div class="trust-summary-card"><strong>No shopper account needed</strong><p class="muted">Browse stores, routes, hours and promotions without registering or sharing personal contact details.</p></div>
        <div class="trust-summary-card"><strong>On-device storage only</strong><p class="muted">Favourites, My Visit stops, parking notes, photos and display settings remain in this browser.</p></div>
        <div class="trust-summary-card"><strong>One-tap erasure</strong><p class="muted">Clear all saved visit data and local Weekend Pass copies anytime inside Settings.</p></div>
      </section>
      <h2>On your device</h2>
      <p>You can browse without a shopper account. Favourites, saved stops, bookmarked offers, parking notes, optional parking photos and display preferences are saved only in this browser. In Settings, you can clear saved visit data, including local Weekend Pass copies, or restore display defaults.</p>
      <p>Tour progress and suggestion drafts stay in the current browser tab. You can send a suggestion to Carter Digitals through your own WhatsApp or email app.</p>
      <p>${link(pathFor('settings'), 'Open Settings to manage or clear data', 'text-link')}</p>
      <h2>Promotions and Weekend Passes</h2>
      <p>Interaction counts for published campaigns include offer opens, saves, share taps and map taps. A tagged link can identify the poster or campaign placement used. Wayfinding QR links record a count for the printed starting point. Sample offers on the shopper demo do not add to campaign reports or issue passes.</p>
      <p>If you claim a Weekend Pass for a configured campaign, the app sends a random browser identifier. The service stores a pass code, a hash of that identifier, the campaign and any tagged placement, and reservation and redemption details. Clearing saved visit data removes your local copy. The service retains its own audit record.</p>
      <h2>Exhibition enquiries</h2>
      <p>If you submit an exhibition enquiry, the app sends the organisation, dates, contact details and proposal you provide to the mall’s enquiry workspace. Authorised marketing staff use them to review and respond. Only the event name, description, dates and court appear in public exhibition listings. Sample enquiries stay in the current browser tab.</p>
      <h2>Promotion Studio & audit logging</h2>
      <p>Staff sign-in sets an HTTP-only session cookie. Staff accounts include a name, account ID, role and an assigned store where applicable. The Hub maintains a dated audit trail showing who submits or changes a promotion, who approves it and when directory records are updated.</p>
      <h2>Third-party services used by the preview</h2>
      <p>When you open Getting here, embedded maps and 360° Street View imagery load directly from Google. Google explains how it handles information when those features load in its Privacy Policy. If you tap Share on WhatsApp, your device opens WhatsApp with your chosen message.</p>
      <p>${link('https://policies.google.com/privacy', 'Google privacy policy', 'text-link')} · ${link('https://www.google.com/help/terms_maps/', 'Google Maps end user terms', 'text-link')}</p>
      <h2>Privacy & POPIA enquiries</h2>
      <p>For questions about information handled by the app, ${link('https://carterdigitals.co.za/contact', 'contact Carter Digitals', 'text-link')}. For personal information supplied directly to Mall at Newmarket management, contact mall reception on ${safe(mall.phone)}.</p>`,
  },
  terms: {
    title: 'Use & verification standards',
    intro: 'How store listings, trading hours, wayfinding routes and retail offers are governed.',
    body: () => `
      <h2>Independent shopper preview</h2>
      <p>This independent preview is developed as a joint venture between Carter Digitals and Sihle Makama. For official centre notices, lease enquiries or urgent visitor alerts, use Mall at Newmarket’s website or contact reception.</p>
      <h2>Directory verification & mapping</h2>
      <p>Store listings, unit numbers and phone lines are checked against Mall at Newmarket’s published directory (${safe(trustMetadata.auditDate)}). Walking routes and 3D building heights are approximate guidance; follow physical signage and centre staff directions on site.</p>
      <h2>Google Maps and Street View</h2>
      <p>This app includes Google Maps features and content, including Street View. Your use of those features and content is subject to the current ${link('https://www.google.com/help/terms_maps/', 'Google Maps End User Additional Terms of Service', 'text-link')} and ${link('https://policies.google.com/privacy', 'Google Privacy Policy', 'text-link')}.</p>
      <p>Google Maps and Street View are third-party services. Google and its imagery providers retain their rights in the imagery and map content. The app does not transfer any rights to that content.</p>
      <h2>Data provenance</h2>
      <div class="trust-table-wrap"><table class="trust-table"><thead><tr><th scope="col">Dataset</th><th scope="col">Verification</th><th scope="col">Coverage</th></tr></thead>
      <tbody>${provenanceSources.map(row => `<tr><th scope="row">${safe(row.source)}</th><td>${safe(row.cadence)}</td><td>${safe(row.scope)}</td></tr>`).join('')}</tbody></table></div>
      <h2>Retailer promotions & Weekend Passes</h2>
      <p>Check the participating store, campaign dates, redemption instructions and exclusions on each offer. Age-restricted retail (including liquor, nicotine kiosks and gaming venues) requires valid South African ID in store under applicable legislation.</p>
      ${mallContact()}`,
  },
  accessibility: {
    title: 'Accessibility and access',
    intro: 'Find a map format that works for you or ask reception about step-free facilities.',
    body: () => `
      <h2>Using the shopper app</h2>
      <p>Switch between the 3D viewport and Original 2D plan in the map toolbar, or open the published mall floor plan PDF. In Settings you can enlarge text size, switch to high-contrast dark mode, reduce motion and pause carousel autoplay.</p>
      <div class="detail-actions">${link(pathFor('service', 'accessibility'), `${icon('access')} Step-free & family access guide`, 'pill primary')}${link(pathFor('navigate'), 'Open mall map', 'pill')}${link(mall.map, 'Published floor plan (PDF)', 'pill')}${link(pathFor('settings'), 'Display & motion settings', 'pill')}</div>
      <h2>Planning accessible access on site</h2>
      <p>Mall at Newmarket is a ground-level open-air centre with step-free concourse access from surface parking. Reception can confirm current information about wheelchair assistance, accessible bays and family changing facilities.</p>
      ${mallContact()}
      <p>${appContact()}</p>`,
  },
  support: {
    title: 'Centre safety, help & corrections',
    intro: 'Reach Mall at Newmarket reception, emergency services or report an inaccurate store listing.',
    body: () => `
      <h2>Emergency, security & centre control</h2>
      <div class="trust-emergency-grid">${emergencyContacts.map(item => `<article class="trust-emergency-card">
        <p class="eyebrow">${safe(item.label)}</p>
        <h3>${link('tel:' + item.tel, safe(item.number), 'trust-emergency-number')}</h3>
        <p class="muted">${safe(item.detail)}</p>
      </article>`).join('')}</div>
      <h2>Operational confidence</h2>
      <div class="trust-pillars-grid">${centreTrustPillars.map(pillar => `<article class="trust-pillar-card">
        <span class="trust-pillar-icon">${icon(pillar.icon)}</span>
        <div><h3>${safe(pillar.title)}</h3><p class="muted">${safe(pillar.detail)}</p></div>
      </article>`).join('')}</div>
      <h2>Submit a listing correction or visitor report</h2>
      <p>Spot changed store hours, a new unit number or a facility issue? Prepare a structured report for reception.</p>
      <form id="trust-feedback-form" class="form-card">
        <label>Topic
          <select name="topic" required>
            <option value="Store hours or phone correction">Store hours or phone correction</option>
            <option value="Shop number or map pin correction">Shop number or map pin correction</option>
            <option value="Accessibility, parking or safety feedback">Accessibility, parking or safety feedback</option>
            <option value="Promotion or Weekend Pass query">Promotion or Weekend Pass query</option>
          </select>
        </label>
        <label>Store or area <small>(optional)</small>
          <select name="store">
            <option value="General centre / public area">General centre / public area</option>
            ${storeOptions()}
          </select>
        </label>
        <label>What needs attention?
          <textarea name="details" rows="3" maxlength="400" required placeholder="Example: Store closes at 17:00 on Saturdays or moved near Entrance B"></textarea>
        </label>
        <div class="detail-actions">
          <button type="submit" class="pill primary">${icon('mail')} Email reception</button>
          ${button('copy-trust-report', `${icon('check')} Copy formatted report`, 'pill')}
          ${correctionLink()}
        </div>
      </form>
      <h2>Mall reception & location</h2>
      <p>Corner of Heidelberg Road and Ring Road East, Newmarket Park, Alberton.</p>
      ${mallContact()}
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
      <span>Directory audited ${safe(trustMetadata.auditShort)} · ${safe(trustMetadata.jurisdiction)} · Security & reception ${safe(trustMetadata.securityLine)}</span>
      <span class="provenance-sub">Independent shopper preview by Carter Digitals and Sihle Makama</span>
    </div>
    <nav aria-label="Privacy, governance and visitor support">
      ${previewLinks.map(([page, label]) => link(pathFor(page), label, 'text-link')).join('')}
      ${button('open-suggestions', 'App suggestions', 'text-link', 'aria-haspopup="dialog" aria-controls="newmarket-suggestions"')}
    </nav>
  </footer>`;
}
