import { dateRange } from './visit-dates.js';
import { branchFields, branchDays, branchHours } from './branch-hours.js';
import { active, today } from './campaigns.js';
import { campaignImage } from './image-assets.js';
import { metrics } from './campaign-report.js';
import { places, findPlace, placeLocation, tradingHours, setHoursVerified } from './data.js';
import { saveDirectorySnapshot, loadDirectorySnapshot } from './offline.js';
import { applyDirectory, centreId, hoursFields } from './directory-content.js';
import { refreshShopPins } from './map-layout.js';
import { icon, link, pathFor, safe } from './ui.js';
import { studioPageHeading } from './studio-tools.js';

const signedOut = () => ({account:null, accounts:[], audit:[], reviews:[], weekly:null, issued:null, expiresAt:null});
export const staff = { enabled:false, presentation:false, checking:false, connected:false, syncedAt:0, ...signedOut() };
let sessionEpoch = 0;
let expiryTimer;
let issueTimer;

export function clearStaff() {
  sessionEpoch++;
  clearTimeout(expiryTimer);
  clearTimeout(issueTimer);
  Object.assign(staff,signedOut());
  globalThis.window?.dispatchEvent?.(new Event('staff-cleared'));
}

function acceptSession(data) {
  if (staff.account?.id !== data.account?.id) clearStaff();
  staff.account = data.account;
  staff.expiresAt = data.expiresAt;
  clearTimeout(expiryTimer);
  if (data.expiresAt) expiryTimer = setTimeout(() => {
    window.dispatchEvent(new Event('staff-expired'));
  }, Math.max(0,data.expiresAt-Date.now()));
}

export function concealCode() {
  clearTimeout(issueTimer);
  staff.issued = null;
  document.querySelector('[data-issued-code]')?.remove();
}

export function displayCode(data) {
  clearTimeout(issueTimer);
  staff.issued=data;
  issueTimer=setTimeout(concealCode,60000);
}

let directory = {};
export const directoryStatus = { unavailable: false, fetchedAt: null };

export async function studioRequest(body, query = '') {
  if (globalThis.navigator?.onLine === false) throw Error('Staff access is unavailable offline.');
  let response;
  try {
    response = await fetch('/api/studio' + query, {
      cache:'no-store', signal:AbortSignal.timeout(15000),
      ...(body ? { method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body) } : {}),
    });
  } catch {
    throw Error('Connection interrupted. Check your connection and refresh the Hub before retrying.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    if (response.status === 403 && staff.account && !['login','present'].includes(body?.action)) {
      window.dispatchEvent(new Event('staff-check'));
    }
    throw Error(data?.error || 'Staff service unavailable. Please try again.');
  }
  return data;
}

export async function loadRetailer() {
  staff.weekly = null;
  const data = await studioRequest(null,'?retailer=1');
  if (staff.account?.role === 'retailer' && data?.store === staff.account.store) staff.weekly = data;
}

export async function refreshStaff() {
  const epoch = ++sessionEpoch;
  const data = await studioRequest(null,'?workspace=1');
  if (epoch !== sessionEpoch) return;
  acceptSession(data);
  Object.assign(staff,{connected:true, syncedAt:Date.now(), presentation:Boolean(data.presentation),
    weekly:data.weekly || null, accounts:data.accounts || [], audit:data.audit || [], reviews:data.reviews || []});
  return data;
}

export async function loadAdmin() {
  const epoch = sessionEpoch;
  const data = await studioRequest();
  if (epoch === sessionEpoch && staff.account?.role === 'marketing') Object.assign(staff,data);
}

export async function refreshDirectory() {
  try {
    const response = await fetch('/api/directory',{signal:AbortSignal.timeout(13000)});
    if (!response.ok) throw Error('Directory unavailable');
    const payload = await response.json();
    if (!payload.records || typeof payload.records !== 'object' || Array.isArray(payload.records)) throw Error('Invalid directory');
    directory = payload.records;
    applyDirectory(directory);
    refreshShopPins();
    directoryStatus.unavailable = false;
    directoryStatus.fetchedAt = null;
    setHoursVerified(true);
    if (payload.source === 'live') saveDirectorySnapshot(directory);
  } catch {
    const snapshot = loadDirectorySnapshot();
    if (snapshot) { directory = snapshot.records; applyDirectory(directory); refreshShopPins(); }
    directoryStatus.unavailable = true;
    directoryStatus.fetchedAt = snapshot?.fetchedAt || null;
    setHoursVerified(false);
  }
}

