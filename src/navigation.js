import { icon, iconButton, iconLink, link, pathFor, safe } from './ui.js';
import { reduceMotion } from './settings.js';

export const tabs = [
  ['home','home','Home'], ['explore','compass','Explore'], ['navigate','map','Map'], ['wander','list','My Visit'],
];

const groups = [
  ['Discover',[
    ['around-alberton','pin','Around Alberton','Explore the neighbourhood'],
    ['about-mall','info','About Newmarket','Our story and the precinct'],
    [['home','gallery'],'camera','Photo gallery','Browse Newmarket in pictures'],
    ['promotions','tag','Promotions','Browse retailer offers'],
    ['exhibitions','calendar','Exhibition Courts','Compare courts, rates and locations'],
    ['events','spark','Things to do','What’s on, exhibitions and trails'],
    [['explore','precinct'],'compass','Newmarket precinct','Entrances and nearby landmarks'],
    ['favourites','heart','Favourites','Stores you’ve saved'],
  ]],
  ['My visit',[
    ['plan-trip','list','Plan a visit','Build a route around your errands'],
    [['transport','find-my-car'],'car','Find my car','Save or retrieve your parking note'],
    [['navigate','arrival'],'route','360° Entrance explorer','Preview Gates A–E before you arrive'],
    ['hours','clock','Trading hours','Check when the centre opens'],
    ['commute','car','Directions & parking','Plan your arrival'],
    [['service','guest-services'],'info','Guest services','Find help at the mall'],
  ]],
  ['App',[
    ['settings','settings','Settings','Appearance, motion and autoplay'],
    ['welcome','home','Welcome screen','Start the shopper experience'],
    ['reference','info','About the app','Carter Digitals, privacy and support'],
    ['more','user','Visitor tools','Saved places and visitor information'],
    ['support','info','Help and feedback','Contact reception or report a correction'],
  ]],
];

export function shopperHeader({ page, id, label, main, place, state }) {
  const visitCount = state.wander.length;
  const links = [
    ['home','Home',page === 'home'],
    ['explore','Explore',['directory','place','explore'].includes(page) && id !== 'dine'],
    ['directory/dine','Dining',['directory','explore'].includes(page) && id === 'dine'],
    ['navigate','Mall map',page === 'navigate'||page === 'site-plan'],
    ['promotions','Offers',['promotions','promotion','offers'].includes(page)],
    ['more','Visitor info',['more','hours','commute','transport','service'].includes(page)],
  ];
  const favourite = place && state.favourites.includes(place.id);
  return `<header class="nm-header${main ? '' : ' nm-subpage'}">
    <div class="nm-bar">
      ${link('#/home','<img src="/public/brand/wordmark-navy.png" alt="Mall at Newmarket" width="588" height="147"><span>by Carter Digitals</span>','nm-brand','aria-label="Mall at Newmarket home, by Carter Digitals"')}
      ${main ? '' : `<div class="nm-back">${iconButton('back','back','Go back')}<span>${safe(label)}</span></div>`}
      <nav aria-label="Mall shortcuts">${links.map(([route,name,active]) =>
        link('#/'+route,name,'',active ? 'aria-current="page"' : '')).join('')}</nav>
      <div class="nm-tools">
        ${page !== 'home' && !place ? iconLink('#/search','search','Search') : ''}
        ${place ? iconButton('favourite','heart',favourite ? 'Remove from favourites' : 'Add to favourites',`data-id="${place.id}" aria-pressed="${favourite}"`) + iconButton('share','share','Share place',`data-id="${place.id}"`)
          : iconLink('#/favourites','heart','Favourites','icon-button nm-hearts')}
        ${link('#/wander',icon('bookmark')+'My Visit'+`<span data-visit-total${visitCount ? '' : ' hidden'}>${visitCount}</span>`,'nm-visit',page === 'wander' ? 'aria-current="page"' : '')}
        ${iconButton('open-menu','menu','Open menu','aria-haspopup="dialog" aria-controls="mall-menu" aria-expanded="false"')}
      </div>
    </div>
    ${main ? '' : `<div class="nm-crumb">${iconButton('back','back','Back')}<span>${safe(label)}</span></div>`}
  </header>`;
}

