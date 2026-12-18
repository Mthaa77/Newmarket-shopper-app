import { siteHref } from './site-units.js';
// Resolve shopper requests against the current local directory. No location or
// account is needed, and a search never changes My Visit by itself.
import { findMatches, placeLocation, places, services, isOpenNow } from './data.js';
import { normalizeSearch } from './search-index.js';
import { searchIntent } from './search-intent.js';
import { entrancePins, shopPins, nearestEntranceForStops } from './map-layout.js';
import { icon, link, mapHref, pathFor, placeHref, safe } from './ui.js';
import { isAgeRestricted } from './mall-experience.js';

export const quickNeeds = [
  ['Coffee','coffee'], ['Groceries','basket'], ['Pharmacy','medical'], ['Lunch','dine'],
  ['ATM','bank'], ['Clothing','shirt'], ['Hardware','home'], ['Books','bookmark'],
];

export function splitErrands(text) {
  // Ampersands belong to store names such as Mugg & Bean.
  return text.split(/\s*(?:[,;+]|\bthen\b)\s*/i).map(term=>term.trim()).filter(Boolean);
}

// For broad tasks, lead with a close category fit, e.g. a supermarket
// rather than the first speciality store alphabetically. Always offer swaps.
const preferred = {
  groceries:['checkers-hyper','food-lovers-market'],
  pharmacy:['dis-chem','checkers-medirite'],
  coffee:['mugg-and-bean','seattle-coffee-company'],
  lunch:['rocomamas','panarottis','wimpy'],
  atm:['fnb-and-atms','nedbank-and-atms','capitec-and-atm'],
  hardware:['builders-warehouse','plumblink-plus'],
  takkies:['mr-price-sport'],
  boots:['outdoor-warehouse'],
  charger:['incredible-connection','cell-c'],
};
export function placesForNeed(term) {
  const matches = findMatches(places,term);
  const exact = normalizeSearch(term).trim();
  const preferredTerm = ({
    apteek:'pharmacy', ikhemisi:'pharmacy', chemist:'pharmacy', prescription:'pharmacy',
    umuthi:'pharmacy', prescriptions:'pharmacy', scripts:'pharmacy', grocery:'groceries',
    ikhofi:'coffee', koffie:'coffee', 'coffee shop':'coffee', cash:'atm', banke:'atm', imali:'atm',
    kruideniersware:'groceries', kos:'lunch', ukudla:'lunch', meds:'pharmacy', medicine:'pharmacy',
    painkillers:'pharmacy', sneakers:'takkies', trainers:'takkies', tools:'hardware', diy:'hardware',
  })[exact] || exact;
  const choices = Object.hasOwn(preferred,preferredTerm) ? preferred[preferredTerm] : [];
  return matches.filter(p=>!isAgeRestricted(p) || normalizeSearch(p.name).trim() === exact)
    .sort((a,b)=> {
      const rank = p => {
        const name = normalizeSearch(p.name).trim();
        if (name === exact || p.unit === term) return 0;
        if (choices.includes(p.id)) return 0.1+choices.indexOf(p.id)/10;
        if (name.startsWith(exact)) return 1;
        if (shopPins[p.id]) return 2;
        return 3;
      };
      return rank(a) - rank(b);
    });
}

export function newStop(term) {
  const label = term.trim();
  return {term:label, id:placesForNeed(label)[0]?.id || ''};
}

const tasks = [
  [/^(?:toilet|loo|bathroom|washroom|restroom|toilette|indlu yangasese)/, 'Washrooms', 'wash', 'service/washrooms'],
  [/^(?:park(?:ing)?|car|my car|find my car|parkeer|indawo yokupaka)\b/, 'Save or find my car', 'car', 'transport/find-my-car'],
  [/^(?:directions|directions to|arrival|getting here|transport|uber|bolt|taxi)/, 'Directions & parking', 'location', 'commute'],
  [/^(?:hours|opening|closing|trading|what time|times|tye|ure|amahora)\b/, 'Trading hours', 'clock', 'hours'],
  [/^(?:accessible|accessibility|family|baby chang|changing room|wheelchair|pram|step free)/, 'Accessibility & family enquiries', 'access', 'service/accessibility'],
  [/^(?:security|reception|contact|customer|help|lost|found)/, 'Mall reception', 'phone', 'service/guest-services'],
  [/^(?:offers?|specials?|deals?|promos?|discounts?)/, 'Offers', 'tag', 'promotions'],
  [/^(?:map|floor plan|layout|directions inside)/, 'Mall map', 'map', 'navigate'],
  [/^(?:trails?|activities|things to do)/, 'Things to do', 'route', 'events'],
  [/^(?:exhibit|rent|court)/, 'Exhibition courts', 'calendar', 'exhibitions'],
];

export function taskMatches(query) {
  const q = normalizeSearch(query).trim();
  const gate = /^(?:gate|entrance|ingang) ([a-e])$/.exec(q);
  if (gate) {
    const pin = entrancePins.find(item=>item.id===gate[1]);
    return [{title:`Entrance ${pin.label} · ${pin.name}`, glyph:'pin', href:pathFor('navigate','from',pin.id)}];
  }
  return tasks.filter(([pattern])=>pattern.test(q)).map(([,title,glyph,route])=>({title,glyph,href:'#/'+route}));
}

export const planPath = query => pathFor('plan-trip','list',query);
export const planLink = query => link(planPath(query),
  `${icon('route')}<span><strong>Plan ${splitErrands(query).length} errands</strong><small>Choose shops and review your stops</small></span>${icon('right')}`,'nm-match');

export function discoverySuggestions(query) {
  if (!query) return `<p class="nm-suggest-title">Try a search</p><div class="nm-examples">${
    ['Coffee','Pharmacy','ATM','Shop 11'].map(term=>link(pathFor('search',term),term)).join('')}</div>${planLink('Coffee + Groceries + Pharmacy')}`;
  if (splitErrands(query).length > 1) return planLink(query);
  const intent = searchIntent(query, places);
  const suggestions = taskMatches(query);
  const placesFound = intent.anchor || intent.choices || !intent.term ? [] : findMatches(places,intent.term)
    .filter(p=>!intent.openOnly || isOpenNow(p)).slice(0,3);
  if (!suggestions.length && !intent.openOnly && !intent.anchor && !intent.choices)
    suggestions.push(...findMatches(services,query).slice(0,1).map(s=>({title:s.name,glyph:s.icon,href:pathFor('service',s.id)})));
  return suggestions.map(s=>link(s.href,`${icon(s.glyph)}<span>${safe(s.title)}</span>${icon('right')}`,'nm-match')).join('') +
    placesFound.map(place=>{
      const gate = shopPins[place.id] && nearestEntranceForStops([place.id])?.entrance.label;
      const detail = placeLocation(place)+(gate ? ' · Gate '+gate : '');
      return `<div class="nm-suggestion">${link(placeHref(place),
        `${icon(place.group==='dine'?'dine':'storefront')}<span><strong>${safe(place.name)}</strong><small>${safe(detail)}</small></span>`,'nm-match')}
        ${gate ? link(mapHref(place),icon('map'),'nm-locate',`aria-label="View ${safe(place.name)} on map"`) : siteHref(place) ? link(siteHref(place),icon('layers'),'nm-locate',`aria-label="View ${safe(place.name)} on the store plan"`) : ''}</div>`;
    }).join('') + link(pathFor('search',query),`${icon('search')}<span>Search for “${safe(query)}”</span>${icon('arrow')}`,'nm-match nm-find-all');
}