export async function signInStaff(id, code) {
  const result = await studioRequest({action:'login', id:id.trim().toLowerCase(), code:code.trim()});
  clearStaff();
  acceptSession(result);
  window.dispatchEvent(new Event('staff-changed'));
}

export async function signOutAccount() {
  if (staff.enabled && staff.account) await studioRequest({action:'logout'});
  clearStaff();
  window.dispatchEvent(new Event('staff-changed'));
}

export function codeInput(id, label, demo=false) {
  return `<div class="hub-secret"><label for="${id}-code">${label}</label>
    <div><input id="${id}-code" type="password" name="code" autocomplete="current-password"
      autocapitalize="off" spellcheck="false" maxlength="${demo ? 80 : 64}" required
      aria-describedby="${id}-help"><button type="button" data-action="reveal-code"
      aria-label="Show access code" aria-controls="${id}-code" aria-pressed="false">Show</button></div>
    <small id="${id}-help">${demo ? 'Use your private presenter code.' : 'Use your personal code or an 8-digit one-time code.'}</small></div>`;
}

export function staffLogin(id, submit) {
  return `<form id="${id}" method="post" class="campaign-form hub-form hub-signin">
    <label>Staff account ID<input name="id" autocomplete="username" autocapitalize="off"
      spellcheck="false" maxlength="80" required placeholder="Your assigned ID"></label>
    ${codeInput(id,'Access code')}
    <p role="alert" data-form-error hidden></p>
    <button type="submit" class="pill primary">${submit} ${icon('arrow')}</button>
    <details class="hub-help"><summary>Need help signing in?</summary>
      <p>Ask your centre marketing lead for your account ID and a one-time code. Enter both here within 10 minutes. A replacement personal code signs out your previous sessions.</p></details>
  </form>`;
}

export function retailerHome(account) {
  const place = findPlace(account.store);
  const week = staff.weekly?.store === account.store ? staff.weekly : null;
  const offers=[...(week?.offers || [])].sort((a,b)=>
    Number(b.status==='changes')-Number(a.status==='changes') || (b.updatedAt||'').localeCompare(a.updatedAt||''));
  const summary = week ? `<section class="hub-panel"><h2>Your last seven days</h2><p>${dateRange(week.starts,week.ends)} · Store interactions</p>
    <div class="hub-stats">${Object.entries(metrics).map(([key,label])=>`<div class="hub-stat"><span>${safe(label)}</span><strong>${Number(week.totals[key])}</strong></div>`).join('')}</div></section>` : '<p>Weekly figures unavailable. Refresh to retry.</p>';
  const branchDate=day=>new Intl.DateTimeFormat('en-ZA',{day:'numeric',month:'short',timeZone:'Africa/Johannesburg'}).format(new Date(day));
  return `<section class="hub-hero retailer-hero"><div class="hub-hero-photo" aria-hidden="true"></div>
    <div class="hub-hero-content"><span class="hub-kicker">Retailer workspace</span><h1>${safe(place?.name)}</h1>
    <p>${safe(placeLocation(place))} · Mall at Newmarket</p><div class="hub-actions">
    ${link(pathFor('submit-promotion',account.store),icon('plus')+' Submit an offer','pill primary')}
    ${link(pathFor('redeem-pass',account.store),icon('gift')+' Redeem a pass','pill hub-outline')}</div></div></section>
    <div class="hub-overview-grid retailer-overview">
      <section class="hub-panel"><div class="hub-panel-head"><h2>Your offers</h2>
      <button data-action="refresh-studio" class="hub-text-link">Refresh ${icon('swap')}</button></div>
      ${offers.length ? offers.map(c=>{
        const status=active(c)?'live':c.status==='approved'?c.start>today()?'scheduled':'ended':c.status;
        const labels={submitted:'Awaiting review',changes:'Changes requested',live:'Live',withdrawn:'Withdrawn',scheduled:'Scheduled',ended:'Ended'};
        return `<article class="retailer-offer"><img src="${safe(campaignImage(c))}" alt=""><div>
          <span class="hub-status" data-status="${safe(status)}">${safe(labels[status])}</span>
          <h3>${safe(c.title)}</h3><small>${branchDate(c.start)} – ${branchDate(c.end)}</small>
          ${status==='changes'?`<p class="hub-feedback">${safe(c.reviewNote)}</p>${link(pathFor('submit-promotion',account.store,c.id),'Revise offer '+icon('arrow'),'hub-text-link')}`:''}
          ${status==='live'?link(pathFor('promotion',c.id),'View shopper offer '+icon('northeast'),'hub-text-link'):''}</div></article>`;
      }).join(''):'<p>Your submissions will appear here. Marketing reviews each offer before it goes live.</p>'}
      </section>${summary}
    </div>
    <section class="hub-panel hub-store-details"><h2>Check your listing</h2>
    <p>${safe(placeLocation(place))} · ${safe(place?.phone || 'Phone unconfirmed')}</p>
    ${link(pathFor('place',account.store),'View public details','hub-text-link')}
    ${week?.pending ? '<p>Change awaiting marketing review.</p>' : `<form class="campaign-form" id="listing-proposal">
      <input type="hidden" name="id" value="${safe(account.store)}">
      <label>Changes for marketing<textarea name="note" maxlength="500" rows="4" required placeholder="Public hours, shop number or business telephone"></textarea></label>
      <button class="pill primary">Send for review</button></form>`}</section>
    `;
}

