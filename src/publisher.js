import { icon, link, safe } from './ui.js';

// Keep the platform owner distinct from the shopping centre and its tenants.
// Use a packaged mark so loading the app never contacts the publisher.
const mark = '<img class="publisher-mark" src="/public/brand/carter-digitals.png" alt="" width="96" height="96">';
const outside = 'target="_blank" rel="noopener noreferrer"';
export const publisherContact = 'https://carterdigitals.co.za/contact';

export function publisherSignature(label = 'An independent app by') {
  return link('#/reference', mark + '<span><small>' + safe(label) +
    '</small><strong>Carter Digitals</strong></span>' + icon('right'), 'publisher-signature');
}

export function publisherCard() {
  return `<section class="publisher-card" aria-labelledby="publisher-name">
    <div>
      <div class="publisher-title">${mark}
        <div><span>App owner</span><h2 id="publisher-name">Carter Digitals</h2></div>
      </div>
      <p>Carter Digitals owns this independent shopper app, developed in partnership with Sihle Makama. For official centre notices and store enquiries, contact Mall at Newmarket.</p>
      <div class="publisher-links">
        ${link('https://carterdigitals.co.za/', 'carterdigitals.co.za ' + icon('northeast'), '', outside)}
        ${link(publisherContact, 'Contact the team ' + icon('mail'), '', outside)}
      </div>
    </div>
    <nav aria-label="App information">
      ${link('#/privacy', icon('user') + 'Privacy &amp; saved data' + icon('right'))}
      ${link('#/terms', icon('list') + 'Terms &amp; data sources' + icon('right'))}
      ${link('#/support', icon('phone') + 'Mall reception &amp; safety' + icon('right'))}
    </nav>
  </section>`;
}
