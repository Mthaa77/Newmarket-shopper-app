import { passSvg } from './pass-qr.js';
import { findPlace } from './data.js';
import { formatPass, holdMinutes, maxPasses, passCode, readPassCode } from './pass-format.js';
import { signInStaff, signOutAccount, staff, staffLogin } from './studio-admin.js';
import { heading, link, pathFor, safe } from './ui.js';

const passEntries = new Map();
const staffSessions = new Map();
const receipts = new Map();
const showLiveResults = () => staff.account?.presenter && staff.account.role==='retailer'
  ? '<button type="button" class="pill primary" data-action="switch-role" data-role="marketing" data-results>Open live results</button>' : '';
const pending = new Map();
globalThis.window?.addEventListener?.('staff-cleared',()=>{
  receipts.clear();
  pending.clear();
  stopPassCamera();
});
let visitor;
let timer;
let camera;

function read(storage, key) {
  try { return window[storage].getItem(key); } catch { return null; }
}

function write(storage, key, value) {
  try {
    if (value) window[storage].setItem(key, value);
    else window[storage].removeItem(key);
  } catch {}
}

function visitorId() {
  if (!visitor) {
    visitor = read('localStorage', 'newmarket.pass.visitor') || crypto.randomUUID();
    write('localStorage', 'newmarket.pass.visitor', visitor);
  }
  return visitor;
}

function savedPass(campaign) {
  if (!passEntries.has(campaign)) {
    try {
      const pass = JSON.parse(read('localStorage', 'newmarket.pass.' + campaign) || 'null');
      if (pass?.campaign === campaign && passCode(pass.code) && Number.isFinite(pass.expiresAt)) {
        passEntries.set(campaign, pass);
      }
    } catch {}
  }
  return passEntries.get(campaign);
}

function savePass(pass) {
  passEntries.set(pass.campaign, pass);
  write('localStorage', 'newmarket.pass.' + pass.campaign, JSON.stringify(pass));
}

const localTime = time => new Intl.DateTimeFormat('en-ZA', {
  hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Johannesburg',
}).format(new Date(time));

export async function passRequest(body, key = '') {
  if (globalThis.navigator?.onLine === false) throw Error('Weekend Pass actions are unavailable offline.');
  const response = await fetch('/api/passes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error || 'Weekend Pass service unavailable.');
    error.status = response.status;
    error.reason = data?.reason;
    throw error;
  }
  return data;
}

export function passPanel(campaign, active) {
  const pass = savedPass(campaign.id);
  if (!pass && (!campaign.passLimit || !active)) return '';
  const held = pass && pass.store === campaign.store && pass.expiresAt > Date.now() && active;
  // Keep pass codes out of image request URLs and HTTP access logs.
  const qr = held && !pass.redeemedAt
    ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(passSvg(location.origin, pass.store, pass.code))
    : '';
  const content = pass?.redeemedAt
    ? `<p role="status"><strong>Redeemed at ${localTime(pass.redeemedAt)} SAST</strong></p>${campaign.presentation?showLiveResults():''}`
    : held ? `<div class="pass-voucher" data-pass-expiry="${pass.expiresAt}">
      <img width="152" height="152" src="${qr}" alt="QR code for staff to scan at the till">
      <div><span class="pass-time" role="timer" aria-live="off"></span><p class="pass-code">${formatPass(pass.code)}</p><p>${campaign.presentation?'Use the demo till':`Show this pass at ${safe(findPlace(pass.store)?.name)}`} before <strong>${localTime(pass.expiresAt)} SAST</strong>.</p>
      ${campaign.presentation && staff.account?.presenter && pass.store==='mugg-and-bean'?`<div class="hub-demo-till">
        <button type="button" class="pill" data-action="copy-pass">Copy code</button>
        <button type="button" class="pill primary" data-action="open-demo-till" data-campaign="${safe(campaign.id)}">Open demo till</button></div>`:''}
      <form id="pass-status"><button class="pill">Check pass status</button></form></div></div>`
    : `<p>${pass ? (active ? 'Your previous pass expired.' : 'This campaign has closed.') : `${campaign.presentation?'Demo only.':'Claim when you’re at the till.'} Your single-use pass is held for up to ${holdMinutes} minutes.`}</p>
      ${active && campaign.passLimit ? '<form id="pass-claim"><button class="pill primary">Claim Weekend Pass</button></form>' : ''}`;
  return `<section class="pass-panel" tabindex="-1" aria-label="Weekend Pass"><h2>Newmarket Weekend Pass</h2>${content}</section>`;
}

export function clearSavedPasses() {
  passEntries.clear();
  visitor = undefined;
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith('newmarket.pass.')) localStorage.removeItem(key);
  } catch {}
}

export async function claimFromPage(campaign, source) {
  const data = await passRequest({ action: 'claim', campaign, visitor: visitorId(), source });
  savePass(data.pass);
  return data.pass;
}