const storeOptions = selected => [...places].sort((a,b) => a.name.localeCompare(b.name)).map(place =>
  `<option value="${place.id}"${place.id === selected ? ' selected' : ''}>${safe(place.name)}</option>`).join('');

export function directoryView(selected) {
  const place = findPlace(selected);
  const id = place?.id || centreId;
  const revision = directory[id]?.revision || '';
  const hours = place ? branchHours(place) : tradingHours.map(row => row.hours);
  const fields = place ? branchFields : hoursFields;
  const pending=staff.reviews.find(item=>item.id===id);
  const queue = staff.reviews.filter(item=>item.id!==id).map(item=>`<article class="hub-panel">
    <h3>${safe(findPlace(item.id)?.name || item.id)}</h3><p>${safe(item.note)}</p>
    ${link(pathFor('studio','directory',item.id),'Edit listing','pill primary')}
    <form data-studio-form="close-review"><input type="hidden" name="id" value="${safe(item.id)}"><input type="hidden" name="revision" value="${safe(item.revision)}">
    <button class="pill">Close review without publishing</button></form></article>`).join('');
  return studioPageHeading('Directory & hours', 'Publish listing updates directly to the shopper app.') +
    `${queue ? '<h2>Listing requests</h2>'+queue : ''}
      <div class="hub-detail-grid"><section class="hub-panel">
      <form id="directory-select" class="campaign-form"><label>Listing<select name="id">
      <option value="${centreId}">Centre trading hours</option>${storeOptions(id)}</select></label><button class="pill">Open listing</button></form>
      ${place?link(pathFor('place',id),'View shopper listing '+icon('northeast'),'hub-text-link hub-view-shop','target="_blank" rel="noopener"'):''}
      ${pending?`<div class="hub-request"><h3>Retailer request</h3><p>${safe(pending.note)}</p>
        <form data-studio-form="close-review"><input type="hidden" name="id" value="${safe(id)}"><input type="hidden" name="revision" value="${safe(pending.revision)}">
        <button class="pill">Close without publishing</button></form></div>`:''}
      </section><section class="hub-panel"><h2>${safe(place?.name || 'Centre trading hours')}</h2>
      <form id="directory-update" class="campaign-form">
      <input type="hidden" name="id" value="${id}"><input type="hidden" name="revision" value="${safe(revision)}">
      ${place ? `<label>Store name<input name="name" maxlength="100" value="${safe(place.name)}" required></label>
      <div class="studio-fields"><label>Shop or unit<input name="unit" maxlength="35" value="${safe(place.unit)}"></label>
      <label>Public phone<input name="phone" type="tel" maxlength="80" value="${safe(place.phone)}"></label></div>
      <label>Description<textarea name="description" maxlength="400">${safe(place.description)}</textarea></label>
      <p class="hub-form-note">Changing the unit hides the store pin until the map is verified.</p>` : ''}
      <fieldset class="studio-fields studio-hours"><legend>Trading hours</legend>
        ${fields.map((field, index) => `<label>${place?branchDays[index]:tradingHours[index].days}<input name="${field}" maxlength="15" placeholder="09:00–18:00 or Closed" value="${safe(hours[index] ?? '')}" ${place ? '' : 'required'}></label>`).join('')}
      </fieldset>
      ${place?'<p class="hub-form-note">Leave unconfirmed days blank. Public holiday hours are separate.</p>':''}
      <label>Date-specific hours<textarea name="exceptions" maxlength="1000" rows="3" placeholder="2026-12-25 Closed">${safe(Object.entries(directory[id]?.exceptionHours || {}).sort().map(([date, hours]) => date + ' ' + hours).join('\n'))}</textarea></label>
      <p class="hub-form-note">One date per line. Use YYYY-MM-DD followed by hours or Closed.</p>
      ${pending?`<label class="hub-resolve"><input type="checkbox" checked name="reviewRevision" value="${safe(pending.revision)}"> Resolve this retailer request on publication</label>`:''}
      <button class="pill primary">Publish update</button></form></section></div>`;
}

