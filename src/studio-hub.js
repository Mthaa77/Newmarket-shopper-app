import { exhibitionStudioPanel } from './exhibition-ui.js';
import { active, covers, today } from './campaigns.js';
import { places, findPlace } from './data.js';
import { campaignImage, categoryImage } from './image-assets.js';
import { shopPins } from './map-layout.js';
import { trustMetadata } from './mall-experience.js';
import { icon, link, pathFor, safe } from './ui.js';
import { placementView, reportView, signView, studioPageHeading } from './studio-tools.js';
import { accountView, auditView, directoryView, retailerHome, staff, staffLogin } from './studio-admin.js';
import { passStudio } from './weekend-pass.js';

const sections = [
  ['overview','home','Overview'], ['campaigns','tag','Campaigns'], ['links','share','Campaign links'],
  ['passes','gift','Weekend Pass'], ['reports','list','Reports'], ['wayfinding','map','Wayfinding'],
  ['retailers','mail','Retailer invites'],
];
const statuses = {live:'Live',submitted:'Awaiting review',scheduled:'Scheduled',ended:'Ended',withdrawn:'Withdrawn'};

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

function hubShell(content, current, preview, unlocked) {
  const tabs = staff.enabled ? [
    ...sections.filter(([route]) => route !== 'retailers'),
    ['directory','list','Directory & hours'], ['access','info','Staff access'], ['activity','clock','Activity'],
  ] : [...sections];
  if (staff.enabled || preview === 'Device preview') tabs.push(['exhibitions','calendar','Exhibition enquiries']);
  const sidebar = unlocked && staff.account?.role !== 'retailer' ? `<nav class="hub-nav" aria-label="Promotion Hub sections">${tabs.map(([route,glyph,title]) =>
    link(route === 'overview' ? studioPath() : studioPath(route),icon(glyph)+`<span>${title}</span>`,'hub-nav-link',
      current === route ? 'aria-current="page"' : '')).join('')}</nav>` : '';
  return `<div class="hub-shell${sidebar ? ' hub-with-nav' : ''}">
    <header class="hub-top"><div class="hub-top-inner">
      ${link(studioPath(),'<img class="wordmark-on-light" src="/public/brand/wordmark-navy.png" width="147" height="37" alt="Mall at Newmarket"><img class="wordmark-on-dark" src="/public/brand/wordmark-white.png" width="147" height="37" alt="Mall at Newmarket">','hub-wordmark')}
      <div class="hub-top-actions">${preview ? `<span class="hub-environment">${preview}</span>` : ''}
        ${link(pathFor('promotions'),'Shopper offers '+icon('arrow'),'hub-exit')}
        ${unlocked && preview !== 'Device preview' ? '<button type="button" class="hub-lock" data-action="lock-studio">Sign out</button>' : ''}</div>
    </div></header>${sidebar}
    <main class="hub-main" id="main" tabindex="-1">${content}</main>
  </div>`;
}

function hero(campaigns, demoEnabled) {
  const demo = campaigns.find(c => c.demo);
  const demoAction = demo ? link(studioPath('campaigns',demo.id),'Open demo campaign','pill hub-outline')
    : demoEnabled ? action('','demo','Try demo campaign','pill hub-outline') : '';
  return `<section class="hub-hero"><div class="hub-hero-photo" aria-hidden="true"></div>
    <div class="hub-hero-content"><h1>Promotion Hub</h1>
    <p>Plan, launch and track tenant promotions for Mall at Newmarket.</p>
    <div class="hub-actions">${newCampaign()}${demoAction}</div></div></section>`;
}