export async function refreshPass(campaign) {
  const pass = savedPass(campaign);
  if (!pass) return '';
  try {
    const data = await passRequest({ action: 'status', code: pass.code, visitor: visitorId() });
    savePass(data.pass);
    return data.pass.redeemedAt ? 'Pass redeemed' : 'Pass is ready to use';
  } catch (error) {
    if (error.reason !== 'expired' && error.reason !== 'missing') throw error;
    savePass({ ...pass, expiresAt: Date.now() });
    return 'This pass has expired';
  }
}

function staffKey(store) {
  return staffSessions.get(store) || read('sessionStorage', 'newmarket.staff.' + store) || '';
}

export function staffView(store, scanned, demoCampaign) {
  const tenant = findPlace(store);
  if (!tenant) return heading('Store unavailable', 'Ask Promotion Hub for the redemption page for your store.');
  const scannedCode = typeof scanned === 'string' ? readPassCode(scanned) : '';
  const title = heading('Redeem a Weekend Pass', tenant.name);
  if (staff.enabled && (staff.account?.role !== 'retailer' || staff.account.store !== store)) {
    return title + (staff.account
      ? '<p>This account cannot redeem vouchers for this store.</p><button type="button" class="pill" data-action="pass-signout">Sign out</button>'
      : staffLogin('pass-staff-login', 'Open redemption'));
  }
  if (!staff.enabled && !staffKey(store)) {
    return title + `<form id="pass-staff-login" method="post" class="campaign-form"><label>Store staff key<input name="secret" type="password" autocomplete="off" required></label><button class="pill primary">Open redemption</button></form>`;
  }
  // Only a presenter can carry a held demo pass into the till on this device.
  // The route carries a campaign ID in memory. Actual redemption still requires
  // a deliberate staff action and the normal server-side pass and store checks.
  const held = demoCampaign && staff.presentation && staff.account?.presenter && staff.account.store===store
    ? savedPass(demoCampaign) : null;
  const prefill = held?.store===store && !held.redeemedAt && held.expiresAt>Date.now();
  const code = prefill ? held.code : scannedCode;
  if (prefill) receipts.delete(store);
  const receipt = receipts.get(store);
  const supportsScan = Boolean(window.BarcodeDetector && navigator.mediaDevices?.getUserMedia);
  return (staff.enabled?link('#/studio','Back to Hub','hub-text-link'):'')+title + `<section class="pass-panel pass-counter">
    ${staff.presentation?'<p class="hub-feedback">Demo till · No in-store value</p>':''}
    ${receipt ? `<div class="pass-receipt ${receipt.alreadyRedeemed ? 'pass-receipt-used' : ''}" role="status">
      <strong>${receipt.alreadyRedeemed ? 'Already redeemed' : 'Redemption confirmed'}</strong>
      <p>${formatPass(receipt.pass.code)} · ${localTime(receipt.pass.redeemedAt)} SAST</p>
      <p>${receipt.alreadyRedeemed ? 'This pass has already been used.' : staff.presentation?'Test redemption recorded. No discount applies.':'Apply the offer at the till.'}</p>
      ${staff.account?.presenter ? `<div class="hub-actions">${link(pathFor('promotion',receipt.pass.campaign),'Check shopper pass','hub-text-link')}${showLiveResults()}</div>` : ''}</div>` : ''}
    <p>${prefill?'The pass from this device is ready. Check the code and confirm to record one demo redemption.':'Enter the code shown on the shopper’s phone, or open the shopper QR with your phone camera.'}</p>
    <form id="pass-redeem" class="campaign-form"><label>Weekend Pass code<input name="code" autocomplete="off" autocapitalize="characters" maxlength="16" placeholder="XXXX-XXXX-XXXX" value="${passCode(code) ? formatPass(code) : ''}" required></label>
      <button class="pill primary">Confirm redemption</button></form>
    ${supportsScan ? '<button type="button" class="pill" data-action="pass-camera">Scan with camera</button><div class="pass-camera" hidden><video autoplay muted playsinline></video><button type="button" class="pill" data-action="pass-stop-camera">Close camera</button></div>' : ''}
    ${staff.enabled?'':'<button type="button" class="text-link" data-action="pass-signout">Close staff session</button>'}
  </section>`;
}

export async function staffForm(form, store) {
  const values = Object.fromEntries(new FormData(form));
  if (form.getAttribute('id') === 'pass-staff-login') {
    if (staff.enabled) {
      await signInStaff(values.id, values.code);
      if (staff.account?.role !== 'retailer' || staff.account.store !== store) {
        await signOutAccount();
        throw Error('This staff account is assigned to another workspace.');
      }
      return 'Redemption opened';
    }
    const secret = values.secret.trim();
    await passRequest({ action: 'staff-login', store }, secret);
    staffSessions.set(store, secret);
    write('sessionStorage', 'newmarket.staff.' + store, secret);
    return 'Redemption opened';
  }
  receipts.delete(store);
  const code = readPassCode(values.code);
  if (!passCode(code)) throw new Error('Enter the 12-character code shown on the shopper’s pass.');
  const key = 'newmarket.staff.request.' + store + '.' + code;
  const request = pending.get(key) || read('sessionStorage', key) || crypto.randomUUID();
  pending.set(key, request);
  write('sessionStorage', key, request);
  try {
    const result = await passRequest({ action: 'redeem', store, code, request }, staffKey(store));
    receipts.set(store, result);
    pending.delete(key);
    write('sessionStorage', key, '');
    return result.alreadyRedeemed ? 'Pass was already used' : 'Redemption confirmed';
  } catch (error) {
    if (error.status === 401) await signOutStaff(store);
    throw error;
  }
}

