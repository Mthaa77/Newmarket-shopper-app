import { today } from './campaigns.js';
import { isPublicHoliday } from './public-holidays.js';
import { tenantRecords } from './tenants.js';
import { googleDirections, mallLocation } from './mall-location.js';

export const mall = {
  ...mallLocation,
  phone:'011 907 1000',
  tel:'+27119071000',
  email:'reception@mallatnewmarket.co.za',
  website:'https://www.mallatnewmarket.co.za/',
  directory:'https://www.mallatnewmarket.co.za/newmarket-mall-store-directory',
  property:'https://moolmangroup.co.za/portfolio/mall-at-newmarket/',
  map:'https://www.mallatnewmarket.co.za/images/Building%20Layout%20-%20MALL%20AT%20NEWMARKET.pdf',
  directions:googleDirections(),
};

export const groups = {
  shop:{name:'Shop',icon:'bag',image:'shop',title:'From the weekly shop to your next find',categories:{
    'Groceries':'groceries','Fashion & footwear':'shop','Home & hardware':'shop','Tech & mobile':'shop','Jewellery & accessories':'jewellery','Books & stationery':'shop','Sports & outdoors':'fitness','Speciality':'shop','Liquor':'groceries',
  }},
  dine:{name:'Dine',icon:'dine',image:'dining',title:'Make plans over a good meal',categories:{
    'Restaurants':'dining','Cafés':'coffee','Quick bites':'dining','Desserts':'coffee',
  }},
  entertain:{name:'Lifestyle',icon:'spark',image:'fitness',title:'Find something to do today',categories:{
    'Fitness':'fitness','Entertainment':'services',
  }},
  services:{name:'Services',icon:'info',image:'services',title:'Get the essentials sorted',categories:{
    'Banking & ATMs':'services','Health & personal care':'beauty','Automotive':'parking','Property & other':'services',
  }},
};

export const places = tenantRecords.map(([id,name,group,category,unit,phone,image,description,destination]) => ({id,name,group,category,unit,phone,image,description,destination}));
export const findPlace = id => places.find(place => place.id === id);
export function placeLocation(place) {
  if (!place.unit) return 'Shop number unavailable';
  return /^\d/.test(place.unit) ? `Shop ${place.unit}` : place.unit;
}

export const serviceGroups = [
  {name:'Mall information',icon:'info',items:[
    ['guest-services','Mall reception','Call or email mall reception for help planning your visit.'],
    ['exhibitions','Exhibition enquiries','Contact mall reception for current exhibition space availability and rates.'],
    ['lost-property','Lost property enquiries','Call mall reception for guidance if you lost an item during your visit.'],
  ]},
  {name:'Facilities & arrival',icon:'pin',items:[
    ['washrooms','Washrooms','Consult the published mall layout or ask mall reception for the nearest facilities.'],
    ['accessibility','Accessibility enquiries','Contact reception for current information about accessibility and facilities.'],
    ['parking','Surface parking','Use the centre’s surface parking and follow signs at the entrance when you arrive.'],
  ]},
];
export const services = serviceGroups.flatMap(group => group.items.map(([id,name,description]) => ({id,name,description,icon:group.icon,category:group.name})));

export const amenities = [
  {id:'desk',name:'Reception',icon:'info',description:'For help with the centre, contact mall reception.',action:'contact'},
  {id:'washroom',name:'Washrooms',icon:'wash',description:'Check the published layout or ask reception for nearby facilities.',action:'layout'},
  {id:'parking',name:'Parking',icon:'car',description:'Check the arrival guide for road access and save a parking note.',action:'commute'},
  {id:'banking',name:'Banks & ATMs',icon:'gift',description:'Browse banks and ATM listings with their published unit numbers.',action:'banking'},
];

