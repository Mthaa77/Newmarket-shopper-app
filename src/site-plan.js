import { findPlace, places, findMatches, placeLocation, mall } from './data.js';
import { units, siteUnit } from './site-units.js';
import { brochureURL } from './brochure-content.js';
import { icon, link, button, mapHref, placeHref, pathFor, safe } from './ui.js';
import { mapOverview } from './map-arrival.js';
import { shopPins } from './map-layout.js';
import { reduceMotion } from './settings.js';

const scopes = [
  ['all','All'], ['shop','Shopping'], ['dine','Dining'], ['services','Services'],
  ['entertain','Lifestyle'], ['saved','My Visit'],
];

const landmarks = {
  'checkers-hyper':['Checkers','Hyper'],
  'builders-warehouse':['Builders','Warehouse'],
  'food-lovers-market':['Food Lover’s','Market'],
  'virgin-active':['Virgin','Active'],
  'dis-chem':['Dis-Chem'],
  'bay-wash':['Bay Wash'],
};

// Court positions and shop outlines use the same brochure spread. Roads,
// landscape and neutral space give context only and are never used as paths.
const courts = [[693,341],[858,239],[790,316],[828,384]];
function contextLayer() {
  return `<defs>
    <pattern id="site-paving" patternUnits="userSpaceOnUse" width="12" height="12" patternTransform="rotate(28)">
      <rect width="12" height="12" fill="var(--plot)"/>
      <path d="M0 0V12 M0 6H12" fill="none" stroke="var(--paving)" stroke-width=".28"/>
    </pattern>
    <pattern id="site-bays" patternUnits="userSpaceOnUse" width="36" height="5" patternTransform="rotate(-28)">
      <path d="M1 0h12v5H1 M24 0h11v5H24" fill="none" stroke="var(--bay)" stroke-width=".6"/>
    </pattern>
    <g id="canopy"><circle r="5.2" fill="var(--leaf)"/><circle cx="-1" cy="-1" r="3.7" fill="var(--bud)"/></g>
    <pattern id="site-trees" patternUnits="userSpaceOnUse" width="24" height="15">
      <use href="#canopy" x="6" y="6"/><use href="#canopy" x="18" y="9"/>
    </pattern></defs>
    <g aria-hidden="true">
      <rect x="-1900" y="-1280" width="5000" height="3000" fill="var(--soil)"/>
      <path d="M532 483 Q502 451 560 336L575 313L556 198L735 114L973 70L1140 73L1360 164L1371 269L1308 381L1080 437L974 383L874 448L705 482Z" fill="url(#site-paving)"/>
      <path d="M685 424L773 451L701 472L624 448L626 424Z M926 282L977 247L1050 261L1085 343L979 370L908 344Z M1108 303L1221 286L1250 251L1327 288L1303 350L1157 399Z" fill="url(#site-bays)"/>
      <path d="M469 447L497 381L542 402L523 479Z M573 164L589 113L775 91L770 108Z M909 384L952 364L977 389L935 420Z M1040 100L1101 66L1139 90Z M1080 413L1167 419L1112 441Z" fill="url(#site-trees)"/>
      <g fill="none" stroke="var(--road)" stroke-linejoin="round" stroke-linecap="round" stroke-width="10">
        <path d="M215 254L510 264Q548 265 563 291M481 20L554 183L571 279Q573 303 549 340L481 459L609 511L750 520L990 399L1118 455L1307 398L1389 286L1492 345"/>
        <path d="M228 210L572 149L1067 46Q1170 28 1472 238L1389 286"/>
      </g>
      <g class="site-road-names">
        <text transform="translate(521 107) rotate(65)">ASCOT RD</text>
        <text transform="translate(902 66) rotate(-12)">RING RD WEST</text>
        <text transform="translate(451 256) rotate(2)">HEIDELBERG RD</text>
        <text x="990" y="315">PARKING</text>
        <text x="1196" y="337">PARKING</text>
      </g>
    </g>`;
}

function shape(unit,index) {
  const [number,x,y,points,ids] = unit;
  const shops = ids.map(findPlace).filter(siteUnit);
  const shop = shops[0];
  const anchor = shop && landmarks[shop.id];
  const minor = ['12','12A','12B','13','20','20A','22','22A','24','24A','24B','31','31A','32–33','34A','35','45','48','51','16-18'].includes(number);
  const name = anchor ? anchor.map((part,i)=>`<tspan x="${x}" dy="${i?1.05:0}em">${safe(part)}</tspan>`).join('') : '';
  return `<g data-plot="${index}" class="site-plot ${shop?.group||'blank'}${anchor?' anchor':''}${minor?' minor':''}">
    <polygon points="${points}"/>
    ${anchor ? `<text x="${x}" y="${y-(anchor.length-1)*5}" class="site-anchor ${shop.id}">${name}</text>` : ''}
    ${number && !anchor ? `<text x="${x}" y="${y}" class="site-number">${safe(number)}</text>` : ''}
  </g>`;
}

