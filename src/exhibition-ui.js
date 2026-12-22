import { publishedPreview } from './data.js';
import { courtOptions, exhibitionsView } from './brochure-views.js';
import { courtFor, exhibitionStatuses, publicExhibition, updateExhibition } from './exhibition-records.js';
import { today } from './campaigns.js';
import { calendarFile, dateRange } from './visit-dates.js';
import { pathFor, link, row, safe, section, icon } from './ui.js';

const endpoint = '/api/exhibitions';
const exampleKey = 'newmarket.exhibition-example.v1';
const modeError = 'The exhibition service is unavailable right now.';
const currency = value => 'R' + Number(value).toLocaleString('en-ZA');
let exampleRecord;
const requests = new WeakMap();

async function request(path = '', body) {
  const response = await fetch(endpoint + path, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : { cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !Object.keys(data).length) throw Error(data.error || modeError);
  return data;
}

function getExample() {
  try {
    const value = sessionStorage.getItem(exampleKey);
    return value ? JSON.parse(value) : exampleRecord;
  } catch { return exampleRecord; }
}

function storeExample(record) {
  exampleRecord = record;
  try { sessionStorage.setItem(exampleKey, JSON.stringify(record)); } catch {}
}

const addDays = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0,10);
function createExample(court) {
  const previous = getExample();
  if (previous) return previous;
  const start = addDays(today(), 7);
  const record = {
    id: crypto.randomUUID(), revision: crypto.randomUUID(), court, approvedCourt: court, alternate: '',
    start, end: addDays(start, 3), length: 4, status: 'received', createdAt: new Date().toISOString(),
    organisation: 'Sample exhibitor', contact: 'Example contact', email: 'sample@example.com',
    phone: '', description: 'A product display and demonstrations during mall trading hours.',
  };
  storeExample(record);
  return record;
}

export function exhibitionPanel(id) {
  return `<div data-exhibition-panel="${safe(id)}">${exhibitionsView(id, 'loading')}</div>`;
}

const eventsList = events => section('What’s on at the courts', events.length
  ? `<div class="rows">${events.map(event => row(pathFor('exhibition-event',event.id),'calendar',event.title,
    `${courtFor(event.court)?.name} · ${dateRange(event.start,event.end)}${event.example ? ' · Sample' : ''}`)).join('')}</div>`
  : '<p class="muted">There are no published exhibitions to show yet.</p>');

function eventDetail(event) {
  const court=courtFor(event.court);
  if (!court) return '<p>Exhibition details are unavailable.</p>';
  const happening=event.start<=today() && event.end>=today();
  return `<article class="nm-exhibition">
    <div class="nm-event-photo"><img src="/public/media/brochure/exhibition.webp" alt="The concourse at Mall at Newmarket">
      <p class="nm-event-label">${icon('calendar')} ${event.example?'Sample event':happening?'On today':'Coming up'}</p></div>
    <div class="nm-event-body">
      ${link(pathFor('events'),icon('back')+' Things to do','text-link')}
      <h1>${safe(event.title)}</h1><p>${safe(event.summary)}</p>
      <dl>
        <div><dt>${icon('calendar')} Dates</dt><dd>${dateRange(event.start,event.end)}</dd></div>
        <div><dt>${icon('pin')} Venue</dt><dd>${safe(court.name)}
          <small>${safe(court.landmark)}${court.gate?' · '+safe(court.gate):''}</small></dd></div>
      </dl>
      <div class="detail-actions">
        ${link(pathFor('site-plan','courts',event.court),icon('map')+' Find the court','pill primary')}
        <button type="button" class="pill" data-calendar>${icon('calendar')} Save to calendar</button>
      </div>
      <small class="nm-file-note">Calendar file (.ics)${event.example?' · Demo only':''}</small>
    </div>
  </article>`;
}

function downloadCalendar(event) {
  const content=calendarFile(event,courtFor(event.court));
  const url=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));
  const a=document.createElement('a');
  a.download='Newmarket-'+(event.example?'demo-':'')+event.start+'.ics';
  a.href=url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export function exhibitionEventPlaceholder(id = '') {
  return `<div data-exhibition-events="${safe(id)}"><p role="status">Loading exhibitions…</p></div>`;
}

export function exhibitionStudioPanel(preview,selected) {
  return `<div class="hub-page-head"><div><h1>Exhibition enquiries</h1><p>Review date requests, confirm court bookings and publish shopper events.</p></div>${link(pathFor('exhibitions'),'Explore courts','pill')}</div>
    <section class="hub-panel" data-initial-court="${safe(courtFor(selected)?.id||'2')}" data-exhibition-inbox="${preview ? 'preview' : 'live'}"><p role="status">Loading exhibition enquiries…</p></section>`;
}