export function navigationDock(destination, visitCount) {
  const selectedSlot = destination === 'more' ? tabs.length + 1 : tabs.findIndex(([id]) => id === destination) + 1;
  return `<nav class="bottom-nav floating-dock" aria-label="Main navigation"><div>
    ${selectedSlot ? `<span class="dock-selection" data-slot="${selectedSlot}" style="--dock-slot:${selectedSlot}" aria-hidden="true"></span>` : ''}
    ${tabs.map(([id,glyph,name]) => {
      const count = id === 'wander' ? `<small class="dock-count" aria-hidden="true"${visitCount ? '' : ' hidden'}>${visitCount}</small>` : '';
      const attrs = [destination === id ? 'aria-current="page"' : '', count ? `data-visit-dock aria-label="${visitCount ? `My Visit, ${visitCount} saved stops` : 'My Visit'}"` : ''].join(' ');
      return link(pathFor(id), `<span class="dock-icon">${icon(glyph)}${count}</span><span>${name}</span>`, destination === id ? 'active' : '', attrs);
    }).join('')}
    <button type="button" class="${destination === 'more' ? 'active' : ''}" data-action="open-menu"
      aria-haspopup="dialog" aria-controls="mall-menu" aria-expanded="false"><span class="dock-icon">${icon('menu')}</span><span>More</span></button>
  </div></nav>`;
}

export function captureDock(root) {
  if (reduceMotion()) return null;
  const dock = root.querySelector('.floating-dock');
  const selection = dock?.querySelector('.dock-selection');
  return {mounted:Boolean(dock), slot:selection?.dataset.slot, left:selection?.getBoundingClientRect().left};
}

export function animateDock(root, previous) {
  const dock = root.querySelector('.floating-dock');
  if (!previous || !dock?.animate) return;
  if (!previous.mounted) {
    dock.animate(
      [{opacity:0, translate:'0 12px', scale:.98}, {opacity:1, translate:'0 0', scale:1}],
      {duration:330, easing:'cubic-bezier(.2,.78,.22,1)'},
    );
    return;
  }
  const selection = dock.querySelector('.dock-selection');
  if (!selection) return;
  if (previous.left === undefined) {
    selection.animate([{opacity:0, scale:.5}, {opacity:1, scale:1}], {duration:245, easing:'ease-out'});
  } else {
    const distance = previous.left - selection.getBoundingClientRect().left;
    if (Math.abs(distance) > 1) {
      selection.animate(
        [
          {translate:`${distance}px 0`, scale:1},
          {scale:'1.1 .95', offset:.42},
          {translate:'0 0', scale:1},
        ],
        {duration:390, easing:'cubic-bezier(.21,.83,.25,1)'},
      );
    }
  }
  if (previous.slot !== selection.dataset.slot) {
    dock.querySelector('.active .dock-icon')?.animate(
      [{transform:'scale(.9)'}, {transform:'translateY(-3px) scale(1.12)', offset:.55}, {transform:'none'}],
      {duration:275, easing:'cubic-bezier(.22,.82,.22,1)'},
    );
  }
}

function stopLabel(count) {
  return count ? count + ' saved ' + (count === 1 ? 'stop' : 'stops') : 'Build a list';
}

