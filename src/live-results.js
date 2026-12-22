import { findPlace } from './data.js';
import { campaignImage } from './image-assets.js';
import { icon, link, pathFor, safe } from './ui.js';
import { studioRequest } from './studio-admin.js';

const fields = [
  ['view','Offer opens','northeast'],['save','Saves','heart'],['map','Map taps','pin'],
  ['claim','Pass claims','gift'],['redeem','Redemptions','check'],
];
const format = value=>value.toLocaleString('en-ZA');
const local = (date,options)=>new Intl.DateTimeFormat('en-ZA',{timeZone:'Africa/Johannesburg',...options}).format(new Date(date));
const storeName = c=>findPlace(c.store)?.name || c.store;
const interval=10_000;

export function resultsBoard(preview) {
  return `<section class="results-board" aria-labelledby="results-heading" data-state="loading">
    <div class="results-toolbar">
      <div><span class="results-kicker">Mall at Newmarket ${preview?'· Demo':''}</span>
        <h1 id="results-heading">Live results</h1></div>
      <div class="hub-actions">
        <button type="button" class="pill" data-watch>${icon('pause')} Pause</button>
        <button type="button" class="pill primary" data-present aria-pressed="false">${icon('expand')} Present</button>
      </div>
    </div>
    <div class="results-filter">
      <label>Show <select aria-label="Show offer results" data-offer-choice disabled><option value="">All active offers</option></select></label>
      <div class="results-status"><span data-watch-state role="status">Connecting…</span>
        <button type="button" class="hub-text-link" data-now disabled>Refresh ${icon('swap')}</button></div>
    </div>
    <div class="results-stage">
      <div data-board-cover></div>
      <div class="results-counts">
        <p class="results-kicker" data-date>Today · South Africa</p>
        <dl>${fields.map(([key,title,glyph])=>`<div>
          <dt>${icon(glyph)} ${title}</dt>
          <dd data-total="${key}">—</dd>
        </div>`).join('')}</dl>
      </div>
    </div>
    <div class="results-caption">
      <p>Totals start at midnight SAST and include repeat actions. Staff confirm each redemption.</p>
      <span data-clock></span>
    </div>
    <section class="hub-panel results-breakdown">
      <div class="hub-panel-head"><h2>By offer</h2>
        ${link(pathFor('studio','reports'),'Weekly report '+icon('right'),'hub-text-link')}</div>
      <div data-board-rows><p>Checking current campaigns…</p></div>
    </section>
  </section>`;
}

function offerCard(offer, all) {
  const url=new URL(offer ? pathFor('promotion',offer.id) : pathFor('promotions'),location.href).href;
  const image=offer?campaignImage(offer):'/public/media/brochure/entrance.webp';
  return `<img src="${safe(image)}" alt=""><div class="results-cover-content">
      <span class="hub-kicker">${offer?safe(storeName(offer)):'Mall at Newmarket'}</span>
      <h2>${offer?safe(offer.title):'Shopper offers'}</h2>
      <p>${offer?(all?(offer.featured?'Featured offer':'Active offer'):'Selected offer'):'No active offers yet'}</p>
      ${link(url,'Open shopper view '+icon('northeast'),'pill','target="_blank" rel="noopener"')}
    </div>`;
}