function illustration() {
  return `<div class="site-canvas" tabindex="0" role="region" aria-label="2026 store plan. Use arrow keys to pan, plus and minus to zoom, or choose a store from the list.">
    <svg class="site-drawing" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Shop locations and courts from the 2026 Mall at Newmarket building brochure" viewBox="510 75 870 416">
      ${contextLayer()}
      ${units.map(shape).join('')}
      ${courts.map(([x,y],i)=>`<g class="site-court" transform="translate(${x} ${y})">
        <rect x="-18" y="-6" width="36" height="12" rx="3"/><text>COURT ${i+1}</text></g>`).join('')}
    </svg>
    <div class="site-beacon" hidden aria-hidden="true"></div>
    <div class="site-controls">
      <button type="button" data-zoom="in" aria-label="Zoom in">${icon('plus')}</button>
      <button type="button" data-zoom="out" aria-label="Zoom out">${icon('minus')}</button>
      <button type="button" data-zoom="centre" aria-label="Recenter on selected store">${icon('target')}</button>
    </div>
    <button class="site-fit" type="button" data-zoom="fit">${icon('expand')} Full site</button>
    <span class="site-year">2026 plan</span>
  </div>`;
}

function sidePanel(place,state) {
  if (!place) return '';
  const unit=siteUnit(place);
  const selected=state.wander.includes(place.id);
  const siblings=unit?.[4].map(findPlace).filter(p=>p?.id!==place.id && siteUnit(p)) || [];
  const phone=place.phone?.split('/')[0].replace(/[^0-9+]/g,'');
  return `<section class="site-selected" aria-label="Selected place">
    <div class="site-store-title">
      <div>
        <p>${safe(placeLocation(place))} · ${safe(place.category)}</p>
        <h2>${link(placeHref(place),safe(place.name)+' '+icon('right'))}</h2>
      </div>
      <button class="nm-round" type="button" data-clear-place aria-label="Clear store">${icon('close')}</button>
    </div>
    ${!unit ? '<p>No matching unit on the 2026 plan. Check with the store or reception.</p>':''}
    ${siblings.map(p=>`<button type="button" class="text-link" data-site-store="${p.id}">Also here · ${safe(p.name)} ${icon('right')}</button>`).join('')}
    <div class="site-links">
      ${button('wander', icon(selected?'check':'plus')+(selected?' In My Visit':' Pin stop'),'pill primary',`data-id="${place.id}" aria-pressed="${selected}"`)}
      ${link(phone ? 'tel:'+phone : 'tel:'+mall.tel,icon('phone')+(phone?' Call':' Reception'),'pill')}
      ${shopPins[place.id] ? link(mapHref(place),icon('route')+' Route guide','pill') : link(placeHref(place),'Details '+icon('right'),'pill')}
    </div>
  </section>`;
}

export function storePlanView() {
  return `${mapOverview(false,true)}
    <section class="site-finder">
      <div class="site-search">
        <div class="search-field">${icon('search')}<input type="search" id="site-search" aria-label="Find a store on the site plan" placeholder="Search stores or shop number" autocomplete="off" enterkeyhint="search" aria-controls="site-suggestions"></div>
        <div class="site-suggestions" id="site-suggestions" hidden></div>
      </div>
      ${illustration()}
      <div class="site-choices">
        <div id="site-selected" aria-live="polite"></div>
        <div class="site-scopes" role="group" aria-label="Show on plan">${scopes.map(([key,label])=>
          `<button type="button" data-scope="${key}"><i></i>${label}</button>`).join('')}</div>
        <p class="site-count" role="status"></p>
        <div class="site-matches" aria-label="Stores on the 2026 plan"></div>
      </div>
    </section>
    <div class="site-foot">
      <p>${link(brochureURL,'2026 building brochure '+icon('northeast'),'text-link','target="_blank" rel="noopener noreferrer"')} · Shop outlines are approximate. Grey units have no confirmed directory match. Follow signs for walking paths.</p>
      <nav aria-label="Other plans">
        ${link(pathFor('site-plan','courts'),'Courts '+icon('right'))}
        ${link(pathFor('site-plan','approaches'),'Road approaches '+icon('right'))}
        ${link(pathFor('site-plan','precinct'),'Precinct '+icon('right'))}
      </nav>
    </div>`;
}

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));

function storeButtons(items,selected) {
  return items.map(place=>`<button type="button" data-site-store="${place.id}" aria-pressed="${place.id===selected}">
    <span>${safe(place.name)}<small>${safe(placeLocation(place))}${siteUnit(place)?'':' · Unit unconfirmed on this plan'}</small></span>${icon('right')}</button>`).join('');
}

