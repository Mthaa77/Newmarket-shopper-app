import { today } from './campaigns.js';
import { metrics, placementTypes, reportRows } from './campaign-report.js';
import { findPlace } from './data.js';
import { safe } from './ui.js';
import { wayfindingPoints } from './wayfinding-points.js';

const pointOptions = () => wayfindingPoints.map(point => `<option value="${point.id}">${safe(point.title)}</option>`).join('');
export const placementPath = p => `/p/${p.campaign}?s=${p.id}`;
export const reportStoreName = id => findPlace(id)?.name ?? id;

function shareKit(path, label, whatsapp) {
  const url = new URL(path, location.href).href;
  const qr = '/api/wayfinding?qr=' + encodeURIComponent(path);
  return `<div class="studio-share-kit"><img width="140" height="140" src="${qr}" alt="Scannable QR code for ${safe(label)}">
    <div><label>Share link<input readonly value="${safe(url)}" data-share-link></label><div class="detail-actions">
    <button type="button" class="pill" data-action="copy-studio-link">Copy link</button><a class="pill" href="${qr}" download="newmarket-${path.split('/').at(-1).replace(/[^a-z0-9]+/gi,'-')}.svg">Download QR</a>
    ${whatsapp ? `<a class="pill" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(label + ' · Mall at Newmarket ' + url)}">Share on WhatsApp</a>` : ''}</div></div></div>`;
}

export function studioTools(campaigns, { report, chosenCampaign, latestPlacement, signPoint }) {
  const approved = campaigns.filter(campaign => campaign.status === 'approved');
  const rows = report ? reportRows(campaigns, report.placements, report.activity, chosenCampaign) : [];
  const selected = id => id === chosenCampaign ? ' selected' : '';
  const points = wayfindingPoints.map(point => ({
    ...point, opens: report?.activity?.['map-entry:' + point.id] || 0,
  }));
  const hasActivity = rows.some(row => Object.values(row.counts).some(Boolean)) || points.some(point => point.opens);
  const latestCampaign = latestPlacement && campaigns.find(campaign => campaign.id === latestPlacement.campaign);
  return `<div class="studio-tools">
    <section class="studio-panel" aria-labelledby="campaign-links-title">
      <h2 id="campaign-links-title">Campaign links and QR posters</h2>
      <p>Create a different link for each entrance poster, tenant counter or WhatsApp campaign.</p>
      ${approved.length ? `<form id="studio-placement" class="campaign-form studio-fields">
        <label>Campaign<select name="campaign">${approved.map(c => `<option value="${safe(c.id)}"${latestCampaign?.id === c.id ? ' selected' : ''}>${safe(c.title)}</option>`).join('')}</select></label>
        <label>Placement type<select name="type">${Object.entries(placementTypes).map(([id, title]) => `<option value="${id}">${title}</option>`).join('')}</select></label>
        <label>Placement name<input name="label" maxlength="80" placeholder="e.g. Heidelberg Road poster" required></label>
        <label>Map starting point<select name="point"><option value="">No fixed starting point</option>${pointOptions()}</select></label>
        <button class="pill primary">Generate tracked link</button>
      </form>` : '<p>Approve a campaign to generate its first tracked link.</p>'}
      ${latestCampaign ? shareKit(placementPath(latestPlacement), latestCampaign.title, true) : ''}
      ${report?.placements.length ? `<ul class="studio-placement-list">${report.placements.map(p => `<li><button type="button" class="text-link" data-promo="show-placement" data-id="${p.id}">${safe(p.label)}</button> <span>${safe(placementTypes[p.type])} · ${safe(campaigns.find(c => c.id === p.campaign)?.title || '')}</span></li>`).join('')}</ul>` : ''}
    </section>
    <section class="studio-panel" aria-labelledby="weekly-report-title">
      <h2 id="weekly-report-title">Weekly campaign report</h2>
      <p>Seven days ending on the selected date, in South African time. A staff-confirmed redemption records use of the pass.</p>
      <form id="studio-report" class="campaign-form studio-fields">
        <label>Week ends<input type="date" name="end" value="${safe(report?.ends || today())}" max="${today()}" required></label>
        <label>Report campaign<select name="campaign"><option value="">All campaigns</option>${campaigns.map(c => `<option value="${safe(c.id)}"${selected(c.id)}>${safe(c.title)}</option>`).join('')}</select></label>
        <button class="pill">Update report</button>
        <button type="button" class="pill" data-action="download-campaign-report"${rows.length ? '' : ' disabled'}>Download CSV</button>
      </form>
      ${report ? `<p class="studio-report-period">${safe(report.starts)} to ${safe(report.ends)}${hasActivity ? '' : ' · No activity recorded for this view yet.'}</p>` : ''}
      ${rows.length ? `<div class="studio-report-scroll" role="region" aria-label="Campaign activity by placement" tabindex="0">
        <table class="studio-report"><thead><tr><th scope="col">Campaign / placement</th>${Object.values(metrics).map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
          <tbody>${rows.map(({ campaign, source, counts }) => `<tr><th scope="row">${safe(source.title)}<small>${safe(campaign.title)}${source.type ? ' · ' + safe(source.type) : ''}</small></th>${Object.keys(metrics).map(key => `<td>${counts[key]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
    </section>
    <section class="studio-panel" aria-labelledby="wayfinding-signs-title">
      <h2 id="wayfinding-signs-title">Wayfinding signs</h2>
      <p>Generate a code that opens the map at a published entrance. Check each sign location and route on site before printing.</p>
      <form id="studio-sign" class="campaign-form studio-fields">
        <label>Sign starting point<select name="point">${wayfindingPoints.map(point => `<option value="${point.id}"${point.id === signPoint ? ' selected' : ''}>${safe(point.title)}</option>`).join('')}</select></label>
        <button class="pill">Show sign QR</button>
      </form>
      ${signPoint ? shareKit('/map/' + signPoint, wayfindingPoints.find(point => point.id === signPoint).title, false) : ''}
      ${report ? `<ul class="studio-placement-list">${points.map(point => `<li><strong>${safe(point.title)}</strong> <span>${point.opens} map ${point.opens === 1 ? 'open' : 'opens'} this week</span></li>`).join('')}</ul>` : ''}
    </section>
  </div>`;
}
