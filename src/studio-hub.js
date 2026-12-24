import { publisherSignature } from './publisher.js';
import { hasBranchHours } from './branch-hours.js';
import { exhibitionStudioPanel } from './exhibition-ui.js';
import { active, covers, today } from './campaigns.js';
import { places, findPlace } from './data.js';
import { campaignImage, campaignCover } from './image-assets.js';
import { shopPins } from './map-layout.js';
import { trustMetadata } from './mall-experience.js';
import { icon, link, pathFor, safe } from './ui.js';
import { placementView, reportView, signView, studioPageHeading } from './studio-tools.js';
import { accountView, auditView, directoryView, retailerHome, staff, staffLogin, codeInput } from './studio-admin.js';
import { resultsBoard } from './live-results.js';
import { passStudio } from './weekend-pass.js';

const sections = [
  ['overview','home','Overview'], ['campaigns','tag','Campaigns'], ['links','share','Links & QR codes'],
  ['passes','gift','Weekend Pass'], ['reports','list','Reports'], ['wayfinding','map','Wayfinding'],
  ['retailers','mail','Retailer invites'],
];
const statuses = {live:'Live',submitted:'Awaiting review',changes:'Changes requested',scheduled:'Scheduled',ended:'Ended',withdrawn:'Withdrawn'};

export const studioPath = (...parts) => pathFor('studio',...parts);
const arrow = () => icon('right');
const action = (id, kind, title, style = 'pill') =>
  `<button type="button" class="${style}" data-promo="${kind}" data-id="${safe(id)}">${title}</button>`;
const newCampaign = () => link(studioPath('new'), icon('plus') + ' Create campaign','pill primary');
const hubDate = value => new Intl.DateTimeFormat('en-ZA',{day:'numeric',month:'short',timeZone:'Africa/Johannesburg'}).format(new Date(value+'T12:00:00Z'));
const campaignStatus = campaign => campaign.status === 'approved'
  ? active(campaign) ? 'live' : campaign.start > today() ? 'scheduled' : 'ended'
  : campaign.status;
const badge = status => `<span class="hub-status" data-status="${safe(status)}">${safe(statuses[status])}</span>`;
const tenant = store => findPlace(store)?.name || '';
const orderedInbox = campaigns => [...campaigns].sort((a,b) =>
  Number(b.status === 'submitted') - Number(a.status === 'submitted') || b.start.localeCompare(a.start) || a.title.localeCompare(b.title));