function queue(recordList, mode, page, next, court) {
  const counts = Object.entries(exhibitionStatuses).map(([id,label]) =>
    `<span class="chip">${label} · ${recordList.filter(record => record.status === id).length}</span>`).join('');
  const examples=mode==='showcase'?`<aside class="hub-court-demo">
    <div><h2>Rehearse a court booking</h2>
    <p>One saved example per court. No real booking, payment or contact details. Confirm the example to preview it in What’s On.</p></div>
    <form id="exhibition-showcase"><label>Exhibition court<select name="court">${courtOptions(court)}</select></label>
      <button type="submit" class="pill primary">Open sample</button><p role="status" tabindex="-1"></p></form>
    </aside>`:'';
  return `${examples}<p class="muted">${mode === 'preview' ? 'Sample activity stays in this browser tab.' : mode==='showcase'?'Saved demos':'Status totals for this page of enquiries.'}</p>
    <div class="brochure-tabs">${counts}</div>
    ${recordList.length ? recordList.map(record => reviewForm(record, mode)).join('') : mode === 'preview'
      ? `<p>No sample enquiry yet.</p>${link(pathFor('exhibitions'),'Open shopper enquiry','pill primary','target="_blank" rel="noopener"')}
        <form id="exhibition-studio-example" class="brochure-form"><button type="submit" class="pill">Load sample enquiry</button><p role="status"></p></form>`
      : '<p>No exhibition enquiries on this page.</p>'}
    ${page > 1 || next ? `<form id="exhibition-pagination" class="brochure-pagination">
      ${page > 1 ? `<button class="pill" name="page" value="${page - 1}">Previous</button>` : ''}
      <span>Page ${page}</span>${next ? `<button class="pill" name="page" value="${page + 1}">Next</button>` : ''}</form>` : ''}`;
}

function reviewForm(record, mode) {
  const check = (name, label) => `<label class="brochure-check"><input type="checkbox" name="${name}" ${record[name] ? 'checked' : ''}> ${label}</label>`;
  return `<details class="brochure-accordion" ${mode === 'preview' ? 'open' : ''}>
    <summary>${safe(record.organisation)} · ${safe(exhibitionStatuses[record.status])}<small>${safe(record.id.slice(0,8))}</small></summary>
    <div class="brochure-review-content"><p><strong>${safe(courtFor(record.court)?.name)}</strong> · ${dateRange(record.start,record.end)} · ${record.length} days</p>
      ${record.alternate ? `<p>Alternative court · ${safe(courtFor(record.alternate)?.name)}</p>` : ''}
      ${record.length < 4 ? '<p>The requested dates are shorter than the brochure’s recommended minimum.</p>' : ''}
      ${mode==='showcase'?'':`<p>${safe(record.contact)} · <a href="mailto:${safe(encodeURIComponent(record.email).replace('%40', '@'))}">${safe(record.email)}</a>${record.phone ? ' · ' + safe(record.phone) : ''}</p>`}
      <p>${safe(record.description)}</p>
      <form data-exhibition-review="${safe(record.id)}" class="brochure-form">
        <input type="hidden" name="revision" value="${safe(record.revision)}">
        <div class="brochure-fields"><label>Status<select name="status">${Object.entries(exhibitionStatuses).map(([key,label]) =>
          `<option value="${key}" ${record.status === key ? 'selected' : ''}>${label}</option>`).join('')}</select></label>
        <label>Court<select name="approvedCourt">${courtOptions(record.approvedCourt)}</select></label>
        <label>Approved quote (ZAR)<input name="quote" type="number" min="0" max="10000000" step="1" value="${safe(record.quote || '')}"></label></div>
        ${check('contract','Completed contract received')}${check('paid','Payment recorded before setup')}
        <p class="muted">Setup readiness · ${record.contract && record.paid ? 'Contract and payment recorded' : 'Awaiting contract or payment'}</p>
        <label>Public event name<input name="title" maxlength="100" value="${safe(record.title)}"></label>
        <label>Public event description<textarea name="summary" maxlength="300" rows="2">${safe(record.summary)}</textarea></label>
        ${check('published','Publish in What’s On')}${record.quote ? `<p>Recorded quote · ${safe(currency(record.quote))}</p>` : ''}
        <div class="hub-actions"><button type="submit" class="pill primary">Save review</button>
          ${record.published?link(pathFor('exhibition-event',record.id),'View shopper event','pill'):''}</div><p role="status" tabindex="-1"></p>
      </form></div></details>`;
}

async function loadQueue(inbox, page = 1, openId = '', message='Review saved.') {
  try {
    const data = inbox.dataset.exhibitionInbox === 'preview' ? { mode: 'preview', records: [getExample()].filter(Boolean) }
      : await request('?staff=1&page=' + page);
    if (!inbox.isConnected) return;
    if (data.mode === 'preview' && !data.records) data.records = [getExample()].filter(Boolean);
    inbox.dataset.exhibitionInbox = data.mode;
    inbox.dataset.page = String(page);
    inbox.innerHTML = queue(data.records || [], data.mode, page, data.next, inbox.dataset.initialCourt);
    if (openId) {
      const form = [...inbox.querySelectorAll('[data-exhibition-review]')].find(item => item.dataset.exhibitionReview === openId);
      if (form) {
        form.closest('details').open = true;
        showStatus(form, message);
        if (message==='Sample ready.') form.closest('details').scrollIntoView({block:'start'});
      }
    }
  } catch {
    if (inbox.isConnected) inbox.innerHTML = '<p>Exhibition enquiries could not be loaded.</p><form id="exhibition-pagination"><button class="pill" name="page" value="1">Try again</button></form>';
  }
}

