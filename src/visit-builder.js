import { captureStops, animateStops } from './interaction-motion.js';
import { siteHref } from './site-units.js';
import { findPlace, placeLocation, mall } from './data.js';
import { icon, button, safe, link, placeHref } from './ui.js';
import { quickNeeds, newStop, placesForNeed, splitErrands } from './errands.js';
import { estimateVisitRoute } from './mall-experience.js';
import { entrancePins, nearestEntranceForStops, orderStopsForWalk, shopPins, walkingRoute } from './map-layout.js';

const ideas = [
  ['Coffee & errands', 'coffee', 'Mugg & Bean, Dis-Chem, Checkers Hyper'],
  ['A little shopping', 'fashion', 'Refinery, Bargain Books, Panarottis'],
  ['For the home', 'decor', 'Builders Warehouse, Yuppiechef, Food Lover’s Market'],
];

export function newDraft(text='') {
  const unique = new Map();
  for (const term of splitErrands(text.slice(0,240))) {
    const key = term.toLowerCase();
    if (!unique.has(key)) unique.set(key,newStop(term));
  }
  return {items:[...unique.values()], minutes:0, input:''};
}

function distinct(ids) {
  return [...new Set(ids)].filter(findPlace);
}

// Existing stops retain their order. The shopper must request a different order
// explicitly, and only when every stop has a pin on the reference plan.
export function tripSummary(draft, saved=[]) {
  const existing = distinct(saved);
  const newIds = distinct(draft.items.map(row=>row.id)).filter(id=>!existing.includes(id));
  const ids = [...existing,...newIds];
  const unresolved = draft.items.some(item=>!findPlace(item.id));
  const mapped = ids.filter(id=>shopPins[id]);
  const complete = !unresolved && ids.length>0 && ids.length===mapped.length;
  const estimate = complete ? estimateVisitRoute(ids) : null;
  const difference = estimate && draft.minutes ? estimate.errandMinutes - draft.minutes : null;
  return {existing, newIds, ids, unresolved, mapped, estimate, difference};
}

// Exact shortest order for small lists using the mall's existing schematic
// leg estimates. This is a fixed-start, open path. Never guess a missing pin.
export function suggestedOrder(ids, gateId = '') {
  if (ids.length < 2 || !ids.every(id=>shopPins[id]) || new Set(ids).size !== ids.length) return ids;
  const entrance = entrancePins.find(pin=>pin.id===gateId) || nearestEntranceForStops(ids).entrance;
  const total = list=>estimateVisitRoute(list,entrance.id).totalMeters;
  let ordered;
  if (ids.length > 9) {
    // Bound CPU and memory even when a whole category is saved at once.
    ordered = orderStopsForWalk(ids,entrance.id);
  } else {
    const pins = [entrance.point,...ids.map(id=>shopPins[id])];
    const legs = pins.map(start=>pins.slice(1).map(end=>start===end ? 0 : walkingRoute(start,end).meters));
    const states = new Map();
    function best(from,remaining) {
      if (!remaining) return {cost:0,path:[]};
      const key = remaining * pins.length + from;
      if (states.has(key)) return states.get(key);
      let shortest = {cost:Infinity};
      for (let i=0;i<ids.length;i++) {
        if (!(remaining & (1<<i))) continue;
        const rest = best(i+1,remaining ^ (1<<i));
        const cost = legs[from][i]+rest.cost;
        if (cost < shortest.cost) shortest = {cost,path:[ids[i],...rest.path]};
      }
      states.set(key,shortest);
      return shortest;
    }
    ordered = best(0,(1<<ids.length)-1).path;
  }
  return total(ordered) < total(ids) ? ordered : ids;
}

function choiceRow(item, index, state) {
  const place = findPlace(item.id);
  const options = placesForNeed(item.term);
  const saved = state.wander.includes(item.id);
  const label = place ? place.name : item.term;
  return `<li class="vb-entry${!place?' vb-unmatched':''}">
    <span class="vb-ordinal">${index+1}</span>
    <div class="vb-choice">
      <span class="vb-label">${safe(item.term)}${saved?' · Already in My Visit':''}</span>
      ${place && options.length>1 ? `<label class="vb-select">
        <select data-choice="${index}" aria-label="Choose a store for ${safe(item.term)}">
          ${options.map(p=>`<option value="${safe(p.id)}"${item.id===p.id?' selected':''}>${safe(p.name)}</option>`).join('')}
        </select>${icon('down')}</label>` : `<strong>${place?safe(place.name):'No matching store'}</strong>`}
      ${place ? link(placeHref(place),safe(placeLocation(place))+(shopPins[place.id]?'':siteHref(place)?' · Plan only':' · Map pin pending')+' '+icon('right'),'vb-detail')
        : button('draft-edit','Try another name','text-link',`data-index="${index}"`)}
    </div>
    ${button('draft-remove',icon('close'),'nm-round',`data-index="${index}" aria-label="Remove ${safe(label)} from plan"`)}
  </li>`;
}