const storeList = () => [...places].sort((a,b) => a.name.localeCompare(b.name));
const number = value => Number(value).toLocaleString('en-ZA');
const time = at => new Intl.DateTimeFormat('en-ZA',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Johannesburg'}).format(new Date(at));
const wordmark = '<img class="wordmark-on-light" src="/public/brand/wordmark-navy.png" width="147" height="37" alt="Mall at Newmarket"><img class="wordmark-on-dark" src="/public/brand/wordmark-white.png" width="147" height="37" alt="Mall at Newmarket">';

function loginView(mode,tab,previewDeployment) {
  const showDemo=staff.presentation && mode==='live';
  const demo=showDemo && tab!=='signin';
  const ready=mode==='live' && (!staff.enabled || staff.connected);
  const headline=demo ? 'Start a presentation' : 'Staff sign-in';
  const example=`<form id="demo-login" method="post" class="campaign-form hub-signin">
    <fieldset><legend>Start as</legend>
      <label><input type="radio" name="role" value="marketing" checked>${icon('layers')} Marketing</label>
      <label><input type="radio" name="role" value="retailer">${icon('storefront')} Retailer</label>
    </fieldset>
    ${codeInput('demo-login','Presenter code',true)}
    <p role="alert" data-form-error hidden></p>
    <button type="submit" class="pill primary">Open demo ${arrow()}</button>
    <small>Sample offers only. You can switch roles during the demo.</small>
  </form>`;
  const form=staff.enabled ? staffLogin('studio-login','Sign in') : `<form id="studio-login" method="post" class="campaign-form hub-signin">
    <label>Marketing access key<input required type="password" name="key" autocomplete="current-password"></label>
    <button class="pill primary">Open Hub ${arrow()}</button></form>`;
  return `<div class="hub-shell hub-gateway">
    <header class="hub-top"><div class="hub-top-inner">
      ${link('#/home',wordmark,'hub-wordmark')}
      ${link('#/home',icon('back')+' Shopper app','hub-exit')}
    </div></header>
    <main class="hub-main" id="main" tabindex="-1">
      <div class="hub-login">
        <div class="hub-welcome">
          ${publisherSignature("A platform by")}
          <span class="hub-kicker">Mall at Newmarket</span>
          <h1>Promotion <em>Hub</em></h1>
          <p>Create offers, review submissions and see how shoppers respond.</p>
        </div>
        <div class="hub-login-panel">
          ${ready ? `${showDemo?`<nav class="hub-login-tabs" aria-label="Sign-in options">
            ${link('#/studio','Presentation','',demo?'aria-current="page"':'')}
            ${link('#/studio/signin','Staff sign-in','',!demo?'aria-current="page"':'')}</nav>`:''}
            <h2>${headline}</h2>
            ${demo ? example : form}` : mode==='loading' || (staff.checking && !staff.connected)
            ? '<p role="status" class="hub-connecting">Connecting to Promotion Hub…</p>'
            : '<h2>Connection unavailable</h2><p>Reconnect to check staff access. You can still explore the mall directory.</p><button type="button" class="pill primary" data-action="retry-studio">Try again</button>'}
          ${previewDeployment?link(studioPath('review'),'Explore centre readiness '+arrow(),'hub-text-link hub-public-review'):''}
        </div>
      </div>
    </main>
  </div>`;
}

function identityBar() {
  const account=staff.account;
  if(!account)return '';
  const retailer=account.role==='retailer';
  return `<div class="hub-identity">
    <span class="hub-who">${icon(retailer?'storefront':'layers')}<span>${account.presenter?'Demo · '+(retailer?'Retailer':'Marketing'):safe(account.name)+' · '+(retailer?'Retailer':'Marketing')}</span></span>
    ${staff.expiresAt?`<small>Session ends ${time(staff.expiresAt)} SAST</small>`:''}
    ${account.presenter?`<button type="button" class="hub-switch" data-action="switch-role" data-role="${retailer?'marketing':'retailer'}">
      ${icon('swap')} <span>Switch to ${retailer?'marketing':'retailer'}</span></button>`:''}
  </div>`;
}


function hubShell(content, current, preview, unlocked) {
  const tabs = staff.enabled ? [
    sections[0], ['live','target','Live results'],
    ...sections.slice(1).filter(([route]) => route !== 'retailers'),
    ['directory','list','Directory & hours'], ['access','info','Staff access'], ['activity','clock','Activity'],
  ] : [...sections];
  if (staff.enabled || preview === 'Device preview') tabs.push(['exhibitions','calendar','Exhibitions']);
  const sidebar = unlocked && staff.account?.role !== 'retailer' ? `<nav class="hub-nav" aria-label="Promotion Hub sections">${tabs.map(([route,glyph,title]) =>
    link(route === 'overview' ? studioPath() : studioPath(route),icon(glyph)+`<span>${title}</span>`,'hub-nav-link',
      current === route ? 'aria-current="page"' : '')).join('')}</nav>` : '';
  return `<div class="hub-shell${sidebar ? ' hub-with-nav' : ''}">
    <header class="hub-top"><div class="hub-top-inner">
      ${link(studioPath(),wordmark,'hub-wordmark')}
      <div class="hub-top-actions">${preview ? `<span class="hub-environment">${preview}</span>` : ''}
        ${link(pathFor('promotions'),'Offers '+icon('northeast'),'hub-exit')}
        ${unlocked && preview !== 'Device preview' ? '<button type="button" class="hub-lock" data-action="lock-studio">Sign out</button>' : ''}</div>
    </div></header>${sidebar}
    <main class="hub-main" id="main" tabindex="-1">${unlocked?identityBar():''}${content}</main>
  </div>`;
}

export function retailerShell(content) {
  return hubShell(`<div class="hub-retailer-task">${content}</div>`,'',staff.presentation?'Shared preview':'',Boolean(staff.account));
}

function hero(campaigns, demoEnabled) {
  const demo = campaigns.find(c => c.demo);
  const demoAction = demo ? link(studioPath('campaigns',demo.id),'Open demo campaign','pill hub-outline')
    : demoEnabled && !staff.presentation ? action('','demo','Try demo campaign','pill hub-outline') : '';
  const review=orderedInbox(campaigns).filter(c=>c.status==='submitted');
  const date=new Intl.DateTimeFormat('en-ZA',{weekday:'long',day:'numeric',month:'long',timeZone:'Africa/Johannesburg'}).format(new Date());
  const activeCount=campaigns.filter(c=>active(c)).length;
  return `<section class="hub-hero"><div class="hub-hero-photo" aria-hidden="true"></div>
    <div class="hub-hero-content"><span class="hub-kicker">${date} · Alberton</span><h1>Promotion <em>Hub</em></h1>
    <p>${review.length?`${review.length} ${review.length===1?'offer needs':'offers need'} your review.`:'Your review queue is clear.'} ${activeCount} live today.</p>
    <div class="hub-actions">${review.length?link(studioPath('campaigns',review[0].id),'Review offer '+arrow(),'pill primary'):''}
      ${review.length ? link(studioPath('new'),icon('plus')+' Create campaign','pill hub-outline') : newCampaign()}${demoAction}</div></div></section>`;
}

function weeklyPanel(week) {
  if (!week?.series) return '';
  const keys = {view:'Offer opens',save:'Saves',map:'Map taps',share:'Share taps',claim:'Pass claims',redeem:'Redemptions'};
  return `<section class="hub-panel hub-insights">
    <div class="hub-panel-head"><h2>Shopper activity</h2>${link(studioPath('reports'),'Full report '+arrow(),'hub-text-link')}</div>
    <div class="hub-graph-controls"><span>Last 7 days · SAST</span>
      <select data-series aria-label="Chart metric">${Object.entries(keys).map(([id,title])=>`<option value="${id}">${title}</option>`).join('')}</select>
    </div>
    ${Object.entries(keys).map(([key,title])=>{
      const values=week.series.map(row=>row.counts[key]);
      const max=Math.max(1,...values);
      const total=values.reduce((sum,n)=>sum+n,0);
      return `<div data-graph="${key}" ${key==='view'?'':'hidden'}>
        <p class="hub-total"><strong>${number(total)}</strong> ${title.toLowerCase()}</p>
        <ol aria-label="${title} by day">${week.series.map(({day},i)=>{
          const weekday=new Intl.DateTimeFormat('en-ZA',{weekday:'short',timeZone:'Africa/Johannesburg'}).format(new Date(day));
          return `<li title="${hubDate(day)} · ${number(values[i])}"><b>${number(values[i])}</b>
            <span style="--level:${values[i]/max}" aria-hidden="true"></span><time datetime="${day}">${weekday}</time></li>`;
        }).join('')}</ol>
        <small>${total?'Counts include repeat interactions.':'No activity yet. Shopper actions appear here after refresh.'}</small>
      </div>`;
    }).join('')}
  </section>`;
}

function queueRows(campaigns) {
  return campaigns.map(c => {
    const state = campaignStatus(c);
    return `<li class="hub-campaign-row" data-hub-campaign data-status="${state}"
      data-search="${safe([c.title,tenant(c.store),c.period,c.passLimit ? 'Weekend Pass' : '',unitFor(c.store)].join(' ').toLowerCase())}">
      ${link(studioPath('campaigns',c.id),`<span class="hub-campaign-name"><img alt="" loading="lazy" src="${safe(campaignImage(c))}"><span><strong>${safe(c.title)}</strong><small>${safe(tenant(c.store))}${c.passLimit ? ' · Weekend Pass' : ''}</small></span></span>
        <span class="hub-campaign-dates">${hubDate(c.start)} – ${hubDate(c.end)}</span>${badge(state)}<span class="hub-row-arrow">${arrow()}</span>`)}
    </li>`;
  }).join('');
}
const unitFor = store => findPlace(store)?.unit || '';

function overview({ campaigns, week, demoEnabled }) {
  const reviewing = campaigns.filter(c => c.status === 'submitted');
  const live = campaigns.filter(c => active(c));
  const totals = Object.entries(week?.activity || {}).reduce((counts,[key,value]) => {
    if (key.endsWith(':claim')) counts.claim += value;
    if (key.endsWith(':redeem')) counts.redeem += value;
    return counts;
  },{claim:0,redeem:0});
  const stats = [
    ['Live campaigns',live.length,studioPath('campaigns','live'),'Active today'],
    ['Awaiting review',reviewing.length,studioPath('campaigns','review'),'Campaign queue'],
    ['Offer opens',week?.series?.reduce((sum,row)=>sum+row.counts.view,0) ?? (week?0:'—'),studioPath('reports'),'Last 7 days'],
    ['Redemptions',week ? totals.redeem : '—',studioPath('reports'),'Last 7 days'],
  ];
  const mappedPins = Object.keys(shopPins).length;
  const withPhone = places.filter(place => Boolean(place.phone)).length;
  const directoryHealth = [
    ['Published listings', number(places.length), 'Directory records'],
    ['Retailer schedules', number(places.filter(p=>hasBranchHours(p)).length), 'At least one day supplied'],
    ['Listing requests', number(staff.reviews.length), 'Awaiting marketing review'],
    ['Mapped shop pins', number(mappedPins), 'Interactive layout coverage'],
    ['Direct tenant lines', number(withPhone), 'With published phone numbers'],
    ['Last directory audit', trustMetadata.auditShort, trustMetadata.propertyOwner],
  ];
  return hero(campaigns,demoEnabled)+`<div class="hub-summary-head"><h2>Campaign summary</h2>
    ${week ? `<button type="button" class="hub-text-link" data-action="refresh-studio">${staff.syncedAt?'Synced '+time(staff.syncedAt)+' · ':''}Refresh ${icon('swap')}</button>` : ''}</div><div class="hub-stats" aria-label="Campaign summary">${stats.map(([label,value,href,detail],i) =>
    link(href,`<span>${icon(['tag','clock','northeast','gift'][i])}${label}</span><strong>${value==='—'?'—':number(value)}</strong><small>${detail}</small>`,'hub-stat')).join('')}</div>
    <div class="hub-overview-grid">
      <section class="hub-panel"><div class="hub-panel-head"><h2>Campaign queue</h2><div class="hub-actions">
      ${link(studioPath('campaigns'),'View all '+arrow(),'hub-text-link')}</div></div>
      ${campaigns.length ? `<ul class="hub-campaign-list">${queueRows(orderedInbox(campaigns).slice(0,5))}</ul>` : `<div class="hub-empty">
        <span class="hub-empty-icon">${icon('calendar')}</span><h3>Your campaign queue is empty</h3>
        <p>Create your first offer or invite a retailer to submit one.</p>${link(studioPath(staff.enabled ? 'access' : 'retailers'),staff.enabled ? 'Manage retailer access' : 'Invite a retailer','pill')}</div>`}</section>
      ${weeklyPanel(week) || `<section class="hub-panel"><h2>Ready to publish?</h2><p>Review a submission, check the dates and approve it to make the offer visible to shoppers.</p>${link(studioPath('campaigns'),'Open queue '+arrow(),'hub-text-link')}</section>`}
    </div>
    ${staff.enabled ? `<details class="hub-panel hub-priorities"><summary>Directory priorities · ${staff.reviews.length} requests</summary>
    ${link(studioPath('directory'),'Review listings','pill primary')}
    <h3>Missing pins or hours</h3>
    ${places.filter(p=>!shopPins[p.id] || !hasBranchHours(p)).map(p=>`<p>${link(studioPath('directory',p.id),safe(p.name),'text-link')} · ${[!shopPins[p.id] && 'Pin',!hasBranchHours(p) && 'Hours'].filter(Boolean).join(' + ')}</p>`).join('')}</details>` : ''}
    <section class="hub-panel hub-trust-panel" aria-label="Directory and governance health">
      <div class="hub-panel-head">
        <div>
          <h2>Directory &amp; governance health</h2>
          <p>Live coverage computed from the active store directory and wayfinding map.</p>
        </div>
        <div class="hub-actions">
          ${staff.enabled ? link(studioPath('directory'), 'Manage directory ' + arrow(), 'hub-text-link') : ''}
          ${staff.enabled ? link(studioPath('activity'), 'Audit log ' + arrow(), 'hub-text-link') : ''}
          ${link(pathFor('support'), 'Safety &amp; support ' + arrow(), 'hub-text-link')}
        </div>
      </div>
      <dl class="hub-trust-metrics">
        ${directoryHealth.map(([label,value,detail]) => `<div><dt>${safe(label)}</dt><dd>${safe(value)}<small>${safe(detail)}</small></dd></div>`).join('')}
      </dl>
    </section>`;
}

function campaignsView(campaigns, selected) {
  const filter = selected === 'review' ? 'submitted' : selected === 'live' ? 'live' : '';
  return studioPageHeading('Campaigns','Review submissions, publish offers and manage scheduled campaigns.',newCampaign())+
    `<section class="hub-panel">
      <div class="hub-filters"><label>Search campaigns<input id="hub-campaign-search" type="search" autocomplete="off" placeholder="Search by offer or retailer"></label>
      <label>Status<select id="hub-campaign-status"><option value="">All statuses</option>${Object.entries(statuses).map(([value,title]) =>
        `<option value="${value}"${filter === value ? ' selected' : ''}>${title}</option>`).join('')}</select></label></div>
      <p class="hub-results" data-hub-results aria-live="polite"></p>
      <ul class="hub-campaign-list">${queueRows(orderedInbox(campaigns))}</ul>
      <div class="hub-empty" data-hub-no-campaigns hidden><span class="hub-empty-icon">${icon('tag')}</span>
        <h3>${campaigns.length ? 'No matching campaigns' : 'No campaigns yet'}</h3><p>${campaigns.length ? 'Try a different search or status.' : 'Create a campaign or invite a retailer to submit an offer.'}</p>
        ${campaigns.length ? '' : link(studioPath(staff.enabled ? 'access' : 'retailers'),staff.enabled ? 'Manage retailer access' : 'Invite a retailer','pill')}</div>
    </section>`;
}

export function applyCampaignFilter(root) {
  const search = root.querySelector('#hub-campaign-search');
  if (!search) return;
  const query = search.value.trim().toLowerCase();
  const status = root.querySelector('#hub-campaign-status').value;
  let count = 0;
  for (const row of root.querySelectorAll('[data-hub-campaign]')) {
    row.hidden = Boolean((status && status !== row.dataset.status) || !row.dataset.search.includes(query));
    if (!row.hidden) count++;
  }
  root.querySelector('[data-hub-results]').textContent = `${count} ${count === 1 ? 'campaign' : 'campaigns'}`;
  root.querySelector('[data-hub-no-campaigns]').hidden = count > 0;
}

function campaignView(c) {
  const status = campaignStatus(c);
  const approved = c.status === 'approved';
  const pass = c.passLimit ? number(c.passLimit) + ' vouchers' : 'Standard offer';
  const actions = [
    c.status === 'submitted' ? action(c.id,'approve','Approve campaign','pill primary') : '',
    c.status === 'submitted' || (approved && staff.enabled) ? link(studioPath('edit',c.id),approved ? 'Edit headline and cover' : 'Edit submission','pill') : '',
    active(c) ? link(pathFor('promotion',c.id),'View shopper offer '+icon('arrow'),'pill primary') : '',
    active(c) && !c.featured ? action(c.id,'feature','Feature on Home') : '',
    c.status !== 'withdrawn' ? action(c.id,'withdraw','Withdraw','pill hub-danger') : '',
  ].join('');
  const next = [
    approved && ['Campaign links','Create or view trackable links',studioPath('links',c.id)],
    (approved || c.status === 'submitted') && ['Weekend Pass','Set available vouchers',studioPath('passes',c.id)],
    ['Weekly report','View campaign activity and export CSV',studioPath('reports',c.id)],
  ].filter(Boolean);
  return `${link(studioPath('campaigns'),icon('back')+' Campaigns','hub-text-link hub-back')}
    ${studioPageHeading(c.title,tenant(c.store)+' · '+c.period,badge(status))}
    <div class="hub-detail-grid"><section class="hub-panel hub-offer-info"><img src="${safe(campaignImage(c))}" alt="">
      <div class="hub-offer-summary"><h2>Offer details</h2><dl class="hub-facts">
        <div><dt>Starts</dt><dd>${hubDate(c.start)}</dd></div><div><dt>Ends</dt><dd>${hubDate(c.end)}</dd></div>
        <div><dt>Campaign type</dt><dd>${pass}</dd></div></dl>
        <h3>Terms and redemption</h3><p class="hub-terms">${safe(c.terms)}</p>
        ${c.featured ? '<p class="hub-featured">Featured on shopper Home</p>' : ''}
        <div class="hub-actions">${actions}</div>
        ${c.reviewNote?`<p class="hub-feedback">Requested changes · ${safe(c.reviewNote)}</p>`:''}
        ${staff.enabled && c.status==='submitted'?`<details class="hub-changes"><summary>Request changes from retailer</summary>
          <form class="campaign-form" data-studio-form="request-changes">
            <input type="hidden" name="revision" value="${Number(c.revision||0)}">
            <label>Feedback for ${safe(tenant(c.store))}<textarea name="note" required rows="3" maxlength="400" placeholder="Describe what needs to change before this goes live."></textarea></label>
            <button type="submit" class="pill">Send feedback</button>
          </form></details>`:''}</div></section>
      <section class="hub-panel"><div class="hub-panel-head"><h2>Campaign tools</h2></div>
        <ul class="hub-checklist">${next.map(([title,detail,href]) =>
          `<li>${link(href,`<span><strong>${title}</strong><small>${detail}</small></span>${arrow()}`)}</li>`).join('')}</ul>
      </section></div>`;
}

const option = (value,label,selected) => `<option value="${safe(value)}"${value === selected ? ' selected' : ''}>${safe(label)}</option>`;
export function campaignComposer(campaign, store = '') {
  const draft = campaign || {};
  const published = draft.status === 'approved';
  const fixed = Boolean(store);
  const storeOptions = fixed ? [findPlace(store)] : storeList();
  const title = fixed ? campaign ? 'Revise your offer' : 'Submit a retailer offer' : campaign ? 'Edit campaign' : 'Create campaign';
  const subtitle = fixed ? tenant(store) : published ? 'Update the public headline and cover. The offer terms and dates are fixed after approval.' : 'Set the offer details for marketing review.';
  const examples=staff.presentation && !campaign;
  return studioPageHeading(title,subtitle,fixed ? link(studioPath(),'Back to Hub','pill') : link(studioPath('campaigns'),'Back to campaigns','pill'))+
    `${examples?`<aside class="hub-templates"><span>${icon('spark')} Try an example</span>
     <button type="button" data-action="offer-template" data-kind="coffee">${icon('coffee')} Coffee break</button>
     <button type="button" data-action="offer-template" data-kind="lunch">${icon('dine')} Lunch for two</button></aside>`:''}
    ${fixed && draft.reviewNote?`<p class="hub-feedback">Marketing feedback · ${safe(draft.reviewNote)}</p>`:''}
    <div class="hub-detail-grid hub-composer"><section class="hub-panel">
      <form class="campaign-form hub-form" id="campaign-submit" method="post">
        ${campaign?`<input type="hidden" name="revision" value="${Number(draft.revision||0)}">`:''}
        <label>Store<select name="store" ${fixed || published ? 'disabled' : 'required'}>${fixed ? '' : '<option value="">Choose a store</option>'}
          ${storeOptions.map(p=>option(p.id,p.name,fixed ? store : draft.store)).join('')}</select></label>
        <label>Offer headline<input required name="title" maxlength="100" placeholder="e.g. Weekend lunch offer" value="${safe(draft.title)}"></label>
        <label class="hub-span">Terms and how to use the offer<textarea required name="terms" ${published ? 'readonly' : ''} maxlength="1200" rows="4" aria-describedby="campaign-terms-help">${safe(draft.terms)}</textarea>
          <small id="campaign-terms-help">Include where to redeem and any exclusions or stock limits.</small></label>
        <label>Starts<input type="date" required name="start" ${published ? 'readonly' : ''} value="${draft.start || today()}"></label>
        <label>Ends<input type="date" required name="end" ${published ? 'readonly' : ''} min="${draft.start || today()}" value="${draft.end || ''}"></label>
        <label>Campaign type<select name="period" ${published ? 'disabled' : ''}>${['Weekly','Monthly'].map(x=>option(x,x,draft.period)).join('')}</select></label>
        <label>Default cover<select name="cover">${covers.map(key=>option(key,key[0].toUpperCase()+key.slice(1),draft.cover || 'shop')).join('')}</select></label>
        <label class="hub-span">Retailer cover photo <small>Optional</small><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>
        ${draft.photo || draft.imageUrl ? '<label class="hub-checkbox hub-span"><input name="clearPhoto" type="checkbox"> Use the default cover</label>' : ''}
        <div class="hub-actions hub-span"><button class="pill primary">${campaign ? fixed ? 'Resubmit for review' : 'Save changes' : 'Submit for review'}</button>
        ${fixed ? link(pathFor('privacy'),'Privacy notice','hub-text-link') : ''}</div>
      </form></section>
      <section class="hub-panel hub-composer-preview"><div class="hub-panel-head"><h2>Shopper preview</h2></div>
      <div class="hub-preview-offer"><img src="${safe(campaignImage({...draft,cover:draft.cover || 'shop'}))}" alt="" data-draft-photo="${safe(draft.photo||draft.imageUrl||'')}">
        <div><small data-preview-store>${safe(tenant(store || draft.store) || 'Retailer')}</small><h3 data-preview-title>${safe(draft.title || 'Your offer headline')}</h3><p data-preview-dates></p><p data-preview-terms></p></div></div>
      <div class="hub-checks"><h3>Ready for review</h3>
        <ul>${['Retailer and headline','Terms and exclusions','Valid offer dates'].map((label,index)=>`<li data-draft-check="${index}">${icon('check')} ${label}</li>`).join('')}</ul>
      </div></section></div>`;
}

const previewFiles = new WeakMap();
export function updateCampaignPreview(form) {
  const frame = form.closest('.hub-composer');
  if (!frame) return;
  const { store, title, terms, start, end, cover, clearPhoto, photo } = form.elements;
  frame.querySelector('[data-preview-terms]').textContent=terms.value.trim();
  const checks=[Boolean(store.value && title.value.trim()),Boolean(terms.value.trim()),
    Boolean(start.value && end.value && start.value<=end.value && (end.readOnly || end.value>=today()))];
  for (const row of frame.querySelectorAll('[data-draft-check]')) {
    const done=checks[Number(row.dataset.draftCheck)];
    row.classList.toggle('complete',done);
    row.setAttribute('aria-label',row.textContent.trim()+(done?' complete':' incomplete'));
  }
  frame.querySelector('[data-preview-store]').textContent = tenant(store.value) || 'Retailer';
  frame.querySelector('[data-preview-title]').textContent = title.value.trim() || 'Your offer headline';
  frame.querySelector('[data-preview-dates]').textContent = start.value && end.value ? hubDate(start.value)+' – '+hubDate(end.value) : '';
  end.min = start.value;
  const image = frame.querySelector('[data-draft-photo]');
  const file = photo.files[0];
  if (previewFiles.get(form) !== file) {
    if (image.dataset.objectUrl) URL.revokeObjectURL(image.dataset.objectUrl);
    previewFiles.set(form,file);
    image.dataset.objectUrl = file ? URL.createObjectURL(file) : '';
  }
  const src=image.dataset.objectUrl || (!clearPhoto?.checked && image.dataset.draftPhoto) || campaignCover(cover.value);
  if(image.getAttribute('src')!==src) image.src=src;
}

function retailerInvites(invitation) {
  return studioPageHeading('Retailer invites','Give a tenant its own link to submit an offer for review.')+`<section class="hub-panel">
    <form id="invite" class="campaign-form studio-fields"><label>Retailer<select name="store" required>
      <option value="">Choose a retailer</option>${storeList().map(p=>option(p.id,p.name,invitation?.store)).join('')}</select></label><button class="pill primary">Generate invite link</button></form>
    ${invitation ? `<div class="studio-share-kit"><div><label>Submission link for ${safe(tenant(invitation.store))}
    <input readonly value="${safe(invitation.url)}" data-share-link></label><div class="hub-actions">
      <button type="button" class="pill" data-action="copy-studio-link">Copy invite link</button>
      ${link(invitation.url,'Open submission form '+icon('arrow'),'pill','target="_blank" rel="noopener"')}</div></div></div>` : ''}
  </section>`;
}

function publicWalkthrough(storeId) {
  const store = findPlace(storeId);
  const covered = places.filter(p=>shopPins[p.id]).length;
  const hours = places.filter(p=>hasBranchHours(p)).length;
  const values = store ? [['Unit',store.unit||'Pending'],['Shop pin',shopPins[store.id]?'Mapped':'Pending'],['Opening hours',hasBranchHours(store)?'Supplied':'Pending']] :
    [['Directory listings',places.length],['Mapped shops',covered],['Missing pins',places.length-covered],['Hours supplied',hours]];
  const cards = values.map(([label,value])=>`<article><span>${safe(label)}</span><strong>${safe(String(value))}</strong></article>`).join('');
  return `<section class="hub-panel"><p>Read-only preview · Public directory</p>
    <h1>${store ? safe(store.name) : 'Centre readiness'}</h1>
    <div class="review-grid">${cards}</div>
    ${store ? `<p>${safe(store.description)}</p><div class="hub-actions">${link(pathFor('place',store.id),'Shopper view','pill primary')}${link(studioPath('review'),'All listings','pill')}</div>
    <h2>Retailer workspace</h2><p>Signed-in retailers can submit corrections, propose offers and confirm passes. Weekly results are private to the branch.</p>` :
    `<h2>Review a retailer</h2><p>Open a branch to check its public listing before promoting an offer.</p>
    ${Object.entries(Object.groupBy(storeList(),p=>p.group)).map(([group,list])=>`<details class="day-more"><summary>${safe(({shop:'Shopping',dine:'Dining',entertain:'Lifestyle',services:'Services'})[group]||group)} · ${list.length}</summary>
    ${list.map(p=>`<p>${link(studioPath('review',p.id),safe(p.name),'text-link')} · ${shopPins[p.id]?'Mapped':'Pin pending'}</p>`).join('')}</details>`).join('')}`}
    ${link(studioPath(),'Staff sign-in','pill')}</section>`;
}

export function studioHub({ tab='overview', selected, mode, admin, previewDeployment, campaigns, week, report, chosenCampaign,
  reportSelection, latestPlacement, signPoint, issuedStaffKey, invitation }) {
  const demoEnabled = mode === 'live' && previewDeployment;
  const environment = mode === 'preview' ? 'Device preview' : previewDeployment ? 'Shared preview' : '';
  if (tab === 'review' && previewDeployment) return hubShell(publicWalkthrough(selected),tab,environment,false);
  if (mode === 'live' && staff.account?.role === 'retailer') {
    return hubShell(retailerHome(staff.account),tab,environment,true);
  }
  if (mode === 'loading' || mode === 'error' || (mode === 'live' && !admin)) {
    return loginView(mode,tab,previewDeployment);
  }
  const current = campaigns.find(c => c.id === selected);
  const path = tab === 'new' || tab === 'edit' ? 'campaigns' : tab;
  const views = {
    overview: () => overview({campaigns,week,demoEnabled}),
    ...(staff.enabled ? {live:()=>resultsBoard(previewDeployment)} : {}),
    campaigns: () => current ? campaignView(current) : campaignsView(campaigns,selected),
    new: () => campaignComposer(),
    edit: () => current && (current.status === 'submitted' || (staff.enabled && current.status === 'approved')) ? campaignComposer(current) : campaignsView(campaigns),
    links: () => placementView(campaigns,{ report, latestPlacement, selected, shared:mode === 'live', presentation:staff.presentation }),
    passes: () => studioPageHeading('Weekend Pass','Set voucher availability and prepare the till team for redemptions.')+
      (mode === 'live' ? passStudio(campaigns,issuedStaffKey,selected,staff.enabled) : '<p class="hub-panel">Weekend Passes use shared preview storage.</p>'),
    reports: () => reportView(campaigns,report,reportSelection ?? chosenCampaign),
    wayfinding: () => signView(report,signPoint,mode === 'live'),
    ...(staff.enabled || mode === 'preview' ? { exhibitions: () => exhibitionStudioPanel(mode === 'preview',selected) } : {}),
    ...(staff.enabled ? {
      directory: () => directoryView(selected),
      access: accountView,
      activity: () => auditView(campaigns),
    } : { retailers: () => retailerInvites(invitation) }),
  };
  const view = Object.hasOwn(views,tab) ? views[tab] : views.overview;
  return hubShell(view(),Object.hasOwn(views,path) ? path : 'overview',environment,true);
}
