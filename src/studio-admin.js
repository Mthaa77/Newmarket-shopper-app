import { metrics } from './campaign-report.js';
import { places, findPlace, tradingHours, setHoursVerified } from './data.js';
import { saveDirectorySnapshot, loadDirectorySnapshot } from './offline.js';
import { applyDirectory, centreId, hoursFields } from './directory-content.js';
import { refreshShopPins } from './map-layout.js';
import { link, pathFor, safe } from './ui.js';
import { studioPageHeading } from './studio-tools.js';

export const staff = { enabled: false, account: null, accounts: [], audit: [], reviews: [], weekly:null, issued: null };
let directory = {};
export const directoryStatus = { unavailable: false, fetchedAt: null };

export async function studioRequest(body, query = '') {
  if (globalThis.navigator?.onLine === false) throw Error('Staff access is unavailable offline.');
  const response = await fetch('/api/studio' + query, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : {});
  if (response.status === 404 && query === '?session=1') return null;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw Error(data?.error || 'Staff service unavailable.');
  return data;
}

export async function loadRetailer() {
  staff.weekly = null;
  const data = await studioRequest(null,'?retailer=1');
  if (staff.account?.role === 'retailer' && data?.store === staff.account.store) staff.weekly = data;
}

export async function refreshStaff() {
  const data = await studioRequest(null, '?session=1');
  staff.enabled = Boolean(data);
  staff.account = data?.account || null;
  if (staff.account?.role === 'marketing') await loadAdmin();
  if (staff.account?.role === 'retailer') await loadRetailer();
}

export async function loadAdmin() {
  Object.assign(staff, await studioRequest());
}