function queueRows(campaigns) {
  return campaigns.map(c => {
    const state = campaignStatus(c);
    return `<li class="hub-campaign-row" data-hub-campaign data-status="${state}"
      data-search="${safe([c.title,tenant(c.store),c.period,c.passLimit ? 'Weekend Pass' : '',unitFor(c.store)].join(' ').toLowerCase())}">
      ${link(studioPath('campaigns',c.id),`<span class="hub-campaign-name"><strong>${safe(c.title)}</strong><small>${safe(tenant(c.store))}${c.passLimit ? ' · Weekend Pass' : ''}</small></span>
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
    ['Pass claims',totals.claim,studioPath('reports'),'Last 7 days'],
    ['Redemptions',totals.redeem,studioPath('reports'),'Last 7 days'],
  ];
  const approved = campaigns.find(c => c.status === 'approved');
  const checklist = [
    ['Create a campaign','Choose a retailer, dates and offer terms.',studioPath('new'),campaigns.length > 0],
    ['Review and approve','Publish the offer when it’s ready.',reviewing.length ? studioPath('campaigns',reviewing[0].id) : studioPath('campaigns','review'),Boolean(approved)],
    ['Generate a tracked link','Set up a QR poster or WhatsApp link.',approved ? studioPath('links',approved.id) : studioPath('links'),Boolean(week?.placements?.length)],
  ];
  const mappedPins = Object.keys(shopPins).length;
  const withPhone = places.filter(place => Boolean(place.phone)).length;
  const directoryHealth = [
    ['Published listings', number(places.length), 'Directory records'],
    ['Retailer schedules', number(places.filter(p=>p.hours?.some(Boolean)).length), 'At least one day supplied'],
    ['Listing requests', number(staff.reviews.length), 'Awaiting marketing review'],
    ['Mapped shop pins', number(mappedPins), 'Interactive layout coverage'],
    ['Direct tenant lines', number(withPhone), 'With published phone numbers'],
    ['Last directory audit', trustMetadata.auditShort, trustMetadata.propertyOwner],
  ];
  return hero(campaigns,demoEnabled)+`<div class="hub-summary-head"><h2>Campaign summary</h2>
    ${week ? '<button type="button" class="hub-text-link" data-action="refresh-studio">Refresh summary</button>' : ''}</div><div class="hub-stats" aria-label="Campaign summary">${stats.map(([label,value,href,detail]) =>
    link(href,`<span>${label}</span><strong>${number(value)}</strong><small>${detail}</small>`,'hub-stat')).join('')}</div>
    ${staff.enabled ? `<section class="hub-panel"><h2>Directory priorities</h2>
    ${link(studioPath('directory'),staff.reviews.length+' listing requests','pill primary')}
    <details class="day-more"><summary>Missing pins or hours · ${places.filter(p=>!shopPins[p.id] || !p.hours?.some(Boolean)).length}</summary>
    ${places.filter(p=>!shopPins[p.id] || !p.hours?.some(Boolean)).map(p=>`<p>${link(studioPath('directory',p.id),safe(p.name),'text-link')} · ${[!shopPins[p.id] && 'Pin',!p.hours?.some(Boolean) && 'Hours'].filter(Boolean).join(' + ')}</p>`).join('')}</details></section>` : ''}
    <div class="hub-overview-grid">
      <section class="hub-panel"><div class="hub-panel-head"><h2>Campaign queue</h2><div class="hub-actions">
      ${link(studioPath('campaigns'),'View campaigns '+arrow(),'hub-text-link')}</div></div>
      ${campaigns.length ? `<ul class="hub-campaign-list">${queueRows(orderedInbox(campaigns).slice(0,5))}</ul>` : `<div class="hub-empty">
        <span class="hub-empty-icon">${icon('calendar')}</span><h3>Your campaign queue is empty</h3>
        <p>Create your first offer or invite a retailer to submit one.</p>${link(studioPath(staff.enabled ? 'access' : 'retailers'),staff.enabled ? 'Manage retailer access' : 'Invite a retailer','pill')}</div>`}</section>
      <section class="hub-panel"><div class="hub-panel-head"><h2>Launch checklist</h2></div>
      <ul class="hub-checklist">${checklist.map(([title,detail,href,done]) =>
        `<li>${link(href,`<span class="hub-check-mark${done ? ' is-done' : ''}" aria-label="${done ? 'Complete' : 'Incomplete'}">${done ? icon('check') : ''}</span>
          <span><strong>${title}</strong><small>${detail}</small></span>${arrow()}`)}</li>`).join('')}</ul></section>
    </div>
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
        ${directoryHealth.map(([label,value,detail]) => `<div><dt>${safe(label)}</dt><dd>${safe(value)}</dd><small>${safe(detail)}</small></div>`).join('')}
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
    c.status !== 'withdrawn' && ['Weekend Pass','Set available vouchers',studioPath('passes',c.id)],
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
        <div class="hub-actions">${actions}</div></div></section>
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
  const title = fixed ? 'Submit a retailer offer' : campaign ? 'Edit campaign' : 'Create campaign';
  const subtitle = fixed ? tenant(store) : published ? 'Update the public headline and cover. The offer terms and dates are fixed after approval.' : 'Set the offer details for marketing review.';
  return studioPageHeading(title,subtitle,fixed ? '' : link(studioPath('campaigns'),'Back to campaigns','pill'))+
    `<div class="hub-detail-grid hub-composer"><section class="hub-panel">
      <form class="campaign-form hub-form" id="campaign-submit">
        <label>Store<select name="store" ${fixed || published ? 'disabled' : 'required'}>${fixed ? '' : '<option value="">Choose a store</option>'}
          ${storeOptions.map(p=>option(p.id,p.name,fixed ? store : draft.store)).join('')}</select></label>
        <label>Offer headline<input required name="title" maxlength="100" placeholder="e.g. Weekend lunch offer" value="${safe(draft.title)}"></label>
        <label class="hub-span">Terms and how to use the offer<textarea required name="terms" ${published ? 'readonly' : ''} maxlength="1200" rows="4" aria-describedby="campaign-terms-help">${safe(draft.terms)}</textarea>
          <small id="campaign-terms-help">Include where to redeem and any exclusions or stock limits.</small></label>
        <label>Starts<input type="date" required name="start" ${published ? 'readonly' : ''} value="${draft.start || today()}"></label>
        <label>Ends<input type="date" required name="end" ${published ? 'readonly' : ''} min="${draft.start || today()}" value="${draft.end || ''}"></label>
        <label>Campaign type<select name="period" ${published ? 'disabled' : ''}>${['Weekly','Monthly'].map(x=>option(x,x,draft.period)).join('')}</select></label>
        <label>Default cover<select name="cover">${covers.map(key=>option(key,(key === 'dining' || key === 'coffee' ? 'Café' : key === 'shop' || key === 'groceries' ? 'Mall exterior' : 'Mall interior')+' · '+key,draft.cover || 'shop')).join('')}</select></label>
        <label class="hub-span">Retailer cover photo <small>Optional</small><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>
        ${draft.photo ? '<label class="hub-checkbox hub-span"><input name="clearPhoto" type="checkbox"> Use the default cover</label>' : ''}
        <div class="hub-actions hub-span"><button class="pill primary">${campaign ? 'Save changes' : 'Submit for review'}</button>
        ${fixed ? link(pathFor('privacy'),'Privacy notice','hub-text-link') : ''}</div>
      </form></section>
      <section class="hub-panel hub-composer-preview"><div class="hub-panel-head"><h2>Shopper preview</h2></div>
      <div class="hub-preview-offer"><img src="${safe(campaignImage({...draft,cover:draft.cover || 'shop'}))}" alt="" data-draft-photo="${safe(draft.photo)}">
        <div><small data-preview-store>${safe(tenant(store || draft.store) || 'Retailer')}</small><h3 data-preview-title>${safe(draft.title || 'Your offer headline')}</h3><p data-preview-dates></p></div></div></section></div>`;
}

const previewFiles = new WeakMap();
export function updateCampaignPreview(form) {
  const frame = form.closest('.hub-composer');
  if (!frame) return;
  const { store, title, start, end, cover, clearPhoto, photo } = form.elements;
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
  image.src = image.dataset.objectUrl || (!clearPhoto?.checked && image.dataset.draftPhoto) || categoryImage(cover.value);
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
  const hours = places.filter(p=>p.hours?.some(Boolean)).length;
  const values = store ? [['Unit',store.unit||'Pending'],['Shop pin',shopPins[store.id]?'Mapped':'Pending'],['Opening hours',store.hours?.some(Boolean)?'Supplied':'Pending']] :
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
    const body = mode === 'live' ? (staff.enabled ? staffLogin('studio-login','Sign in') : `<form id="studio-login" method="post" class="campaign-form hub-form"><label>Marketing access key<input required type="password" name="key" autocomplete="current-password"></label><button class="pill primary">Open hub</button></form>`)
      : mode === 'loading' ? '<p role="status">Connecting to campaign storage…</p>'
      : '<p>Campaign storage is temporarily unavailable.</p><button type="button" class="pill" data-action="retry-studio">Try again</button>';
    return hubShell(`<div class="hub-login">${previewDeployment ? link(studioPath('review'),'Explore centre readiness','pill primary') : ''}${studioPageHeading('Promotion Hub','Manage tenant offers for Mall at Newmarket.')}
      <section class="hub-panel">${body}</section></div>`,tab,environment,false);
  }
  const current = campaigns.find(c => c.id === selected);
  const path = tab === 'new' || tab === 'edit' ? 'campaigns' : tab;
  const views = {
    overview: () => overview({campaigns,week,demoEnabled}),
    campaigns: () => current ? campaignView(current) : campaignsView(campaigns,selected),
    new: () => campaignComposer(),
    edit: () => current && (current.status === 'submitted' || (staff.enabled && current.status === 'approved')) ? campaignComposer(current) : campaignsView(campaigns),
    links: () => placementView(campaigns,{ report, latestPlacement, selected, shared:mode === 'live' }),
    passes: () => studioPageHeading('Weekend Pass','Set voucher availability and prepare the till team for redemptions.')+
      (mode === 'live' ? passStudio(campaigns,issuedStaffKey,selected,staff.enabled) : '<p class="hub-panel">Weekend Passes use shared preview storage.</p>'),
    reports: () => reportView(campaigns,report,reportSelection ?? chosenCampaign),
    wayfinding: () => signView(report,signPoint,mode === 'live'),
    ...(staff.enabled || mode === 'preview' ? { exhibitions: () => exhibitionStudioPanel(mode === 'preview') } : {}),
    ...(staff.enabled ? {
      directory: () => directoryView(selected),
      access: accountView,
      activity: () => auditView(campaigns),
    } : { retailers: () => retailerInvites(invitation) }),
  };
  const view = Object.hasOwn(views,tab) ? views[tab] : views.overview;
  return hubShell(view(),Object.hasOwn(views,path) ? path : 'overview',environment,true);
}