export function menuView(visitCount = 0) {
  return `<dialog id="mall-menu" class="mall-menu" aria-labelledby="mall-menu-title">
    <div class="menu-heading"><div><span> MALL AT NEWMARKET </span><h2 id="mall-menu-title">More to explore</h2></div>
      ${iconButton('close-menu','close','Close menu','autofocus')}</div>
    <div class="menu-scroll">
    <div class="menu-picks">
      ${link('#/wander',icon('list')+`<strong>My Visit</strong><small data-menu-count>${stopLabel(visitCount)}</small>`)}
      ${link('#/navigate/arrival',icon('compass')+'<strong>360° view</strong><small>See entrances</small>')}
      ${link('#/events',icon('spark')+'<strong>Trails</strong><small>Earn stamps</small>')}
    </div>
    ${link('#/studio',icon('storefront')+'<span><strong>Promotion Hub</strong><small>Retailer &amp; marketing sign-in</small></span>'+icon('arrow'),'menu-studio')}
    <div class="menu-tools">
    <label>${icon('search')}<input type="search" placeholder="Search menu" aria-label="Search menu" autocomplete="off"></label>
    <div class="menu-switch" role="group" aria-label="Menu category">
      ${groups.map(([title],i)=>`<button type="button" data-group="${i}" aria-pressed="${!i}">${title}</button>`).join('')}
    </div></div>
    <p class="menu-empty" role="status" hidden>No matching tools. Try “parking” or “hours”.</p>
    <nav class="menu-grid" aria-label="More places in the app">
      ${groups.map(([heading,items]) => `<section class="menu-group"><h3>${heading}</h3>
        ${items.map(([route,glyph,title,description]) => link(pathFor(...[route].flat()),
          `<span class="menu-glyph">${icon(glyph)}</span><span><strong>${title}</strong><small>${description}</small></span>${icon('right')}`,'menu-link')).join('')}
        ${heading === 'App' ? `<button class="menu-link" type="button" data-action="open-shopper-tour" aria-haspopup="dialog">
          <span class="menu-glyph">${icon('play')}</span><span><strong>Shopper tour</strong><small>Try the app’s main features</small></span>${icon('right')}</button>
          <button class="menu-link" type="button" data-action="open-suggestions" aria-haspopup="dialog" aria-controls="newmarket-suggestions">
          <span class="menu-glyph">${icon('chat')}</span><span><strong>Suggestions</strong><small>Share feedback or report a fix</small></span>${icon('right')}</button>` : ''}
      </section>`).join('')}
    </nav></div>
  </dialog>`;
}

export function connectMenu(dialog) {
  const input = dialog.querySelector('input');
  const tabs = [...dialog.querySelectorAll('[data-group]')];
  const sections = [...dialog.querySelectorAll('.menu-group')];
  const scroll = dialog.querySelector('.menu-scroll');
  let active = 0;
  function update() {
    const query = input.value.toLowerCase().trim();
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(!query && i===active)));
    sections.forEach((section,i)=>{
      for(const row of section.querySelectorAll('.menu-link')) {
        row.hidden = Boolean(query && !row.textContent.toLowerCase().includes(query));
      }
      section.hidden = query ? !section.querySelector('.menu-link:not([hidden])') : i!==active;
    });
    dialog.querySelector('.menu-empty').hidden = sections.some(section=>!section.hidden);
  }
  tabs.forEach((tab,i)=>tab.addEventListener('click',()=>{
    input.value=''; active=i; update(); scroll.scrollTop=0;
  }));
  input.addEventListener('input',()=>{update();scroll.scrollTop=0;});
  update();
  const triggers = [...document.querySelectorAll('[data-action="open-menu"]')];
  dialog.addEventListener('close', () => {
    input.value=''; active=0; update(); scroll.scrollTop=0;
    triggers.forEach(trigger => trigger.setAttribute('aria-expanded','false'));
  });
  dialog.addEventListener('cancel',event=>{
    if(input.value){event.preventDefault();input.value='';update();return;}
    event.preventDefault();dismissMenu(dialog);
  });
  dialog.addEventListener('click', event => {
    // A click on the backdrop is delivered to the dialog outside its bounds.
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) dismissMenu(dialog);
  });
}


export function updateVisitBadge(visitCount) {
  const total = document.querySelector('[data-visit-total]');
  if (total) {
    total.textContent = visitCount;
    total.hidden = !visitCount;
  }
  const count = document.querySelector('[data-menu-count]');
  if (count) count.textContent = stopLabel(visitCount);
  const item = document.querySelector('[data-visit-dock]');
  if (!item) return;
  const badge = item.querySelector('.dock-count');
  badge.textContent = visitCount;
  badge.hidden = visitCount === 0;
  item.setAttribute('aria-label', visitCount ? `My Visit, ${visitCount} saved stops` : 'My Visit');
}

export function dismissMenu(dialog) {
  if (!dialog.open || dialog.dataset.closing) return;
  if (reduceMotion() || !dialog.animate) return dialog.close();
  dialog.dataset.closing='true';
  const end = ()=>{delete dialog.dataset.closing;if(dialog.open)dialog.close();};
  dialog.animate([{opacity:1},{opacity:0,translate:'0 20px',scale:.985}],
    {duration:155,easing:'ease-in'}).finished.then(end,end);
}