export async function refreshDirectory() {
  try {
    const response = await fetch('/api/directory');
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
  const result = await studioRequest({ action: 'login', id: id.trim().toLowerCase(), code: code.trim() });
  staff.account = result.account;
  if (staff.account.role === 'marketing') await loadAdmin();
  if (staff.account.role === 'retailer') await loadRetailer().catch(()=>{});
}

export async function signOutAccount() {
  if (staff.enabled && staff.account) await studioRequest({ action: 'logout' });
  Object.assign(staff, { account: null, accounts: [], audit: [], reviews: [], weekly:null, issued: null });
}

export function staffLogin(id, submit) {
  return `<form id="${id}" method="post" class="campaign-form hub-form">
    <label>Staff account ID<input name="id" autocomplete="username" maxlength="80" required></label>
    <label>Personal access code<input type="password" name="code" autocomplete="current-password" maxlength="43" required></label>
    <button class="pill primary">${submit}</button>
  </form>`;
}

export function retailerHome(account) {
  const place = findPlace(account.store);
  const week = staff.weekly?.store === account.store ? staff.weekly : null;
  const summary = week ? `<section class="hub-panel"><h2>Your last seven days</h2><p>${safe(week.starts)} – ${safe(week.ends)} · Interactions across your campaigns</p>
    <div class="hub-stats">${Object.entries(metrics).map(([key,label])=>`<div class="hub-stat"><span>${safe(label)}</span><strong>${Number(week.totals[key])}</strong></div>`).join('')}</div></section>` : '<p>Weekly figures unavailable. Refresh to retry.</p>';
  return studioPageHeading('Retailer workspace', findPlace(account.store)?.name || '') +
    summary + `<div class="hub-detail-grid"><section class="hub-panel"><h2>Check your listing</h2>
    <p>${safe(place?.unit || 'Unit unconfirmed')} · ${safe(place?.phone || 'Phone unconfirmed')}</p>
    ${link(pathFor('place',account.store),'View public details','pill')}
    ${week?.pending ? '<p>Change awaiting marketing review.</p>' : `<form class="campaign-form" id="listing-proposal">
      <input type="hidden" name="id" value="${safe(account.store)}">
      <label>Changes for marketing<textarea name="note" maxlength="500" rows="4" required placeholder="Public hours, shop number or business telephone"></textarea></label>
      <button class="pill primary">Send for review</button></form>`}</section>
      <section class="hub-panel"><h2>Submit an offer</h2><p>Send a campaign to Newmarket marketing for approval.</p>${link(pathFor('submit-promotion', account.store),'Create submission','pill primary')}</section>
      <section class="hub-panel"><h2>Weekend Pass</h2><p>Confirm vouchers at the till for your store.</p>${link(pathFor('redeem-pass', account.store),'Open redemption','pill')}</section>
    </div>`;
}

const storeOptions = selected => [...places].sort((a,b) => a.name.localeCompare(b.name)).map(place =>
  `<option value="${place.id}"${place.id === selected ? ' selected' : ''}>${safe(place.name)}</option>`).join('');

export function directoryView(selected) {
  const place = findPlace(selected);
  const id = place?.id || centreId;
  const revision = directory[id]?.revision || '';
  const hours = place ? place.hours || [] : tradingHours.map(row => row.hours);
  const queue = staff.reviews.map(item=>`<article class="hub-panel">
    <h3>${safe(findPlace(item.id)?.name || item.id)}</h3><p>${safe(item.note)}</p>
    ${link(pathFor('studio','directory',item.id),'Edit listing','pill primary')}
    <form data-studio-form="close-review"><input type="hidden" name="id" value="${safe(item.id)}"><input type="hidden" name="revision" value="${safe(item.revision)}">
    <button class="pill">Close review without publishing</button></form></article>`).join('');
  return studioPageHeading('Directory & hours', 'Publish listing updates directly to the shopper app.') +
    `${queue ? '<h2>Listing requests</h2>'+queue : ''}
      <div class="hub-detail-grid"><section class="hub-panel">
      <form id="directory-select" class="campaign-form"><label>Listing<select name="id">
      <option value="${centreId}">Centre trading hours</option>${storeOptions(id)}</select></label><button class="pill">Open listing</button></form>
      </section><section class="hub-panel"><h2>${safe(place?.name || 'Centre trading hours')}</h2>
      <form id="directory-update" class="campaign-form">
      <input type="hidden" name="id" value="${id}"><input type="hidden" name="revision" value="${safe(revision)}">
      ${place ? `<label>Store name<input name="name" maxlength="100" value="${safe(place.name)}" required></label>
      <div class="studio-fields"><label>Shop or unit<input name="unit" maxlength="35" value="${safe(place.unit)}"></label>
      <label>Public phone<input name="phone" type="tel" maxlength="80" value="${safe(place.phone)}"></label></div>
      <label>Description<textarea name="description" maxlength="400">${safe(place.description)}</textarea></label>
      <p class="hub-form-note">Changing the unit hides the store pin until the map is verified.</p>` : ''}
      <fieldset class="studio-fields studio-hours"><legend>Trading hours</legend>
        ${hoursFields.map((field, index) => `<label>${tradingHours[index].days}<input name="${field}" maxlength="15" placeholder="09:00–18:00 or Closed" value="${safe(hours[index] ?? (index === 3 ? hours[2] : '') ?? '')}" ${place ? '' : 'required'}></label>`).join('')}
      </fieldset>
      <label>Date-specific hours<textarea name="exceptions" maxlength="1000" rows="3" placeholder="2026-12-25 Closed">${safe(Object.entries(directory[id]?.exceptionHours || {}).sort().map(([date, hours]) => date + ' ' + hours).join('\n'))}</textarea></label>
      <p class="hub-form-note">One date per line. Use YYYY-MM-DD followed by hours or Closed.</p>
      <button class="pill primary">Publish update</button></form></section></div>`;
}

export function accountView() {
  const list = staff.accounts.map(account => `<li><div><strong>${safe(account.name)}</strong><small>${safe(account.id)} · ${account.role === 'marketing' ? 'Marketing' : safe(findPlace(account.store)?.name)} · ${account.active ? 'Active' : 'Disabled'}</small></div>
    ${account.id !== staff.account?.id && account.active ? `<form data-studio-form="staff-disable"><input type="hidden" name="id" value="${safe(account.id)}"><button class="pill">Disable</button></form>` : ''}</li>`).join('');
  return studioPageHeading('Staff access', 'Give each person their own account. Retailer access is scoped to one store.') +
    `<div class="hub-detail-grid"><section class="hub-panel"><h2>Issue or reissue access</h2>
      <form id="staff-issue" class="campaign-form">
      <label>Full name<input name="name" maxlength="80" required></label>
      <label>Account ID<input name="id" maxlength="80" placeholder="name or work email" required></label>
      <label>Role<select name="role"><option value="retailer">Retailer</option><option value="marketing">Marketing</option></select></label>
      <label>Store for retailer access<select name="store"><option value="">Choose a store</option>${storeOptions()}</select></label>
      <p class="hub-form-note">Reissuing an account closes its previous sessions.</p>
      <button class="pill primary">Issue personal access code</button></form>
      ${staff.issued ? `<div class="studio-share-kit"><label>Access code for ${safe(staff.issued.account.id)}
        <input readonly data-share-link value="${safe(staff.issued.code)}"></label>
        <button type="button" class="pill" data-action="copy-studio-code">Copy code</button></div>` : ''}</section>
      <section class="hub-panel"><h2>Staff accounts</h2><ul class="studio-admin-list">${list}</ul></section></div>`;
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