function normalizeSearch(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ');
}
const searchSynonyms = {
  chemist:['pharmacy'],
  meds:['pharmacy','health'],
  medicine:['pharmacy','health'],
  scripts:['pharmacy'],
  checkrs:['checkers'],
  atm:['bank','atms'],
  cash:['bank','atms'],
  money:['bank','atms'],
  specs:['optometrist','optical','eyewear'],
  glasses:['optometrist','optical','eyewear'],
  eyes:['optometrist','optical','eyewear'],
  optom:['optometrist','optical'],
  coffee:['cafe','cafes','coffee'],
  latte:['cafe','cafes','coffee'],
  espresso:['cafe','cafes','coffee'],
  hardware:['hardware','builders','plumbing','diy'],
  tools:['hardware','builders','diy'],
  diy:['hardware','builders'],
  braai:['groceries','butchery','biltong','meat'],
  meat:['groceries','biltong','steakhouse'],
  hair:['barber','beauty','salon'],
  nails:['nail','beauty'],
  gym:['fitness'],
  workout:['fitness'],
  wifi:['tech','mobile','connectivity'],
};
export function findMatches(items, query) {
  const words = normalizeSearch(query).trim().split(/\s+/).filter(Boolean);
  return items.filter(item => {
    const text = normalizeSearch([item.name,item.category,item.unit,item.description,item.group==='dine'?'lunch food meal restaurant':''].join(' '));
    return words.every(word => {
      const variants = Object.hasOwn(searchSynonyms, word) ? [word, ...searchSynonyms[word]] : [word];
      return variants.some(variant => text.includes(variant));
    });
  });
}

export const experiences = [
  {id:'weekend-table',name:'A table for the weekend',label:'Food & drink',image:'dining',description:'Explore sit-down dining, coffee stops and family favourites.',path:['explore','dine']},
  {id:'everyday-essentials',name:'Get your weekly shop sorted',label:'Shopping',image:'groceries',description:'Find groceries, fresh produce and household essentials in one visit.',path:['directory','shop','Groceries']},
  {id:'active-day',name:'Make time to move',label:'Fitness',image:'fitness',description:'Find the centre’s fitness and activity listings.',path:['directory','entertain','Fitness']},
];
export const events = experiences;
export const offers = [
  {id:'sample-weekend',name:'Weekend dining offer preview',place:'mugg-and-bean',group:'dine',terms:'An example of how a future dining promotion could be displayed. This is a demo and cannot be redeemed.'},
  {id:'sample-shopping',name:'Shopping voucher preview',place:'checkers-hyper',group:'shop',terms:'An example of a centre voucher. This is a demo and cannot be redeemed.'},
];
export const parking = [
  {id:'heidelberg',name:'Heidelberg Road side'},
  {id:'ring-road-east',name:'Ring Road East side'},
  {id:'ascot',name:'Ascot Road side'},
  {id:'other',name:'Other / unsure'},
];

export const centreExceptions = Object.create(null);
export const tradingHours = [
  {days:'Monday–Friday',hours:'09:00–18:00'},
  {days:'Saturday',hours:'09:00–17:00'},
  {days:'Sunday',hours:'09:00–15:00'},
  {days:'Public holidays',hours:'09:00–15:00'},
];
function scheduleIndex(date = new Date()) {
  if (isPublicHoliday(today(date))) return 3;
  const day = new Intl.DateTimeFormat('en-GB',{weekday:'short',timeZone:'Africa/Johannesburg'}).format(date);
  return day === 'Sat' ? 1 : day === 'Sun' ? 2 : 0;
}
export function todayHours(date = new Date()) {
  return centreExceptions[today(date)] || tradingHours[scheduleIndex(date)].hours;
}
export function localTimeSAST(date = new Date()) {
  return new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Africa/Johannesburg'}).format(date);
}
function toMinutes(hhmm) {
  const [h,m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}
export function tradingStatus(place = null, date = new Date()) {
  const index = scheduleIndex(date);
  const dateKey = today(date);
  const regularStoreHour = place?.hours?.[index] ?? (index === 3 ? place?.hours?.[2] : undefined);
  const storeHour = place?.exceptionHours?.[dateKey] || (!centreExceptions[dateKey] ? regularStoreHour : '');
  const hours = storeHour || centreExceptions[dateKey] || tradingHours[index].hours;
  const custom = Boolean(storeHour);
  if (/^closed$/i.test(hours)) return { state:'closed', label:'Closed today', hours:'Closed', custom };
  const match = /^(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})$/.exec(hours);
  if (!match) return { state:'open', label:hours, hours, custom };
  const [, openStr, closeStr] = match;
  const nowMin = toMinutes(localTimeSAST(date));
  const openMin = toMinutes(openStr);
  const closeMin = toMinutes(closeStr);
  if (nowMin < openMin) return { state:'closed', label:`Opens at ${openStr}`, hours, custom };
  if (nowMin >= closeMin) return { state:'closed', label:'Closed now', hours, custom };
  if (closeMin - nowMin <= 60) return { state:'closing', label:`Closes at ${closeStr}`, hours, custom };
  return { state:'open', label:`Open until ${closeStr}`, hours, custom };
}
export function isOpenNow(place = null, date = new Date()) {
  return tradingStatus(place, date).state !== 'closed';
}
