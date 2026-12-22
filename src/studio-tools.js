import { dateRange } from './visit-dates.js';
import { today } from './campaigns.js';
import { metrics, placementTypes, reportRows } from './campaign-report.js';
import { findPlace } from './data.js';
import { icon, link, pathFor, safe } from './ui.js';
import { wayfindingPoint, wayfindingPoints } from './wayfinding-points.js';

const pointOptions = selected => wayfindingPoints.map(point =>
  `<option value="${point.id}"${selected === point.id ? ' selected' : ''}>${safe(point.title)}</option>`).join('');
export const placementPath = p => `/p/${p.campaign}?s=${p.id}`;
export const reportStoreName = id => findPlace(id)?.name ?? id;
const count = value => value.toLocaleString('en-ZA');

export function studioPageHeading(title, detail, action = '') {
  return `<div class="hub-page-head"><div><h1>${safe(title)}</h1>${detail ? `<p>${safe(detail)}</p>` : ''}</div>${action}</div>`;
}

function shareKit(path, label, whatsapp, presentation=false) {
  const url = new URL(path, location.href).href;
  const qr = '/api/wayfinding?qr=' + encodeURIComponent(path);
  return `<div class="studio-share-kit hub-qr"><img width="140" height="140" src="${qr}" alt="Scannable QR code for ${safe(label)}">
    <div>${presentation?'<p>Demo link · Open on a device with preview access. No in-store value.</p>':''}<label>${presentation?'Preview link':'Share link'}<input readonly value="${safe(url)}" data-share-link></label><div class="hub-actions">
    <button type="button" class="pill primary" data-action="copy-studio-link">Copy link</button>
    ${link(path,'Open link '+icon('arrow'),'pill','target="_blank" rel="noopener"')}
    <a class="pill" href="${qr}" download="newmarket-${path.split('/').at(-1).replace(/[^a-z0-9]+/gi,'-')}.svg">Download QR</a>
    ${whatsapp && !presentation ? link('https://wa.me/?text='+encodeURIComponent(label+' · Mall at Newmarket '+url),'WhatsApp','pill','target="_blank" rel="noopener noreferrer"') : ''}</div></div></div>`;
}

export function placementView(campaigns, { report, latestPlacement, selected, shared, presentation=false }) {
  const approved = campaigns.filter(campaign => campaign.status === 'approved');
  const featured = latestPlacement && (!selected || latestPlacement.campaign === selected) ? latestPlacement : null;
  const selectedCampaign = selected || featured?.campaign;
  const placements = (report?.placements || []).filter(p => !selected || selected === p.campaign);
  const latestCampaign = featured && campaigns.find(c => c.id === featured.campaign);
  const headline = studioPageHeading('Campaign links',presentation?'Test a QR poster or counter link and track which placement shoppers use. Preview access is required.':'Create a QR poster, tenant-counter link or WhatsApp link that records where shoppers came from.');
  const form = shared && approved.length ? `<form id="studio-placement" class="campaign-form hub-form">
    <label>Campaign<select name="campaign">${approved.map(c => `<option value="${safe(c.id)}"${selectedCampaign === c.id ? ' selected' : ''}>${safe(c.title)}</option>`).join('')}</select></label>
    <label>Placement type<select name="type">${Object.entries(placementTypes).map(([id, title]) => `<option value="${id}">${title}</option>`).join('')}</select></label>
    <label>Placement name<input name="label" maxlength="80" placeholder="e.g. Heidelberg Road poster" required></label>
    <label>Map starting point<select name="point"><option value="">No fixed starting point</option>${pointOptions()}</select></label>
    <div class="hub-span"><button class="pill primary">Generate tracked link</button></div>
  </form>` : `<div class="hub-empty"><h3>${shared ? 'Approve a campaign first' : 'Shared storage is required'}</h3>
    <p>${shared ? 'Approved campaigns are available for tracked links.' : 'Tracked links are available in the shared preview.'}</p>
    ${link(pathFor('studio','campaigns','review'),'Review campaigns','pill primary')}</div>`;
  return `${headline}<div class="hub-detail-grid">
    <section class="studio-panel" aria-labelledby="campaign-links-title"><h2 id="campaign-links-title">Create a tracked link</h2>
      ${form}${latestCampaign ? shareKit(placementPath(featured),latestCampaign.title,true,presentation) : ''}</section>
    <section class="studio-panel"><h2>Saved placements</h2>
      ${placements.length ? `<ul class="hub-checklist hub-placement-list">${placements.map(p => `<li><button type="button"
        class="hub-list-action" data-promo="show-placement" data-id="${p.id}" aria-pressed="${featured?.id === p.id}"><span><strong>${safe(p.label)}</strong>
        <small>${safe(placementTypes[p.type])} · ${safe(campaigns.find(c => c.id === p.campaign)?.title || '')}</small></span>${icon('right')}</button></li>`).join('')}</ul>`
        : '<p class="hub-muted">Generated links appear here.</p>'}</section></div>`;
}