export function hydrateExhibitions(root) {
  const panel = root.querySelector('[data-exhibition-panel]');
  const eventPanel = root.querySelector('[data-exhibition-events]');
  const inbox = root.querySelector('[data-exhibition-inbox]');
  if (inbox) void loadQueue(inbox);
  if (!panel && !eventPanel) return;
  if (publishedPreview) {
    if (panel) panel.innerHTML = exhibitionsView(panel.dataset.exhibitionPanel,'unavailable');
    if (eventPanel) eventPanel.innerHTML = eventPanel.dataset.exhibitionEvents ? '<p>Exhibition details are unavailable in this preview.</p>' : eventsList([]);
    return;
  }
  request().then(data => {
    if (panel?.isConnected) panel.innerHTML = exhibitionsView(panel.dataset.exhibitionPanel, data.mode);
    if (!eventPanel?.isConnected) return;
    const sample = data.mode === 'preview' ? getExample() : null;
    const events = sample?.published ? [{ ...publicExhibition(sample), example: true }] : data.events || [];
    const id = eventPanel.dataset.exhibitionEvents;
    const event = events.find(item => item.id === id);
    eventPanel.innerHTML = !id ? eventsList(events) : event ? eventDetail(event)
      : '<p>This exhibition is unavailable.</p>';
    if (event) eventPanel.querySelector('[data-calendar]')?.addEventListener('click',()=>downloadCalendar(event));
  }).catch(() => {
    if (panel?.isConnected) panel.innerHTML = exhibitionsView(panel.dataset.exhibitionPanel, 'unavailable');
    if (eventPanel?.isConnected) eventPanel.innerHTML = '<p>Exhibition listings are temporarily unavailable.</p>';
  });
}

function showStatus(form, message) {
  const status = form.querySelector('[role="status"]');
  if (status) {
    status.textContent = message;
    status.focus();
  }
}

export async function handleExhibitionForm(form, submitter) {
  const submit = submitter || form.querySelector('button');
  if (submit.disabled) return;
  submit.disabled = true;
  const inbox = form.closest('[data-exhibition-inbox]');
  const fields = Object.fromEntries(new FormData(form));
  try {
    if (form.id === 'exhibition-pagination') {
      await loadQueue(inbox, Number(submit.value));
    } else if (form.id === 'exhibition-showcase') {
      const {reference}=await request('',{action:'example',court:fields.court});
      inbox.dataset.initialCourt=fields.court;
      await loadQueue(inbox,1,reference,'Sample ready.');
    } else if (form.id === 'exhibition-studio-example' || form.id === 'exhibition-example') {
      const initial = form.closest('[data-exhibition-panel]')?.dataset.exhibitionPanel;
      const record = createExample(courtFor(initial)?.id || '2');
      if (inbox) await loadQueue(inbox);
      else {
        showStatus(form, `Sample saved in this tab. Reference ${record.id.slice(0,8)}.`);
        if (!form.querySelector('a')) submit.insertAdjacentHTML('afterend', link(pathFor('studio','exhibitions'),'Review sample in Studio','pill'));
      }
    } else if (form.dataset.exhibitionReview) {
      const id = form.dataset.exhibitionReview;
      const body = { ...fields, action: 'review', id, contract: fields.contract === 'on', paid: fields.paid === 'on', published: fields.published === 'on' };
      if (inbox.dataset.exhibitionInbox === 'preview') {
        const stored = getExample();
        const updated = stored?.id === id && updateExhibition(stored, body);
        if (!updated) throw Error('Check the quote, contract and payment before publishing.');
        storeExample(updated);
      } else await request('', body);
      await loadQueue(inbox, Number(inbox.dataset.page || 1), id);
    } else {
      if (fields.end < fields.start) throw Error('The last day must be on or after the first day.');
      if (fields.alternate && fields.alternate === fields.court) throw Error('Choose a different alternative court.');
      const signature = JSON.stringify(fields);
      const previous = requests.get(form);
      const id = previous?.signature === signature ? previous.id : crypto.randomUUID();
      requests.set(form, { id, signature });
      const { reference } = await request('', { ...fields, id, action: 'enquire', rules: fields.rules === 'on' });
      requests.delete(form);
      form.reset();
      if (form.isConnected) showStatus(form, `Enquiry received. Your reference is ${reference}.`);
    }
  } catch (error) {
    if (form.isConnected) showStatus(form, error.message);
  } finally {
    submit.disabled = false;
  }
}