function ideaButtons() {
  return `<div class="vb-ideas">
    ${ideas.map(([title,photo,terms],i)=>button('draft-idea',`<img src="/public/media/discover/${photo}.webp" alt="" width="70" height="70"><span><strong>${title}</strong><small>${safe(terms)}</small></span>${icon('plus')}`,'vb-idea',`data-idea="${i}"`)).join('')}
  </div>`;
}

function draftResults(draft, state) {
  const {existing,newIds,ids,unresolved,mapped,estimate,difference} = tripSummary(draft,state.wander);
  const repeated = draft.items.length - newIds.length;
  const better = estimate && !existing.length && !repeated ? suggestedOrder(ids) : ids;
  const saving = better === ids ? 0 : estimate.totalMeters-estimateVisitRoute(better).totalMeters;
  const timing = difference>0 ? `About ${difference} min over. You could save a stop for another day.`
    : difference!==null ? 'Within your time budget on this estimate.' : '';
  const available = state.favourites?.map(findPlace).filter(p=>p && !ids.includes(p.id));
  return `${draft.items.length ? button('draft-review',
    `${icon('list')} ${draft.items.length} ${draft.items.length===1?'errand':'errands'}<strong>Review plan ${icon('down')}</strong>`,'vb-review','aria-controls="vb-summary"') : ''}
    <section class="vb-list" aria-label="Choose your stops">
      ${available?.length ? `<div class="vb-saved"><h2>Your favourites</h2><div class="vb-needs">${available.map(p=>button('draft-favourite',icon('heart')+safe(p.name),'',`data-id="${p.id}"`)).join('')}</div></div>` : ''}
      <div class="vb-list-head"><h2>${draft.items.length ? 'Your stops' : 'Start with an idea'}</h2>
        ${draft.items.length ? button('draft-reset','Clear plan','text-link') : ''}</div>
      ${draft.items.length ? `<ol>${draft.items.map((item,i)=>choiceRow(item,i,state)).join('')}</ol>
      ${saving ? button('draft-sort',icon('route')+` Shorten walk by ~${saving} m`,'vb-sort') : ''}
      ${!unresolved && repeated>0 ? '<p class="nm-note">Each store appears only once in My Visit.</p>':''}` : ideaButtons()}
    </section>
    <aside class="vb-summary" tabindex="-1" id="vb-summary" aria-label="Trip overview">
      <div class="vb-picture"><img src="/public/media/brochure/aerial.webp" alt="Aerial view of Newmarket" width="1360" height="505"></div>
      <div class="vb-overview">
        <h2>Visit overview</h2>
        ${existing.length ? `<p>Includes ${link('#/wander',existing.length+' saved '+(existing.length===1?'stop':'stops'),'text-link')}. New stops will be added at the end.</p>` : ''}
        <div class="vb-time" role="group" aria-label="Available time">
          ${[0,30,60,90].map(n=>button('draft-time',n ? n+' min' : 'Any time','',`data-minutes="${n}" aria-pressed="${draft.minutes===n}"`)).join('')}
        </div>
        <div class="vb-estimate" role="status">
          ${!ids.length && !unresolved ? '<p>Add a stop to see the suggested entrance, walk and total time.</p>' :
            unresolved ? '<p>Change or remove unmatched searches before saving.</p>' :
            estimate ? `<div class="vb-gate">${icon('location')}<span>Suggested entrance<strong>${estimate.gate.label} · ${safe(estimate.gate.road)}</strong></span></div>
            <dl>
              <div><dt>Stops</dt><dd>${ids.length}</dd></div>
              <div><dt>Walk</dt><dd>~${estimate.totalMeters} m</dd></div>
              <div><dt>Total visit</dt><dd>~${estimate.errandMinutes} min</dd></div>
            </dl>
            ${timing ? `<p class="vb-fit" data-over="${difference>0}">${icon(difference>0?'clock':'check')} ${timing}</p>` : ''}
            <small>Rough estimate including shopping time. Allow extra time for queues, meals and parking.</small>` :
            `<p><strong>${mapped.length} of ${ids.length} stops mapped for walking on the 2D plan</strong></p>
            <p>${ids.filter(id=>!shopPins[id]).map(findPlace).map(p=>siteHref(p) ? link(siteHref(p),safe(p.name)+' on store plan','text-link'):safe(p.name)).join(', ')} · Confirm location with ${link('tel:'+mall.tel,'reception','text-link')}. A complete route and time estimate aren’t available.</p>`}
        </div>
        ${!unresolved && ids.length && !newIds.length ? link('#/wander','Open My Visit '+icon('arrow'),'vb-save')
          : button('draft-save',newIds.length ? `Add ${newIds.length} ${newIds.length===1?'stop':'stops'} to My Visit ${icon('arrow')}` : 'Add to My Visit','vb-save',!newIds.length || unresolved ? 'disabled':'')}
        <small>Saved on this device. Confirm individual store hours before visiting.</small>
      </div>
    </aside>`;
}