export async function signOutStaff(store) {
  await signOutAccount();
  receipts.delete(store);
  staffSessions.delete(store);
  write('sessionStorage', 'newmarket.staff.' + store, '');
}

export function stopPassCamera() {
  if (camera) {
    camera.stopped = true;
    camera.stream?.getTracks().forEach(track => track.stop());
    camera.panel.hidden = true;
  }
  camera = undefined;
}

export async function scanStaffPass(root, store) {
  if (camera) return;
  const panel = root.querySelector('.pass-camera');
  const video = panel.querySelector('video');
  const session = { panel };
  camera = session;
  try {
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } });
    session.stream = stream;
    if (session.stopped) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    panel.hidden = false;
    video.srcObject = stream;
    await video.play();
    while (!session.stopped) {
      const results = await detector.detect(video);
      for (const { rawValue } of results) {
        let target;
        try { target = new URL(rawValue); } catch { continue; }
        const [, action, targetStore, code] = target.hash.split('/');
        if (target.origin !== location.origin || action !== 'redeem-pass' || !passCode(code)) continue;
        if (targetStore !== store) {
          stopPassCamera();
          throw new Error('This QR code belongs to another store.');
        }
        const input = root.querySelector('#pass-redeem [name=code]');
        input.value = formatPass(code);
        input.focus();
        stopPassCamera();
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 220));
    }
  } catch (error) {
    const stopped = session.stopped;
    if (camera === session) stopPassCamera();
    if (!stopped || error.message === 'This QR code belongs to another store.') throw error;
  }
}

export function refreshPassTimer(root, rerender) {
  clearTimeout(timer);
  const voucher = root.querySelector('[data-pass-expiry]');
  if (!voucher) return;
  const clock = voucher.querySelector('.pass-time');
  const expiry = Number(voucher.dataset.passExpiry);
  function tick() {
    if (!voucher.isConnected) return;
    const left = expiry - Date.now();
    if (left<=0) return rerender();
    const seconds=Math.ceil(left/1000);
    clock.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+' left';
    clock.classList.toggle('is-urgent',seconds<=60);
    timer = setTimeout(tick,Math.min(left,1000));
  }
  tick();
}

export function passStudio(campaigns, issued, selected, named) {
  const eligible = campaigns.filter(c => ['submitted','approved'].includes(c.status));
  const configured = eligible.find(c => c.id === selected) || eligible[0];
  const stores = [...new Set(eligible.filter(c => c.passLimit).map(c => c.store))];
  return `<section class="studio-panel" aria-label="Weekend Pass management">
    <h2>Weekend Pass setup</h2>
    <p>The campaign’s store, dates and terms apply. Set the voucher limit below, then approve the campaign when it is ready.</p>
    ${eligible.length ? `<form id="pass-settings" class="campaign-form studio-fields">
      <label>Pass campaign<select name="campaign">${eligible.map(c => `<option value="${safe(c.id)}" data-limit="${c.passLimit || 0}"${configured?.id === c.id ? ' selected' : ''}>${safe(c.title)} · ${c.passLimit || 0} vouchers</option>`).join('')}</select></label>
      <label>Voucher limit<input name="limit" type="number" min="0" max="${maxPasses}" step="1" value="${configured.passLimit || 0}" required></label>
      <button class="pill primary">Save voucher limit</button>
    </form>` : `<div class="hub-empty"><h3>Create a campaign first</h3><p>Weekend Passes use the offer’s dates, terms and retailer.</p>${link(pathFor('studio','new'),'Create campaign','pill primary')}</div>`}
    ${named ? link(pathFor('studio','access'), 'Manage retailer accounts', 'pill') : stores.length ? `<form id="pass-staff-key" class="campaign-form studio-fields">
      <label>Redemption store<select name="store">${stores.map(store => `<option value="${safe(store)}" ${(issued?.store || configured?.store) === store ? 'selected' : ''}>${safe(findPlace(store)?.name)}</option>`).join('')}</select></label>
      <button class="pill">Issue staff key</button>
    </form><p class="muted">Issuing a key replaces the previous key for that store. Share the new key privately with authorised staff.</p>` : ''}
    ${issued ? `<div class="studio-share-kit"><div><label>New staff key for ${safe(findPlace(issued.store)?.name)}<input readonly data-share-link value="${safe(issued.key)}" autocomplete="off"></label>
      <div class="detail-actions"><button type="button" data-action="copy-studio-link" class="pill">Copy staff key</button>
      ${link(pathFor('redeem-pass', issued.store), 'Open staff redemption page', 'pill')}</div></div></div>` : ''}
    </section>`;
}