export function reportView(campaigns, report, chosenCampaign) {
  const rows = report ? reportRows(campaigns,report.placements,report.activity,chosenCampaign) : [];
  const tally = Object.keys(metrics).map(key => [key,rows.reduce((sum,row) => sum + row.counts[key],0)]);
  const max = Math.max(1,...tally.map(([,value])=>value));
  const headline = studioPageHeading('Reports','Compare a seven-day period in South African time. Redemptions are confirmed by store staff.');
  return `${headline}<section class="studio-panel" aria-labelledby="weekly-report-title">
    <div class="hub-panel-head"><h2 id="weekly-report-title">Weekly campaign report</h2>
      ${report ? `<p>${dateRange(report.starts,report.ends)}</p>` : ''}</div>
    ${report ? `<form id="studio-report" class="campaign-form studio-fields">
      <label>Week ends<input type="date" name="end" value="${safe(report.ends)}" max="${today()}" required></label>
      <label>Report campaign<select name="campaign"><option value="">All campaigns</option>${campaigns.map(c =>
        `<option value="${safe(c.id)}"${c.id === chosenCampaign ? ' selected' : ''}>${safe(c.title)}</option>`).join('')}</select></label>
      <button class="pill primary">Update report</button>
      <button type="button" class="pill" data-action="download-campaign-report"${rows.length ? '' : ' disabled'}>Download CSV</button>
    </form>` : '<p>Weekly reporting is available in the shared workspace.</p>'}
    ${rows.length ? `<dl class="hub-report-metrics">${tally.map(([key,value])=>`<div><dt>${metrics[key]}</dt><dd>${count(value)}</dd>
      <span aria-hidden="true" style="--report-width:${value/max*100}%"></span></div>`).join('')}</dl>
      <div class="studio-report-scroll" role="region" aria-label="Campaign activity by placement" tabindex="0">
      <table class="studio-report"><thead><tr><th scope="col">Campaign / placement</th>${Object.values(metrics).map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead>
        <tbody>${rows.map(({campaign,source,counts})=>`<tr><th scope="row">${safe(source.title)}<small>${safe(campaign.title)}${source.type ? ' · '+safe(source.type) : ''}</small></th>${Object.keys(metrics).map(key=>`<td>${counts[key]}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      : report ? `<div class="hub-empty"><span class="hub-empty-icon">${icon('list')}</span><h3>No campaigns in this report</h3>
        <p>Campaigns and their placement activity appear here as you use the hub.</p>${link(pathFor('studio','campaigns'),'Open campaigns','pill')}</div>` : ''}
    </section>`;
}

export function signView(report, selected, shared) {
  const point = wayfindingPoint(selected);
  return studioPageHeading('Wayfinding','Create entrance QR signs that open the shopper map at the correct starting point.')+
    `<div class="hub-detail-grid"><section class="studio-panel" aria-labelledby="wayfinding-signs-title">
      <h2 id="wayfinding-signs-title">Generate entrance sign</h2>
      ${shared ? `<form id="studio-sign" class="campaign-form studio-fields">
        <label>Sign starting point<select name="point">${pointOptions(point?.id)}</select></label>
        <button class="pill primary">Show sign QR</button></form>
      ${point ? shareKit('/map/'+point.id,point.title,false) : ''}` : '<p>Printable QR signs are available in the shared preview.</p>'}
      <p class="hub-muted">Check the sign location and walking route on site before printing.</p>
    </section><section class="studio-panel"><h2>Published entrances</h2>
      <ul class="hub-checklist hub-entrances">${wayfindingPoints.map(item=>`<li>${link(pathFor('navigate','from',item.id),
      `<span class="hub-entrance-letter">${item.label}</span><span><strong>${safe(item.name)}</strong>
        <small>${report ? (report.activity['map-entry:'+item.id] || 0)+' map opens in the report period' : 'View on shopper map'}</small></span>${icon('right')}`)}</li>`).join('')}</ul>
    </section></div>`;
}
