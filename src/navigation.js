import { icon, iconButton, link, pathFor } from './ui.js';
import { reduceMotion } from './settings.js';

export const tabs = [
  ['home','home','Home'], ['explore','compass','Explore'], ['navigate','map','Map'], ['wander','list','My Visit'],
];

const groups = [
  ['Discover',[
    ['promotions','tag','Promotions','Weekly and monthly offers'],
    ['exhibitions','calendar','Exhibition Courts','Compare courts, rates and locations'],
    ['events','spark','Things to do','Ideas for your next visit'],
    [['explore','precinct'],'compass','Newmarket precinct','Entrances A–E, backup power & neighbourhood'],
    ['favourites','heart','Favourites','Stores you’ve saved'],
  ]],
  ['Plan your visit',[
    [['navigate','arrival'],'route','360° Entrance explorer','Preview Gates A–E before you arrive'],
    ['hours','clock','Trading hours','Check when the centre opens'],
    ['commute','car','Directions & parking','Plan your arrival'],
    [['service','guest-services'],'info','Guest services','Find help at the mall'],
  ]],
  ['App',[
    ['settings','settings','Settings','Appearance, motion and autoplay'],
    ['more','user','Visitor tools','Saved places and visitor information'],
    ['support','info','Help and feedback','Contact reception or report a correction'],
    ['studio','calendar','Promotion Hub','Staff and retailer campaigns'],
  ]],
];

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
          {scale:1.27, offset:.52},
          {translate:'0 0', scale:1},
        ],
        {duration:320, easing:'cubic-bezier(.25,.8,.25,1)'},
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

export function menuView() {
  return `<dialog id="mall-menu" class="mall-menu" aria-labelledby="mall-menu-title">
    <div class="menu-heading"><h2 id="mall-menu-title">More at Newmarket</h2>
      ${iconButton('close-menu','close','Close menu','autofocus')}</div>
    <nav class="menu-grid" aria-label="More places in the app">
      ${groups.map(([heading,items]) => `<section class="menu-group"><h3>${heading}</h3>
        ${items.map(([route,glyph,title,description]) => link(pathFor(...[route].flat()),
          `<span class="menu-glyph">${icon(glyph)}</span><span><strong>${title}</strong><small>${description}</small></span>${icon('right')}`,'menu-link')).join('')}
        ${heading === 'App' ? `<button class="menu-link" type="button" data-action="open-shopper-tour" aria-haspopup="dialog">
          <span class="menu-glyph">${icon('play')}</span><span><strong>Shopper tour</strong><small>Try the app’s main features</small></span>${icon('right')}</button>
          <button class="menu-link" type="button" data-action="open-suggestions" aria-haspopup="dialog" aria-controls="newmarket-suggestions">
          <span class="menu-glyph">${icon('chat')}</span><span><strong>Suggestions</strong><small>Share feedback or report a fix</small></span>${icon('right')}</button>` : ''}
      </section>`).join('')}
    </nav>
  </dialog>`;
}

export function connectMenu(dialog) {
  const triggers = [...document.querySelectorAll('[data-action="open-menu"]')];
  dialog.addEventListener('close', () => {
    triggers.forEach(trigger => trigger.setAttribute('aria-expanded','false'));
  });
  dialog.addEventListener('click', event => {
    // A click on the backdrop is delivered to the dialog outside its bounds.
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
}


export function updateVisitBadge(visitCount) {
  const item = document.querySelector('[data-visit-dock]');
  if (!item) return;
  const badge = item.querySelector('.dock-count');
  badge.textContent = visitCount;
  badge.hidden = visitCount === 0;
  item.setAttribute('aria-label', visitCount ? `My Visit, ${visitCount} saved stops` : 'My Visit');
}