export function accountView() {
  const list = staff.accounts.map(account => `<li><div><strong>${safe(account.name)}</strong><small>${safe(account.id)} · ${account.role === 'marketing' ? 'Marketing' : safe(findPlace(account.store)?.name)} · ${account.active ? 'Active' : 'Disabled'}</small></div>
    ${account.id !== staff.account?.id && account.active && !account.presenter ? `<div class="hub-actions"><form data-studio-form="staff-pair">
    <input type="hidden" name="id" value="${safe(account.id)}">
    <button class="pill">One-time code</button></form><form data-studio-form="staff-disable"><input type="hidden" name="id" value="${safe(account.id)}"><button class="pill">Disable</button></form></div>` : ''}</li>`).join('');
  return studioPageHeading('Staff access', 'Give each person their own account. Retailer access is scoped to one store.') +
    `${staff.issued ? `<div class="studio-share-kit" data-issued-code>
      <label>${staff.issued.expiresAt?'One-time code':'Personal code'} for ${safe(staff.issued.account.id)}
        <input readonly autocomplete="off" type="password" data-share-link value="${safe(staff.issued.code)}"></label>
      <p>${staff.issued.expiresAt?'Valid once for 10 minutes.':'Save privately now.'} This code hides in 60 seconds or when you leave the page.</p>
      <button type="button" class="pill" data-action="copy-studio-code">Copy code</button>
      <button type="button" class="pill" data-action="show-issued">Show</button>
      <button type="button" class="pill" data-action="hide-issued">Done</button></div>` : ''}
    <div class="hub-detail-grid"><section class="hub-panel"><h2>Issue or reissue access</h2>
      <form id="staff-issue" class="campaign-form">
      <label>Full name<input name="name" maxlength="80" required></label>
      <label>Account ID<input name="id" maxlength="80" placeholder="name or work email" required></label>
      <label>Role<select name="role"><option value="retailer">Retailer</option><option value="marketing">Marketing</option></select></label>
      <label>Store for retailer access<select name="store" required><option value="">Choose a store</option>${storeOptions()}</select></label>
      <p class="hub-form-note">Reissuing an account closes its previous sessions.</p>
      <button class="pill primary">Issue personal access code</button></form>
      </section>
      <section class="hub-panel"><h2>Staff accounts</h2><p>Give an existing team member a single-use code after verifying their identity in person. It expires in 10 minutes.</p><ul class="studio-admin-list">${list}</ul></section></div>`;
}

export function auditView(campaigns) {
  const rows = staff.audit.map(entry => {
    const target = campaigns.find(campaign => campaign.id === entry.target)?.title || findPlace(entry.target)?.name ||
      (entry.target === centreId ? 'Centre trading hours' : entry.target);
    const action = entry.action.replace('.', ' · ').replaceAll('-', ' ');
    const formatted = new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Johannesburg' }).format(new Date(entry.at));
    return `<li><div><strong>${safe(target)}</strong><small>${safe(action)} · ${safe(entry.name)} (${safe(entry.actor)})</small></div><time datetime="${safe(entry.at)}">${safe(formatted)}</time></li>`;
  }).join('');
  return studioPageHeading('Activity', 'Recent campaign, directory and staff changes. Times are shown in South Africa.') +
    `<section class="hub-panel">${rows ? `<ul class="studio-admin-list">${rows}</ul>` : '<p>No staff activity recorded yet.</p>'}</section>`;
}