export function visitBuilder(draft,state) {
  return `<div class="vb">
    <div class="vb-intro"><p class="eyebrow">Mall at Newmarket</p><h1>Plan your visit</h1>
      <p>Choose an errand or type a list. Swap any suggested store before saving.</p>
    </div>
    <div class="vb-grid">
      <section class="vb-search" aria-label="Add errands">
        <form id="errands" role="search">${icon('search')}
          <input type="text" name="errand" maxlength="240" placeholder="Coffee + pharmacy + groceries" value="${safe(draft.input)}" aria-label="Add a store or errand" required autocomplete="off" enterkeyhint="done">
          <button type="submit">Add ${icon('plus')}</button>
        </form>
        <div class="vb-needs">${quickNeeds.map(([term,glyph])=>button('draft-add',icon(glyph)+safe(term),'',`data-term="${term}"`)).join('')}</div>
      </section>
      <div id="draft-results">${draftResults(draft,state)}</div>
    </div>
    <nav class="vb-links" aria-label="Getting to Newmarket">
      ${link('#/plan-trip/mall',icon('location')+' Choose an approach '+icon('right'))}
      ${link('#/transport/find-my-car',icon('car')+' Save parking '+icon('right'))}
      ${link('#/hours',icon('clock')+' Trading hours '+icon('right'))}
    </nav>
  </div>`;
}

export function connectBuilder(root,draft,state,save,notify) {
  const form=root.querySelector('#errands');
  const field=form.elements.errand;
  const results=root.querySelector('#draft-results');
  const needs=root.querySelectorAll('[data-action="draft-add"]');
  function updateButtons() {
    for (const el of needs) el.setAttribute('aria-pressed',String(draft.items.some(item=>item.term.toLowerCase()===el.dataset.term.toLowerCase())));
  }
  updateButtons();
  let displayed = draft.items.slice();
  function refresh(selector) {
    const before = captureStops(results, displayed);
    results.innerHTML=draftResults(draft,state);
    displayed = draft.items.slice();
    animateStops(results, displayed, before);
    updateButtons();
    if (selector) (results.querySelector(selector)||field).focus({preventScroll:true});
  }
  function include(items) {
    const seen=new Set(draft.items.map(item=>item.term.toLowerCase()));
    for (const row of items) {
      const key=row.term.toLowerCase();
      if (!seen.has(key)) draft.items.push(row);
      seen.add(key);
    }
  }
  field.addEventListener('input',()=>{ draft.input=field.value; });
  form.addEventListener('submit',e=>{
    e.preventDefault();
    const rows=splitErrands(field.value).map(newStop);
    if (!rows.length) {field.focus();return;}
    include(rows);
    draft.input=field.value='';
    field.blur();
    refresh();
    results.querySelector('.vb-list-head')?.scrollIntoView({block:'nearest'});
  });
  root.querySelector('.vb').addEventListener('change',e=>{
    const row=draft.items[e.target.dataset.choice];
    if(!row || !findPlace(e.target.value))return;
    row.id=e.target.value;
    refresh(`[data-choice="${e.target.dataset.choice}"]`);
  });
  root.querySelector('.vb').addEventListener('click',e=>{
    const control=e.target.closest('button[data-action]');
    if (!control) return;
    const {action,term,index,minutes,id,idea}=control.dataset;
    let focus;
    if(action==='draft-review'){
      const card=results.querySelector('#vb-summary');
      card.focus({preventScroll:true});
      card.scrollIntoView({block:'start'});
      return;
    }
    if(action==='draft-add'){
      const at=draft.items.findIndex(row=>row.term.toLowerCase()===term.toLowerCase());
      if(at>=0)draft.items.splice(at,1);
      else include([newStop(term)]);
    } else if(action==='draft-favourite'){
      const place=findPlace(id);
      if(place)include([{term:place.name,id}]);
      focus='[data-action="draft-favourite"]';
    } else if(action==='draft-idea'){
      include(splitErrands(ideas[idea][2]).map(newStop));
      focus='[data-action="draft-reset"]';
    } else if(action==='draft-remove' || action==='draft-edit'){
      const [removed]=draft.items.splice(Number(index),1);
      if(action==='draft-edit'){
        field.value=draft.input=removed.term;
        field.focus();
        field.select();
      } else focus=`[data-action="draft-remove"][data-index="${Math.min(Number(index),draft.items.length-1)}"]`;
    } else if(action==='draft-reset'){
      draft.items=[];focus='[data-idea="0"]';
    } else if(action==='draft-time'){
      draft.minutes=Number(minutes);focus=`[data-minutes="${minutes}"]`;
    } else if(action==='draft-sort'){
      const order=suggestedOrder(draft.items.map(item=>item.id));
      draft.items.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
      notify('Stops reordered for a shorter estimated walk.');focus='[data-action="draft-reset"]';
    } else if(action==='draft-save'){
      const summary=tripSummary(draft,state.wander);
      if(!summary.unresolved && summary.newIds.length)save(summary.ids);
      return;
    } else return;
    refresh(focus);
  });
}