function rows(list, key) {
  if (!list.length) return '<p>Approve an offer with today’s date to see it here.</p>';
  return `<div class="results-table" role="region" aria-label="Interaction counts per active offer" tabindex="0">
    <table><thead><tr><th scope="col">Campaign</th>${fields.map(([,title])=>`<th scope="col">${title}</th>`).join('')}</tr></thead>
    <tbody>${list.map(c=>`<tr ${c.id===key?'data-selected':''}>
      <th scope="row"><span><img src="${safe(campaignImage(c))}" alt="" loading="lazy">
        <span>${safe(c.title)}<small>${safe(storeName(c))}</small></span></span></th>
      ${fields.map(([id])=>`<td>${format(c.counts[id])}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </div>`;
}

// Only the open board polls. Public pages, hidden tabs and other Hub routes
// have no timer. Refresh in place to preserve focus and table scroll position.
export function connectResultsBoard(root) {
  const board=root.querySelector('.results-board');
  if (!board) return;
  const get=selector=>board.querySelector(selector);
  const filter=get('[data-offer-choice]');
  const pause=get('[data-watch]');
  const focus=get('[data-present]');
  const now=get('[data-now]');
  const status=get('[data-watch-state]');
  const controller=new AbortController();
  const events={signal:controller.signal};
  const alive=()=>board.isConnected&&!events.signal.aborted;
  let timer,busy=false,paused=false,snapshot,previous='',tableStamp='',coverStamp='';
  let started=Date.now();

  function paint(change=false) {
    const list=snapshot.campaigns;
    const stamp=JSON.stringify(list.map(c=>[c.id,c.title,c.store]));
    if (stamp!==previous) {
      const selected=filter.value;
      filter.innerHTML='<option value="">All active offers</option>'+list.map(c=>
        `<option value="${safe(c.id)}">${safe(c.title)} · ${safe(storeName(c))}</option>`).join('');
      filter.disabled=!list.length;
      filter.value=list.some(c=>c.id===selected)?selected:'';
      previous=stamp;
    }
    const current=list.find(c=>c.id===filter.value);
    const cover=current || list[0];
    const picture=JSON.stringify(cover?[cover.id,cover.title,cover.store,cover.featured,campaignImage(cover),Boolean(current)]:[]);
    if (picture!==coverStamp) {
      get('[data-board-cover]').innerHTML=offerCard(cover,!current);
      coverStamp=picture;
    }
    for(const [key] of fields) {
      const cell=get(`[data-total="${key}"]`);
      const value=format(current ? current.counts[key] : list.reduce((sum,c)=>sum+c.counts[key],0));
      if (value===cell.textContent) continue;
      const tick=cell.textContent!=='—'&&!change&&document.documentElement.dataset.motion==='full';
      cell.textContent=value;
      if (tick && cell.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        cell.animate([{transform:'translateY(5px)',opacity:.5},{transform:'none',opacity:1}],{duration:320,easing:'ease-out'});
      }
    }
    const detail=JSON.stringify([list,filter.value]);
    if (detail!==tableStamp) {
      const old=get('.results-table');
      const keep=old && old===document.activeElement;
      const offset=old?.scrollLeft;
      get('[data-board-rows]').innerHTML=rows(list,filter.value);
      const table=get('.results-table');
      if (table && offset) table.scrollLeft=offset;
      if (keep) table?.focus({preventScroll:true});
      tableStamp=detail;
    }
    get('[data-date]').textContent=local(snapshot.asOf,{weekday:'long',day:'numeric',month:'long'})+' · SAST';
    get('[data-clock]').textContent='Updated '+local(snapshot.asOf,{hour:'2-digit',minute:'2-digit',second:'2-digit'})+' SAST';
  }

  function showState(state, message) {
    board.dataset.state=state;
    status.textContent=message;
  }
  function setPaused(value) {
    paused=value;
    clearTimeout(timer);
    pause.innerHTML=value?icon('play')+' Resume':icon('pause')+' Pause';
    if (paused) showState('paused','Updates paused');
    else { started=Date.now(); void read(); }
  }
  async function read() {
    clearTimeout(timer);
    if (!alive()||busy||document.hidden) return;
    busy=now.disabled=true;
    try {
      const data=await studioRequest(null,'?results=1');
      if (!alive()) return;
      snapshot=data;
      paint();
      if (paused) showState('paused','Updates paused');
      else showState('live','Every 10 seconds');
    } catch {
      if (!alive()) return;
      showState('error',snapshot?'Last known results':'Unable to connect');
      if (!snapshot) get('[data-board-rows]').innerHTML='<p>Check your connection and refresh.</p>';
    } finally {
      busy=now.disabled=false;
      if (alive() && !document.hidden && !paused) {
        if (Date.now()-started>=30*60*1000) setPaused(true);
        else timer=setTimeout(read,interval);
      }
    }
  }
  filter.addEventListener('change',()=>{ if(snapshot)paint(true); },events);
  now.addEventListener('click',read,events);
  pause.addEventListener('click',()=>setPaused(!paused),events);
  focus.addEventListener('click',()=>{
    const on=board.classList.toggle('is-presenting');
    focus.setAttribute('aria-pressed',String(on));
    focus.innerHTML=on?icon('close')+' Exit':icon('expand')+' Present';
    window.scrollTo(0,0);
  },events);
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && board.classList.contains('is-presenting') && e.target!==filter) focus.click();
  },events);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)clearTimeout(timer);
    else if(!paused)void read();
  },events);
  void read();
  return ()=>{clearTimeout(timer);controller.abort();};
}