export function connectStorePlan(root, entry, state, signal, setUrl) {
  const scope=root.querySelector('.site-finder');
  const canvas=scope.querySelector('.site-canvas');
  const svg=scope.querySelector('.site-drawing');
  const plots=[...svg.querySelectorAll('[data-plot]')];
  const pin=scope.querySelector('.site-beacon');
  const panel=scope.querySelector('#site-selected');
  const search=scope.querySelector('#site-search');
  const matches=scope.querySelector('.site-matches');
  const results=scope.querySelector('#site-suggestions');
  let width, height, frame;
  let view=entry.view;
  const selected=()=>findPlace(entry.selected);
  const mapped=()=>siteUnit(selected());

  function paint(next) {
    const span=clamp(next.span,85,Math.max(970,460*width/height));
    const vertical=span*height/width;
    const x=clamp(next.x,535,1355), y=clamp(next.y,96,490);
    view=entry.view={x,y,span};
    svg.setAttribute('viewBox', [x-span/2,y-vertical/2,span,vertical].join(' '));
    svg.dataset.scale=width/span>1.75?'near':width/span>1.02?'middle':'far';
    const current=mapped();
    pin.hidden=!current;
    if (current) {
      pin.style.left=((current[1]-x)/span+.5)*100+'%';
      const lift=landmarks[current[4][0]] ? Math.min(42,16*width/span) : 1;
      pin.style.top=`calc(${((current[2]-y)/vertical+.5)*100}% - ${lift}px)`;
    }
    canvas.querySelector('[data-zoom="in"]').disabled=span<=85;
    canvas.querySelector('[data-zoom="out"]').disabled=span>=Math.max(970,460*width/height);
  }

  function move(to,animate=true) {
    cancelAnimationFrame(frame);
    if (!animate || !view || reduceMotion()) return paint(to);
    const start=performance.now(),from=view;
    function tick(now){
      const k=Math.min(1,(now-start)/320);
      const lerp=key=>from[key]+(to[key]-from[key])*(1-(1-k)**3);
      paint({x:lerp('x'),y:lerp('y'),span:lerp('span')});
      if(k<1) frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }

  function home(full=false,animate=true) {
    const place=selected(),unit=siteUnit(place);
    const aspect=width/height;
    const compact=aspect<1.45;
    if (!full && unit) {
      const wide=['checkers-hyper','checkers-medirite','builders-warehouse'].includes(place.id);
      move({x:unit[1],y:unit[2],span:Math.max(wide?356:212,(wide?290:185)*aspect)},animate);
    } else if (!full && compact) move({x:753,y:295,span:Math.max(461,410*aspect)},animate);
    else move({x:942,y:289,span:Math.max(906,460*aspect)},animate);
  }

  function measure() {
    width=canvas.clientWidth;
    height=canvas.clientHeight;
    if (!width || !height) return;
    if (view) paint(view);
    else home(false,false);
  }
  const observer=new ResizeObserver(measure);
  measure();
  observer.observe(canvas);
  signal.addEventListener('abort',()=>{observer.disconnect();cancelAnimationFrame(frame);},{once:true});

  function updateMatches() {
    const items=entry.scope==='saved'
      ? state.wander.map(findPlace).filter(Boolean)
      : places.filter(p=>siteUnit(p)&&(entry.scope==='all'||p.group===entry.scope)).sort((a,b)=>a.name.localeCompare(b.name));
    const active=new Set(items.map(p=>p.id));
    plots.forEach((plot,i)=>{
      const ids=units[i][4];
      plot.classList.toggle('active',ids.includes(entry.selected));
      plot.classList.toggle('dimmed',entry.scope!=='all' && !ids.some(id=>active.has(id)) && !ids.includes(entry.selected));
    });
    for(const filter of scope.querySelectorAll('[data-scope]'))filter.setAttribute('aria-pressed',String(entry.scope===filter.dataset.scope));
    const count=items.filter(siteUnit).length;
    scope.querySelector('.site-count').textContent=entry.scope==='saved'
      ? `${count} of ${items.length} saved stops on this plan`
      : `${count} ${count===1?'place':'places'} on the 2026 plan`;
    matches.innerHTML=items.length ? storeButtons(items,entry.selected)
      : link('#/plan-trip',icon('plus')+' Plan my visit','text-link');
  }

  function choose(id,fromList=false) {
    entry.selected=id;
    if (entry.scope!=='all' && (entry.scope==='saved'?!state.wander.includes(id):selected()?.group!==entry.scope))
      entry.scope='all';
    results.hidden=true;
    search.value='';
    search.blur();
    setUrl(id);
    panel.innerHTML=sidePanel(selected(),state);
    updateMatches();
    home();
    if (fromList) {
      panel.querySelector('h2 a')?.focus({preventScroll:true});
      if (matchMedia('(max-width:860px)').matches) scope.scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'});
    }
  }

  function suggest() {
    const text=search.value.trim();
    results.hidden=!text;
    if(!text)return;
    const items=findMatches(places,text).slice(0,6);
    results.innerHTML=items.length ? storeButtons(items,entry.selected)
      : link(pathFor('search',text),'Search the whole mall '+icon('arrow'),'nm-outbound');
  }
  search.addEventListener('input',suggest);
  search.addEventListener('focus',suggest);
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('.site-search'))results.hidden=true;
  },{signal});
  scope.querySelector('.site-search').addEventListener('keydown',e=>{
    if(results.hidden)return;
    if(e.key==='Enter' && e.target===search){
      e.preventDefault();results.querySelector('button,a')?.click();return;
    }
    if(e.key==='Escape'){search.focus();results.hidden=true;return;}
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    const options=[search,...results.querySelectorAll('button,a')];
    options[(options.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+options.length)%options.length].focus();
  });

  function zoom(factor,dx=0,dy=0,animate=true){
    const span=clamp(view.span*factor,85,Math.max(970,460*width/height));
    const delta=(view.span-span)/width;
    move({x:view.x+dx*delta,y:view.y+dy*delta,span},animate);
  }
  scope.addEventListener('click',event=>{
    const el=event.target.closest('button');
    if (!el) return;
    if (el.dataset.siteStore) choose(el.dataset.siteStore,true);
    if (el.hasAttribute('data-clear-place')) {choose('');search.focus({preventScroll:true});}
    if (el.dataset.scope) {
      entry.scope=el.dataset.scope;
      if (entry.selected && entry.scope!=='all') {
        entry.selected='';setUrl('');panel.innerHTML='';
      }
      updateMatches();
      matches.scrollTop=0;
      home();
    }
    const action=el.dataset.zoom;
    if (action==='fit') home(true);
    if (action==='centre') home();
    if (action==='in'||action==='out') zoom(action==='in' ? .7 : 1/.7);
  });
  canvas.addEventListener('keydown',e=>{
    if(e.target!==canvas)return;
    const delta=view.span*.11;
    if(['+','=','-'].includes(e.key)) zoom(e.key==='-'?1.4:.7);
    else if(e.key==='0') home();
    else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))
      move({...view,x:view.x+(e.key==='ArrowRight'?delta:e.key==='ArrowLeft'?-delta:0),
        y:view.y+(e.key==='ArrowDown'?delta:e.key==='ArrowUp'?-delta:0)},false);
    else return;
    e.preventDefault();
  });
  canvas.addEventListener('wheel',event=>{
    if(!event.ctrlKey && !canvas.matches(':focus-within'))return;
    event.preventDefault();
    const rect=canvas.getBoundingClientRect();
    zoom(Math.exp(clamp(event.deltaY,-150,150)*.002),event.clientX-rect.left-width/2,event.clientY-rect.top-height/2,false);
  },{passive:false});

  const pointers=new Map();
  let press;
  const gesture=()=>{
    const [a,b]=pointers.values();
    return b ? {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)} : a;
  };
  canvas.addEventListener('pointerdown',e=>{
    if (e.button!==0 || e.target.closest('button')) return;
    cancelAnimationFrame(frame);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const plot=e.target.closest('[data-plot]')?.dataset.plot;
    press=pointers.size===1 ? {x:e.clientX,y:e.clientY,plot}:null;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId)) return;
    const from=gesture();
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const to=gesture();
    if (press && Math.hypot(to.x-press.x,to.y-press.y)<6) return;
    press=null;
    if (from.distance && to.distance) {
      const rect=canvas.getBoundingClientRect();
      zoom(from.distance/to.distance,from.x-rect.left-width/2,from.y-rect.top-height/2,false);
    }
    const scale=view.span/width;
    paint({...view,x:view.x-(to.x-from.x)*scale,y:view.y-(to.y-from.y)*scale});
  });
  canvas.addEventListener('pointerup',e=>{
    if (!pointers.delete(e.pointerId)) return;
    if (press?.plot!==undefined) {
      const ids=units[press.plot][4].filter(id=>siteUnit(findPlace(id)));
      const id=ids.find(key=>entry.scope==='saved'?state.wander.includes(key):findPlace(key).group===entry.scope) || ids[0];
      if (id) choose(id);
    }
    press=null;
  });
  canvas.addEventListener('pointercancel',e=>{pointers.delete(e.pointerId);press=null;});
  canvas.addEventListener('lostpointercapture',e=>{pointers.delete(e.pointerId);press=null;});
  entry.scope ||= 'all';
  panel.innerHTML=sidePanel(selected(),state);
  updateMatches();
}
