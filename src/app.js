import { storePlanView, connectStorePlan } from './site-plan.js';
import { newDraft, visitBuilder, connectBuilder, suggestedOrder } from './visit-builder.js';
import { splitErrands, planPath } from './errands.js';
import { aboutMallView, aroundAlbertonView, brochureDirectoryView, planTripView, sitePlanView } from './brochure-views.js';
import { exhibitionEventPlaceholder, exhibitionPanel, handleExhibitionForm, hydrateExhibitions } from './exhibition-ui.js';
import { shopperHeader, animateDock, captureDock, dismissMenu, navigationDock, menuView, connectMenu, tabs, updateVisitBadge } from './navigation.js';
import { preferences, applyPreferences, autoplayEnabled, reduceMotion, settingsView, writePreference } from './settings.js';
import { connectGallery } from './gallery.js';
import { connectResultsBoard } from './live-results.js';
import { connectHub, formNotice } from './hub-connection.js';
import { directoryStatus, staff, concealCode } from './studio-admin.js';
import { directoryNotice, loadDirectorySnapshot } from './offline.js';
import { contextAction } from './context-actions.js';
import { registerPwa, updatePwa } from './pwa.js';
import * as promos from './promotions.js';
import { applyCampaignFilter, updateCampaignPreview, retailerShell } from './studio-hub.js';
import { publishedPreview, places, findPlace, groups, localTimeSAST, mall, parking, setHoursVerified } from './data.js';
import { initialMap, mapView, updateMap, visitModel } from './map.js';
import { mapArrivalView, syncArrivalDeckDOM } from './map-arrival.js';
import { connectPublicArrivalViewer } from './arrival-viewer.js';
import { connectArrivalPlan } from './arrival-plan.js';
import { gateById } from './mall-location.js';
import { controlStreetView, mountArrivalExplorer, setArrivalStageView, switchArrivalGate, updateArrivalTravelMode } from './google-maps-explorer.js';
import { connectMapCamera, focusMapPoint, operateMapCamera, resetMapCamera, frameVisit } from './map-camera.js';
import { connectMapModel, visitEntrance } from './map-model.js';
import { entranceForParking, entrancePins, nearestEntranceForStops, shopPins } from './map-layout.js';
import { carMeetupNote, mallTrails, prioritizeClosingStops, rideshareNote } from './mall-experience.js';
import { button, empty, heading, icon, iconButton, iconLink, link, mapHref, pathFor, safe } from './ui.js';
import * as views from './views.js';
import { trustFooter, trustView } from './trust.js';
import { createShopperTour } from './tour.js';
import { mountSuggestions } from './suggestions.js';
import { playWelcomeTransition, welcomeView } from './welcome.js';
import { playPressFeedback, blendStory, pinToVisit, advanceVisit } from './interaction-motion.js';
import {
  clearSavedPasses, refreshPass, refreshPassTimer, scanStaffPass, signOutStaff,
  staffForm, staffView, stopPassCamera,
} from './weekend-pass.js';

applyPreferences();

const app = document.querySelector('#app');
const notice = document.querySelector('#notice');
const shopperAssist = document.createElement('aside');
shopperAssist.className = 'shopper-assist';
shopperAssist.setAttribute('aria-label', 'Tour and suggestions');
shopperAssist.hidden = true;
app.after(shopperAssist);
const shopperTour = createShopperTour(openPath, shopperAssist);
const suggestions = mountSuggestions();
const blankState = () => ({ stamps:[], routine:[], bookmarks:[], favourites:[], wander:[], visited:[], car:null, carMeetup:'' });
const key = 'newmarket-guide.v1';
const carPhotoKey = 'newmarket.car-photo.v1';
const recentSearchKey = 'newmarket.recent-searches.v1';
const state = readState();
const entries = new Map();
let current;
let activeMap;
let closeMapModel;
let arrivalExplorer;
let arrivalPlan;
let toastTimer;
let scrollFrame;
let serial = 0;
let spotlightTimer;
let stopGallery;
let carouselPreferencesSignal;
let revealObserver;
let renderedPath, stopResults;
let lastPageId = 0;
let renderedHomeContent;
let pendingNavigation;
let enteringWelcome = false;
let refreshAfterWelcome = false;


function readCarPhoto() {
  try {
    const raw = localStorage.getItem(carPhotoKey);
    return raw && raw.startsWith('data:image/') ? raw : '';
  } catch { return ''; }
}
function writeCarPhoto(dataUrl) {
  try {
    if (dataUrl) localStorage.setItem(carPhotoKey, dataUrl);
    else localStorage.removeItem(carPhotoKey);
    return true;
  } catch { return false; }
}
function readRecentSearches() {
  try {
    const saved = JSON.parse(localStorage.getItem(recentSearchKey) || '[]');
    return Array.isArray(saved) ? saved.filter(item => typeof item === 'string' && item.trim()).slice(0, 5) : [];
  } catch { return []; }
}
function pushRecentSearch(term) {
  const clean = term.trim().slice(0, 60);
  if (!clean) return;
  const next = [clean, ...readRecentSearches().filter(item => item.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
  try { localStorage.setItem(recentSearchKey, JSON.stringify(next)); } catch {}
}
function clearRecentSearches() {
  try { localStorage.removeItem(recentSearchKey); } catch {}
}
const viewState = () => ({ ...state, carPhoto: readCarPhoto() });

function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (!saved || typeof saved !== 'object') return blankState();
    const visit = {
      stamps: mallTrails.filter(t=>Array.isArray(saved.stamps) && saved.stamps.includes(t.id)).map(t=>t.id),
      routine: Array.isArray(saved.routine) ? [...new Set(saved.routine.filter(findPlace))] : [],
      bookmarks: Array.isArray(saved.bookmarks)?saved.bookmarks.filter(id=>typeof id==="string"):[],
      favourites: Array.isArray(saved.favourites) ? saved.favourites.filter(findPlace) : [],
      wander: Array.isArray(saved.wander) ? saved.wander.filter(findPlace) : [],
      visited: Array.isArray(saved.visited) ? saved.visited.filter(findPlace) : [],
      car: typeof saved.car?.bay === 'string' && parking.some(garage => garage.id === saved.car.garage) ? saved.car : null,
      carMeetup: typeof saved.carMeetup === 'string' && findPlace(saved.carMeetup) ? saved.carMeetup : '',
    };
    if (['profile','claimed','readNotice'].some(field => Object.hasOwn(saved, field))) {
      try { localStorage.setItem(key, JSON.stringify(visit)); } catch {}
    }
    return visit;
  } catch {
    return blankState();
  }
}
function save(message) {
  updateVisitBadge(state.wander.length);
  try {
    localStorage.setItem(key,JSON.stringify(state));
    toast(message);
  } catch {
    toast(`${message} Device storage is unavailable for this session.`);
  }
}
function toast(message) {
  clearTimeout(toastTimer);
  notice.textContent = message;
  notice.classList.add('visible');
  toastTimer = setTimeout(() => notice.classList.remove('visible'),3000);
}
function parseRoute() {
  try {
    return location.hash.replace(/^#\/?/,'').split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return ['missing'];
  }
}
const details = {
  settings:'Settings', studio:'Promotion Hub', 'redeem-pass':'Weekend Pass redemption',promotions:'Promotions',promotion:'Promotion', 'submit-promotion':'Retailer submission','shared-visit':'Shared visit',directory:'Directory', place:'Place details', service:'Service details', transport:'Transport',
  commute:'Directions & parking', explore:'Explore Newmarket', more:'Visitor tools',
  search:'Search', events:'Things to do', event:'Visit ideas', notifications:'Notifications',
  hours:'Trading hours', favourites:'Favourites', wander:'My Visit', offers:'Offers',
  offer:'Promotions', account:'Your visit', rewards:'Your visit', reference:'About the app',
  'about-mall':'About Newmarket', 'around-alberton':'Around Alberton', 'site-plan':'Site plan', 'plan-trip':'Plan your visit',
  'brochure-directory':'Directory reference', exhibitions:'Exhibit at Newmarket', 'exhibition-event':'Exhibition',
  privacy:'Privacy notice', terms:'Use of this preview', accessibility:'Accessibility and access', support:'Help and feedback',
};
const moreRoutes = ['about-mall','around-alberton','site-plan','plan-trip','brochure-directory','exhibitions','exhibition-event','favourites','wander','offers','offer','account','rewards','notifications','hours','reference','privacy','terms','accessibility','support','settings','studio','commute','transport','events','event'];
function replaceArrivalHash(gateId, view) {
  if (!location.hash.startsWith('#/navigate/arrival')) return;
  const segments = view && view !== 'entrances' ? [gateId, view] : [gateId];
  const target = pathFor('navigate', 'arrival', ...segments);
  if (location.hash === target) return;
  renderedPath = target;
  history.replaceState(history.state, '', target);
}

function revealArrivalPreview(stage) {
  if (!stage || !matchMedia('(max-width: 960px)').matches) return;
  if (stage.getBoundingClientRect().top < window.innerHeight / 2) return;
  app.querySelector('.arrival-entrance-picker')?.scrollIntoView({
    block: 'start', behavior: reduceMotion() ? 'instant' : 'smooth',
  });
}

function render({scroll = window.scrollY, focus = '', preserveGallery = false} = {}) {
  if (pendingNavigation) return;
  stopResults?.();
  stopResults=undefined;
  if (staff.issued && location.hash!=='#/studio/access') concealCode();
  const existingGallery = preserveGallery ? app.querySelector('.photo-gallery') : null;
  stopPassCamera();
  const previousCover=app.querySelector('[data-draft-photo]')?.dataset.objectUrl;
  if (previousCover) URL.revokeObjectURL(previousCover);
  clearInterval(spotlightTimer);
  carouselPreferencesSignal?.abort();
  carouselPreferencesSignal = new AbortController();
  if (!existingGallery) {
    stopGallery?.();
    stopGallery = undefined;
  }
  closeMapModel?.();
  closeMapModel = undefined;
  arrivalExplorer?.abort();
  arrivalExplorer = undefined;
  arrivalPlan = undefined;
  revealObserver?.disconnect();
  if (location.hash === '#/welcome') {
    shopperAssist.hidden = true;
    if (!app.querySelector('.welcome')) {
      document.title = `Welcome · ${mall.name}`;
      document.body.classList.remove('map-full-open','place-open');
      app.innerHTML = welcomeView();
      window.scrollTo(0,0);
    }
    renderedPath = location.hash;
    if (focus) app.querySelector('#main').focus({preventScroll:true});
    return;
  }
  const [page = 'home', id, option, context] = parseRoute();
  const storeTools=staff.enabled && ['submit-promotion','redeem-pass'].includes(page) && navigator.onLine!==false;
  shopperAssist.hidden = enteringWelcome || page === 'studio' || page === 'redeem-pass' || storeTools;
  if (page === 'studio' && navigator.onLine === false) {
    app.innerHTML = '<main id="main" tabindex="-1"><h1>Staff access unavailable offline</h1><p>Reconnect to manage campaigns or staff.</p><a href="#/home">Back to home</a></main>';
    renderedPath = location.hash;
    if (focus) app.querySelector('#main').focus({preventScroll:true});
    return;
  }
  if (page === 'studio' || storeTools) {
    document.title = (page==='studio'?'Promotion Hub':page==='redeem-pass'?'Weekend Pass':'Retailer submission')+' · '+mall.name;
    document.body.classList.remove('map-full-open','place-open');
    const previousTabs=app.querySelector('.hub-nav');
    const tabsScroll=previousTabs?.scrollLeft || 0;
    const previousTab=previousTabs?.querySelector('[aria-current="page"]')?.getAttribute('href');
    app.innerHTML = storeTools
      ? retailerShell(page==='submit-promotion'?promos.retailerSubmission(id,option):staffView(id,option,current.demoCampaign))
      : promos.studio(id,option);
    delete current.demoCampaign;
    if (renderedPath!==location.hash) {
      app.querySelector('.hub-main')?.classList.add('hub-enter');
      if (page==='studio' && !id && renderedPath &&
          (!renderedPath.startsWith('#/submit-promotion/') || Date.now()-staff.syncedAt>2000)) {
        window.dispatchEvent(new Event('hub-arrived'));
      }
    }
    hydrateExhibitions(app);
    const tabs=app.querySelector('.hub-nav');
    const selected=tabs?.querySelector('[aria-current="page"]');
    if (selected && tabs.scrollWidth>tabs.clientWidth) {
      tabs.scrollLeft = selected.getAttribute('href') === previousTab ? tabsScroll :
        selected.offsetLeft + (selected.clientWidth-tabs.clientWidth)/2;
    }
    applyCampaignFilter(app);
    stopResults=connectResultsBoard(app);
    const form = app.querySelector('#campaign-submit');
    const issued = app.querySelector('[data-issued-code] input');
    if (issued && staff.issued) requestAnimationFrame(()=>{ if (issued.isConnected) issued.focus(); });
    if (form) updateCampaignPreview(form);
    refreshPassTimer(app,render);
    if (focus) app.querySelector('#main')?.focus({preventScroll:true});
    window.scrollTo(0,scroll);
    renderedPath = location.hash;
    return;
  }
  const destination = page==='site-plan' ? 'navigate' : ['wander','plan-trip'].includes(page) ? 'wander' : ['promotions','promotion'].includes(page) ? 'explore' : page === 'home' ? 'home'
    : ['explore','directory','place','service'].includes(page) ? 'explore'
    : moreRoutes.includes(page) ? 'more' : page;
  const main = tabs.some(([tab]) => tab === page);
  const place = page === 'place' ? findPlace(id) : null;
  const activeExplore = id || 'shop';
  let content;
  switch (page) {
    case 'home': content = renderedHomeContent = views.homeView(state,current.plan); break;
    case 'explore': content = views.exploreView(activeExplore); break;
    case 'directory': content = views.directoryView(id, option, Boolean(current.openOnly), {
      query: current.query,
      sort: current.dirSort || 'az',
      layout: current.dirLayout || 'cards',
      savedIds: state.wander,
    }); break;
    case 'place': content = place && views.placeView(place,state)+promos.shelf(place.id,state); break;
    case 'navigate':
      if (id === 'arrival') {
        const requestedGate = option && ['a','b','c','d','e'].includes(option) ? option : (current.arrivalGate || '');
        if (requestedGate) current.arrivalGate = requestedGate;
        current.arrivalView = ['entrances', 'streetview', 'map', 'split'].includes(context)
          ? context
          : option ? 'entrances' : 'streetview';
        content = mapArrivalView(current.mapTravel, {
          gate: requestedGate, visitStops: state.wander, carNote: state.car, view: current.arrivalView,
        });
        break;
      }
      activeMap = current.map ?? initialMap(id,option,navigator.onLine===false ? '2d' : preferences.mapMode,context,state.wander);
      if (navigator.onLine === false) activeMap.mode = '2d';
      current.map = activeMap;
      if (id === 'from' && context === 'sign' && !current.counted) current.counted = promos.trackMapEntry(option);
      content = mapView(activeMap, { visitStops: state.wander, carNote: state.car });
      break;
    case 'commute': content = views.commuteView(state, current.rideshareGate || 'a'); break;
    case 'transport': content = views.transportView(id,viewState()); break;
    case 'search': content = views.searchView(current.query ?? id, { recent: readRecentSearches(), openOnly: Boolean(current.openOnly), stops: state.wander }); break;
    case 'settings': content = settingsView(); break;
    case 'more': content = views.moreView(state); break;
    case 'favourites':
    content = views.savedView(page,state); break;
    case 'wander': content = views.savedView(page,state)+promos.saved(state); break;
    case 'promotions': case 'offers': content=promos.catalogue(id,option,state,current.offerQuery || '');break;
    case 'promotion':
      promos.rememberPlacement(id,option,context);
      content=promos.detail(id,state);
      if(!current.counted && content.includes('campaign-detail')){promos.track(id,'view');current.counted=true;}
      break;
    case 'redeem-pass': content=navigator.onLine === false ? heading('Redemption unavailable offline','Reconnect before redeeming a pass.') : staffView(id,option);break;
    case 'submit-promotion': content=navigator.onLine === false ? heading('Submission unavailable offline','Reconnect before submitting a campaign.') : promos.retailerSubmission(id,option);break;
    case 'shared-visit': {
      const stops=[...new Set((id||'').split(',').filter(findPlace))];
      content=views.sharedVisitView(stops);break;
    }

    case 'offer': content = promos.catalogue(undefined,undefined,state,current.offerQuery || ''); break;
    case 'account': case 'rewards': case 'notifications': content = views.moreView(state); break;
    case 'events': content = views.eventsView(state,exhibitionEventPlaceholder()); break;
    case 'exhibition-event': content = exhibitionEventPlaceholder(id); break;
    case 'exhibitions': content = exhibitionPanel(id); break;
    case 'about-mall': content = aboutMallView(); break;
    case 'around-alberton': content = aroundAlbertonView(id); break;
    case 'site-plan':
      if (id === 'stores') {
        current.site ??= { selected: findPlace(option)?.id || '', scope:'all' };
        content = storePlanView();
      } else content = sitePlanView(id, option);
      break;
    case 'plan-trip':
      if (!id || id === 'list') {
        current.draft ??= newDraft(id === 'list' ? option : '');
        content = visitBuilder(current.draft, state);
      } else content = planTripView(id, option);
      break;
    case 'brochure-directory': content = brochureDirectoryView(); break;
    case 'event': content = views.eventView(id); break;
    case 'service': content = id === 'exhibitions' ? exhibitionPanel() : views.serviceView(id); break;
    case 'hours': content = views.hoursView(); break;
    case 'reference': content = views.referenceView(); break;
    case 'privacy': case 'terms': case 'accessibility': case 'support':
      content = trustView(page); break;
  }
  const label = place?.name ?? (main ? tabs.find(([tab]) => tab === page)[2] : details[page]) ?? 'Page unavailable';
  document.title = page === 'home' ? mall.name : `${label} · ${mall.name}`;
  document.body.classList.remove('map-full-open');
  const previousDock = captureDock(app);
  app.innerHTML = `${shopperHeader({ page, id, label, main, place, state })}
    <main id="main" class="container page-${safe(page)}" tabindex="-1">${content || empty('Page unavailable','This destination could not be found.',link(pathFor('home'),'Back to home','pill primary'))}
      ${trustFooter()}
    </main>
    ${navigationDock(destination,state.wander.length)}${(() => { const action = !['home','events','promotions'].includes(page) && contextAction(page,state); return action ? link(pathFor(...action.route), `<strong>${safe(action.label)}</strong><span>${safe(action.detail)}</span>${icon('right')}`, 'dock-context') : ''; })()}${menuView(state.wander.length)}`;
  showDirectoryNotice();
  hydrateExhibitions(app);
  refreshPassTimer(app,render);
  const campaignForm = app.querySelector('#campaign-submit');
  if(campaignForm) updateCampaignPreview(campaignForm);
  document.body.classList.toggle('place-open',Boolean(place));
  animateDock(app,previousDock);
  connectMenu(app.querySelector('#mall-menu'));
  if(page==='home') connectDay(app);
  if (page==='site-plan' && current.site) {
    connectStorePlan(app,current.site,state,carouselPreferencesSignal.signal,selected=>{
      renderedPath = selected ? pathFor('site-plan','stores',selected) : pathFor('site-plan','stores');
      history.replaceState(history.state,'',renderedPath);
    });
  }
  if (page === 'plan-trip' && current.draft) connectBuilder(app,current.draft,state,ids=>{
    state.wander=ids;
    save('Plan added to My Visit.');
    openPath('#/wander');
  },toast);
  if (page === 'navigate' && id === 'arrival') {
    arrivalExplorer = new AbortController();
    connectPublicArrivalViewer(app, arrivalExplorer.signal);
    arrivalPlan = connectArrivalPlan(app);
    void mountArrivalExplorer(app, {
      signal: arrivalExplorer.signal,
      travelMode: current.mapTravel || 'driving',
      visitStops: state.wander,
      onGateChanged: resolvedGateId => {
        current.arrivalGate = resolvedGateId;
        const stage = app.querySelector('#gmp-arrival-stage');
        replaceArrivalHash(resolvedGateId, stage?.dataset.viewMode);
      },
    });
  } else if (page === 'navigate' && id !== 'arrival') {
    connectMapCamera(activeMap,carouselPreferencesSignal.signal);
    updateMap(activeMap,{results:false, visitStops: state.wander, carNote: state.car});
    closeMapModel = connectMapModel(activeMap,(entrance,place) => {
      activeMap.selected = place?.id ?? '';
      activeMap.entrance = entrance?.id ?? '';
      if (entrance) activeMap.start = entrance.id;
      activeMap.layer = entrance ? 'access' : 'shops';
      activeMap.amenity = '';
      activeMap.query = '';
      app.querySelector('#map-search').value = '';
      const point = entrance?.point ?? shopPins[place?.id];
      if (point && (entrance || !activeMap.start)) focusMapPoint(activeMap,point);
      else if (activeMap.visitMode && !point) frameVisit(activeMap,state.wander);
      updateMap(activeMap, { visitStops: state.wander, carNote: state.car });
    },() => {
      const focusedModel = document.activeElement?.closest('#map-model');
      activeMap.mode = '2d';
      updateMap(activeMap, { visitStops: state.wander, carNote: state.car });
      if (focusedModel) app.querySelector('[data-mode-choice="2d"]').focus({preventScroll:true});
      toast('3D is unavailable. Showing the original 2D plan.');
    },gate => {
      activeMap.start = gate;
      if (gate) resetMapCamera(activeMap);
      updateMap(activeMap,{visitStops:state.wander,carNote:state.car});
    },()=>visitModel(activeMap,state.wander));
  }
  if (page === 'search' || page === 'directory') {
    const input = document.querySelector(page === 'search' ? '#global-search' : '#directory-search');
    if (input && (current.query || current.openOnly)) {
      if (current.query) input.value = current.query;
      renderSearch(input);
    }
  }
  for (const detail of app.querySelectorAll('details')) {
    if (detail.classList.contains('directory-more')) continue;
    if (current.details?.includes(detail.querySelector('summary').textContent)) detail.open = true;
    detail.addEventListener('toggle', () => {
      if (!detail.isConnected) return;
      current.details = [...app.querySelectorAll('details:not(.directory-more)[open] summary')].map(item => item.textContent);
    });
  }
  for (const carousel of app.querySelectorAll('.carousel')) wireCarousel(carousel);
  const gallery = app.querySelector('.photo-gallery');
  if (gallery && existingGallery) gallery.replaceWith(existingGallery);
  else {
    if (existingGallery) stopGallery?.();
    stopGallery = gallery ? connectGallery(gallery,current) : undefined;
  }
  for (const rail of app.querySelectorAll('.slides,.tile-rail')) enableMouseDrag(rail);
  const preferred = focus === 'main' && page === 'search' ? '#global-search' : focus === 'main' ? '#main' : focus;
  if (preferred) document.querySelector(preferred)?.focus({preventScroll:true});
  window.scrollTo(0,scroll);
  const pageContent = document.getElementById('main');
  if (renderedPath !== location.hash) {
    renderedPath = location.hash;
    if (!enteringWelcome && !reduceMotion()) {
      const nextSlot = app.querySelector('.dock-selection')?.dataset.slot;
      const backwards = current.id < lastPageId || Number(nextSlot) < Number(previousDock?.slot);
      pageContent.classList.toggle('route-back', backwards);
      pageContent.classList.add('route-enter');
    }
    lastPageId = current.id;
  }
  observeReveals(pageContent);
  if (page==='home' && id==='gallery' && !current.galleryOpened) {
    current.galleryOpened=true;
    focusGallery();
  }
}

function focusGallery() {
  const section = app.querySelector('.gallery-section');
  if (!section) return;
  section.focus({preventScroll:true});
  section.scrollIntoView({block:section.offsetHeight > innerHeight-150 ? 'start' : 'center',behavior:'instant'});
}

async function enterShopperApp(welcome) {
  if (enteringWelcome) return;
  const entryUrl = location.href;
  let entered = false;

  function revealHome() {
    if (location.href !== entryUrl || !welcome.isConnected) return false;
    history.replaceState(history.state,'',pathFor('home'));
    refreshAfterWelcome = false;
    render({scroll:0,focus:enteringWelcome ? '' : 'main'});
    entered = true;
    return true;
  }

  const wordmark = welcome.querySelector('.welcome-wordmark');
  if (reduceMotion() || document.hidden || !welcome.animate || !wordmark?.complete || !wordmark.naturalWidth) {
    revealHome();
    return;
  }

  enteringWelcome = true;
  app.inert = true;
  try {
    await playWelcomeTransition(revealHome);
  } finally {
    app.inert = false;
    if (refreshAfterWelcome && entered && location.hash === pathFor('home')) render({scroll:0});
    refreshAfterWelcome = false;
    enteringWelcome = false;
    if (entered && location.hash === pathFor('home')) {
      shopperAssist.hidden = false;
      app.querySelector('#main')?.focus({preventScroll:true});
    }
  }
}

function connectDay(root) {
  const hero = root.querySelector('.day-hero');
  const slides = [...hero.querySelectorAll('[data-slide]')];
  const entry = current;
  const selectedIndex = () => Number(entry.heroSlide || 0);
  function show(index) {
    const active = (index + slides.length) % slides.length;
    entry.heroSlide = active;
    slides.forEach((tab,i) => tab.setAttribute('aria-pressed',String(i === active)));
    const stories = hero.querySelectorAll('.nm-story');
    const previous = hero.querySelector('.nm-story:not([hidden])');
    stories.forEach((story,i) => story.hidden = i !== active);
    blendStory(previous,stories[active]);
    hero.querySelectorAll('[data-story-action]').forEach((action,i) => action.hidden = i !== active);
  }
  show(selectedIndex());
  for (const control of hero.querySelectorAll('[data-slide],[data-action="story-step"]')) {
    control.addEventListener('click',()=>show(control.hasAttribute('data-slide')
      ? Number(control.dataset.slide) : selectedIndex()+Number(control.dataset.dir)));
  }
  let start;
  hero.addEventListener('touchstart', e => {
    start = e.touches.length===1 && !e.target.closest('form,button,a') ? e.touches[0] : null;
  },{passive:true});
  hero.addEventListener('touchcancel',()=>{start=null;},{passive:true});
  hero.addEventListener('touchend',e=>{
    if (!start || !e.changedTouches.length) return;
    const last=e.changedTouches[0], dx=last.clientX-start.clientX, dy=last.clientY-start.clientY;
    start=null;
    if (Math.abs(dx)>46 && Math.abs(dx)>1.6*Math.abs(dy)) show(selectedIndex()-Math.sign(dx));
  },{passive:true});

  const rail=root.querySelector('.collection-rail');
  const [left,right]=root.querySelectorAll('[data-action="collection-step"]');
  function refreshRail(){
    entry.collectionScroll=rail.scrollLeft;
    left.disabled=rail.scrollLeft<3;
    right.disabled=rail.scrollWidth-rail.clientWidth-rail.scrollLeft<3;
  }
  rail.scrollLeft=entry.collectionScroll || 0;
  refreshRail();
  rail.addEventListener('scroll',refreshRail,{passive:true});
  window.addEventListener('resize',refreshRail,{signal:carouselPreferencesSignal.signal});
  function stepRail(dir){
    const step=rail.children[1].offsetLeft-rail.children[0].offsetLeft;
    rail.scrollBy({left:step*dir,behavior:reduceMotion()?'instant':'smooth'});
  }
  for(const control of [left,right])control.addEventListener('click',()=>stepRail(Number(control.dataset.dir)));
  rail.addEventListener('keydown',e=>{
    if(e.target!==rail || !['ArrowRight','ArrowLeft'].includes(e.key))return;
    e.preventDefault();stepRail(e.key==='ArrowRight'?1:-1);
  });

  const form=root.querySelector('#overview-search');
  const results=root.querySelector('#day-results');
  const field=form.elements.query;
  field.value=entry.finderText || '';
  function suggest(){
    entry.finderText=field.value;
    results.innerHTML=views.dayMatches(field.value.trim().slice(0,100));
    results.hidden=false;
    if (window.innerWidth<760 && form.getBoundingClientRect().bottom>window.innerHeight*.54)
      form.scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'});
  }
  field.addEventListener('input',suggest);
  field.addEventListener('focus',suggest);
  field.addEventListener('click',()=>{if(results.hidden)suggest();});
  form.addEventListener('click',e=>{
    if(e.target.closest('a') && field.value.trim()) pushRecentSearch(field.value);
  });
  // Safari doesn't focus anchors on touch. Hide on an outside press, not
  // between pointerdown and click inside the results.
  document.addEventListener('pointerdown',e=>{
    if(!form.contains(e.target)) results.hidden=true;
  },{signal:carouselPreferencesSignal.signal});
  form.addEventListener('focusout',e=>{
    if(e.relatedTarget && !form.contains(e.relatedTarget)) results.hidden=true;
  });
  form.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !results.hidden){e.preventDefault();field.focus({preventScroll:true});results.hidden=true;}
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    if(results.hidden)suggest();
    const controls=[field,...results.querySelectorAll('a')];
    const next=controls.indexOf(e.target)+(e.key==='ArrowDown'?1:-1);
    controls[(next+controls.length)%controls.length].focus({preventScroll:true});
  });
}

function observeReveals(main) {
  if (!('IntersectionObserver' in window) || reduceMotion()) return;
  current.revealed ??= new Set();
  const revealed = current.revealed;
  const targets = main.querySelectorAll(':scope > .section, :scope > .campaign-section, :scope > .visit-strip, :scope > .home-concierge-band, :scope > .centre-brief-strip, :scope > .planner-panel, :scope > .home-arrival-studio, :scope > .location-panel, :scope > .nearby-section, :scope > .offer-gallery > .campaign-card');
  const keys = new Map(Array.from(targets, (element, index) => [element, index]));
  revealObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || !entry.target.isConnected) continue;
      revealed.add(keys.get(entry.target));
      entry.target.classList.add('section-enter');
      observer.unobserve(entry.target);
    }
  }, {rootMargin: '0px 0px -44px'});
  for (const [element, index] of keys) {
    // Leave content already on screen to the page entrance animation.
    if (element.getBoundingClientRect().top >= window.innerHeight && !revealed.has(index)) {
      revealObserver.observe(element);
    }
  }
}

function snapshot() {
  if (!current) return;
  current.scroll = window.scrollY;
  current.carousels = Object.fromEntries([...app.querySelectorAll('.carousel')].map(el => [el.dataset.carousel,indexOfSlide(el.querySelector('.slides'))]));
}
function setEntry(id, fromApp = false) {
  const entry = {id,fromApp,scroll:0};
  entries.set(id,entry);
  current = entry;
}
function fadeTo(commit) {
  const content = document.getElementById('main');
  if (pendingNavigation) {
    pendingNavigation = commit;
    return;
  }
  if (!content?.animate || reduceMotion() || content.classList?.contains('page-home')) {
    commit();
    return;
  }

  pendingNavigation = commit;
  let fade;
  try {
    fade = content.animate(
      [{ opacity: getComputedStyle(content).opacity }, { opacity: .85 }],
      { duration: 70, easing: 'ease-in', fill: 'forwards' },
    );
  } catch {
    const navigate = pendingNavigation;
    pendingNavigation = undefined;
    navigate();
    return;
  }
  const finish = () => {
    const navigate = pendingNavigation;
    pendingNavigation = undefined;
    try {
      navigate();
    } finally {
      fade.cancel();
    }
  };
  try { fade.finished.then(finish, finish); } catch { finish(); }
}
function openPath(path, entryState = null) {
  const menu = app.querySelector('#mall-menu[open]');
  menu?.close();
  if (location.hash === path) {
    if (path==='#/home/gallery') focusGallery();
    if (entryState) {
      Object.assign(current, entryState);
      render({scroll:0,focus:'main'});
    }
    return;
  }
  fadeTo(() => {
    const prev = current;
    const sameOffers = location.hash.startsWith('#/promotions') && path.startsWith('#/promotions/');
    const sameDirectory = location.hash.startsWith('#/directory') && path.startsWith('#/directory');
    if (renderedPath === location.hash) snapshot();
    const id = ++serial;
    history.pushState({newmarket:id},'',path);
    setEntry(id,true);
    if (sameOffers && prev) current.offerQuery=prev.offerQuery;
    if (sameDirectory && prev) {
      current.openOnly = prev.openOnly;
      current.query = prev.query;
      current.dirSort = prev.dirSort;
      current.dirLayout = prev.dirLayout;
    }
    if (entryState) Object.assign(current, entryState);
    render({scroll:0,focus:'main'});
  });
}
history.scrollRestoration = 'manual';
history.replaceState({newmarket:0},'',location.hash.startsWith('#/') ? location.href : pathFor('home'));
setEntry(0);
window.addEventListener('popstate',() => fadeTo(() => {
  const id = history.state?.newmarket;
  if (entries.has(id)) current = entries.get(id);
  else {
    const newId = ++serial;
    history.replaceState({newmarket:newId},'');
    setEntry(newId);
  }
  const scroll = current.scroll;
  render({scroll,focus:'main'});
}));
window.addEventListener('scroll',() => {
  cancelAnimationFrame(scrollFrame);
  const entry = current;
  scrollFrame = requestAnimationFrame(() => { if (current === entry && renderedPath === location.hash) current.scroll = window.scrollY; });
},{passive:true});

function back() {
  if (current.fromApp) {
    snapshot();
    history.back();
    return;
  }
  const [page,id] = parseRoute();
  let fallback = pathFor('home');
  if (page === 'place') fallback = pathFor('explore',findPlace(id)?.group ?? 'shop');
  else if (page === 'service') fallback = pathFor('explore','services');
  else if (page === 'directory' && Object.hasOwn(groups,id)) fallback = pathFor('explore',id);
  else if (['parking','transport'].includes(page)) fallback = pathFor('commute');
  else if (moreRoutes.includes(page)) fallback = pathFor('more');
  openPath(fallback);
}
function indexOfSlide(slides) {
  return Math.round(slides.scrollLeft / (slides.clientWidth || 1));
}
function wireCarousel(carousel) {
  const slides = carousel.querySelector('.slides');
  const dots = [...carousel.querySelectorAll('.dot')];
  const spotlight = carousel.dataset.carousel === 'home-spotlight';
  let previousSlide;
  const update = () => {
    if (!slides.isConnected) return;
    const active = indexOfSlide(slides);
    const entry = current;
    entry.carousels ??= {};
    entry.carousels[carousel.dataset.carousel] = active;
    dots.forEach((dot,index) => dot.setAttribute('aria-current',String(index === active)));
    if (spotlight && previousSlide !== active) {
      slides.children[previousSlide]?.classList.remove('spotlight-enter');
      slides.children[active]?.classList.add('spotlight-enter');
      previousSlide = active;
    }
  };
  slides.addEventListener('scroll',update,{passive:true});
  slides.scrollLeft = (current.carousels?.[carousel.dataset.carousel] ?? 0) * slides.clientWidth;
  update();

  const rotation = carousel.querySelector('[data-rotation]');
  if (!rotation) return;
  const entry = current;
  let hoveringSlides = false;
  slides.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') hoveringSlides = true;
  });
  slides.addEventListener('pointerleave', () => { hoveringSlides = false; });
  function paused() {
    return reduceMotion() || (entry.spotlightPaused ?? !autoplayEnabled());
  }
  function syncButton() {
    rotation.disabled = reduceMotion();
    rotation.textContent = paused() ? 'Play' : 'Pause';
    rotation.setAttribute('aria-label', paused() ? 'Play automatic slides' : 'Pause automatic slides');
  }
  rotation.addEventListener('click', () => {
    entry.spotlightPaused = !paused();
    hoveringSlides = false;
    syncButton();
  });
  syncButton();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',syncButton,{signal:carouselPreferencesSignal.signal});
  spotlightTimer = setInterval(() => {
    const focus = document.activeElement;
    const keyboardFocus = focus !== rotation && carousel.contains(focus) && focus.matches(':focus-visible');
    if (paused() || document.hidden || hoveringSlides || keyboardFocus) return;
    const bounds = carousel.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;
    moveCarousel(carousel.querySelector('[data-dir="1"]'));
  }, 7000);
}
function enableMouseDrag(rail) {
  let start;
  let dragged = false;
  rail.addEventListener('dragstart',event => event.preventDefault());
  rail.addEventListener('pointerdown',event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || rail.scrollWidth <= rail.clientWidth) return;
    start = { x:event.clientX, scroll:rail.scrollLeft };
    dragged = false;
  });
  rail.addEventListener('pointermove',event => {
    if (!start || event.pointerType !== 'mouse' || !event.buttons) return;
    const distance = start.x - event.clientX;
    if (!dragged && Math.abs(distance) < 7) return;
    if (!dragged) rail.setPointerCapture(event.pointerId);
    dragged = true;
    rail.classList.add('is-dragging');
    rail.scrollLeft = start.scroll + distance;
  });
  const release = () => {
    start = undefined;
    if (!dragged) return;
    const left = rail.scrollLeft;
    rail.classList.remove('is-dragging');
    if (rail.classList.contains('slides')) {
      rail.scrollTo({left:Math.round(left / rail.clientWidth) * rail.clientWidth});
    }
    setTimeout(() => { dragged = false; },0);
  };
  rail.addEventListener('pointerup',release);
  rail.addEventListener('pointercancel',release);
  rail.addEventListener('click',event => {
    if (!dragged) return;
    event.preventDefault();
    event.stopPropagation();
  },true);
}
function moveCarousel(el) {
  const carousel = el.closest('.carousel');
  const slides = carousel.querySelector('.slides');
  const size = slides.children.length;
  const index = el.dataset.index !== undefined ? Number(el.dataset.index) : (indexOfSlide(slides) + Number(el.dataset.dir) + size) % size;
  slides.scrollTo({left:index*slides.clientWidth,behavior:reduceMotion() ? 'instant' : 'smooth'});
}
function toggleSaved(field,id,control) {
  if (!findPlace(id)) return;
  const exists = state[field].includes(id);
  state[field] = exists ? state[field].filter(saved => saved !== id) : [...state[field],id];
  if (field === 'wander' && !exists) pinToVisit(control);
  if (field === 'wander' && exists) state.visited = state.visited.filter(saved => saved !== id);
  const name = field === 'wander' ? 'My Visit' : 'favourites';
  save(exists ? `Removed from ${name}.` : `Added to ${name}.`);
  if (field === 'wander' && (document.querySelector('.place-open') || document.querySelector('.page-directory'))) {
    const controls = [...app.querySelectorAll(`[data-action="wander"][data-id="${CSS.escape(id)}"]`)];
    if (controls.length) {
      for (const control of controls) {
        const iconOnly = control.classList.contains('directory-pin-icon');
        const compact = Boolean(control.closest('.nearby-card')) || control.classList.contains('directory-pin-btn');
        control.setAttribute('aria-pressed', String(!exists));
        control.classList.toggle('is-pinned', !exists);
        if (iconOnly) {
          const placeName = findPlace(id)?.name || 'stop';
          control.setAttribute('aria-label', exists ? `Pin ${placeName} to My Visit` : `Remove ${placeName} from My Visit`);
          control.innerHTML = icon(exists ? 'pin' : 'check');
        } else {
          control.innerHTML = compact
            ? `${icon(exists ? 'pin' : 'check')} ${exists ? 'Pin stop' : 'In My Visit'}`
            : `${icon(exists ? 'pin' : 'check')} ${exists ? 'Pin to My Visit' : 'Pinned to My Visit'}`;
        }
      }
      return;
    }
  }
  const searchStop = field === 'wander' && app.querySelector(`#search-results [data-action="wander"][data-id="${CSS.escape(id)}"]`);
  if (searchStop) {
    searchStop.setAttribute('aria-pressed', String(!exists));
    searchStop.textContent = exists ? 'Add to My Visit' : 'In My Visit';
    return;
  }
  if (field === 'wander' && document.querySelector('.retailer-guides')) {
    const control = app.querySelector(`.retailer-actions [data-id="${CSS.escape(id)}"]`);
    if(control){
      control.setAttribute('aria-pressed',String(!exists));
      control.setAttribute('aria-label',`${exists?'Add':'Remove'} ${findPlace(id).name} ${exists?'to':'from'} My Visit`);
      control.innerHTML=icon(exists?'plus':'check');
      return;
    }
  }
  const favourite = field === 'favourites' && app.querySelector('header [data-action="favourite"]');
  if (favourite) {
    favourite.setAttribute('aria-pressed',String(!exists));
    favourite.setAttribute('aria-label',exists ? 'Add to favourites' : 'Remove from favourites');
    return;
  }
  if (field==='wander' && current.site) render({focus:'.site-links [data-action="wander"]'});
  else render({focus:'main'});
}
async function sharePlace(id, mapGate = null) {
  const place = findPlace(id);
  if (!place) return;
  const gate = entrancePins.find(item=>item.id===mapGate);
  const route = gate ? pathFor('navigate','from',gate.id,place.id)
    : mapGate!==null ? mapHref(place) : pathFor('place',place.id);
  // Share just this destination and optional public gate, never a parking
  // note, current query, saved list or other parameters from the visitor.
  const url = new URL('/'+route,location.origin).href;
  const title = gate ? `Gate ${gate.label} to ${place.name} · Mall at Newmarket` : place.name;
  const kind = gate ? 'Route' : mapGate!==null ? 'Map' : 'Place';
  try {
    if (navigator.share && (!navigator.canShare || navigator.canShare({title,url}))) {
      await navigator.share({title,url});
    } else {
      await navigator.clipboard.writeText(url);
      toast(kind+' link copied.');
    }
  } catch (error) {
    if (error.name === 'AbortError') return;
    const dialog = document.createElement('dialog');
    dialog.className = 'share-dialog';
    dialog.innerHTML = '<form method="dialog"><label>Copy this '+kind.toLowerCase()+' link<input readonly></label><button class="pill primary">Done</button></form>';
    dialog.querySelector('input').value = url;
    dialog.addEventListener('close',() => dialog.remove(),{once:true});
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('input').select();
  }
}
const cameraActions = ['map-mode','map-layer','map-expand','map-tilt','map-rotate','map-retail','zoom-in','zoom-out','zoom-reset'];
const mapActions = ['amenity','marker','map-shop-pin','map-entrance-pin','map-start-pin','map-visit-layer','reset-map-filter',...cameraActions];
function mapAction(action,el) {
  const map = activeMap;
  if (navigator.onLine === false && action === 'map-mode' && el.dataset.modeChoice === '3d') { toast('3D is unavailable offline. Showing the 2D plan.'); return; }
  if (cameraActions.includes(action)) {
    operateMapCamera(action,el,map);
    if (action === 'map-mode' && map.mode === '2d' && map.visitMode && !map.selected) frameVisit(map,state.wander);
    updateMap(map,{results:action === 'map-mode', visitStops: state.wander, carNote: state.car});
    return;
  }
  const id = el.dataset.id;
  if (action === 'amenity') {
    map.amenity = map.amenity === id ? '' : id;
    map.selected = '';
    map.entrance = '';
    if (map.amenity === 'parking') map.layer = 'access';
    map.query = '';
    app.querySelector('#map-search').value = '';
  } else if (action === 'map-start-pin') {
    const startId = id || '';
    map.start = map.start === startId ? '' : startId;
    if (map.visitMode && !map.selected && state.wander.length) {
      map.entrance = '';
      map.layer = 'shops';
      map.amenity = '';
      frameVisit(map,state.wander);
    } else if (map.start && !map.selected) {
      const entrance = entrancePins.find(item => item.id === map.start);
      map.entrance = map.start;
      map.layer = 'access';
      map.amenity = '';
      if (entrance) focusMapPoint(map, entrance.point);
    } else if (!map.start && map.entrance) {
      map.entrance = '';
    } else if (map.start && map.selected) {
      resetMapCamera(map);
    }
  } else if (action === 'map-visit-layer') {
    map.visitMode = !map.visitMode;
    if (map.visitMode) {
      if (!map.start) map.start = visitEntrance(state.wander,map.mode);
      map.layer = 'shops';
      map.amenity = '';
      map.entrance = '';
      map.selected = '';
      frameVisit(map,state.wander);
    }
    else {
      map.start = '';
      resetMapCamera(map);
    }
  } else if (action === 'map-entrance-pin') {
    const entrance = entrancePins.find(item => item.id === id);
    if (!entrance) return;
    map.entrance = id;
    map.start = id;
    map.layer = 'access';
    map.selected = '';
    map.amenity = '';
    focusMapPoint(map,entrance.point);
  } else if (action === 'marker' || action === 'map-shop-pin') {
    if (!findPlace(id)) return;
    map.selected = id;
    map.amenity = '';
    map.entrance = '';
    if (Object.hasOwn(shopPins,id)) {
      map.layer = 'shops';
      if (map.start) resetMapCamera(map);
      else focusMapPoint(map,shopPins[id]);
    }
  } else {
    map.query = '';
    map.selected = '';
    map.entrance = '';
    if (map.visitMode) frameVisit(map,state.wander);
    else resetMapCamera(map);
    app.querySelector('#map-search').value = '';
  }
  updateMap(map, { visitStops: state.wander, carNote: state.car });
  if ((action === 'marker' || action === 'amenity' || action === 'map-entrance-pin') && matchMedia('(max-width:959px)').matches) {
    const result = app.querySelector('.locator-selected a');
    result?.focus({preventScroll:true});
    app.querySelector('.map-layout').scrollIntoView({block:'start',behavior:reduceMotion()?'instant':'smooth'});
  }
  else if (action === 'reset-map-filter') app.querySelector('#map-search').focus({preventScroll:true});
}
function updatePlanner(el, action) {
  const id = el.dataset.plan;
  if (!Object.hasOwn(views.visitPlans,id)) return;
  current.plan = id;
  if (action === 'planner-save') {
    const selected = [...app.querySelectorAll('#visit-planner [name=plan-stop]:checked')]
      .map(input => input.value).filter(findPlace);
    if (!selected.length) {
      toast('Select a stop before saving.');
      return;
    }
    state.wander = [...new Set([...state.wander, ...selected])];
    save('Stops added to My Visit.');
    snapshot();
    render();
    const nextControl = app.querySelector('#visit-planner .plan-actions .pill');
    nextControl?.focus({ preventScroll: true });
    playPressFeedback(nextControl);
    return;
  }
  const section = app.querySelector('#visit-planner');
  section.innerHTML = views.plannerView(id,state);
  if (!reduceMotion()) section.querySelector('.plan-stops')?.classList.add('section-enter');
  const nextControl = section.querySelector(`[data-plan="${id}"]`);
  nextControl?.focus({preventScroll:true});
  playPressFeedback(nextControl);
}
app.addEventListener('error',event => {
  const media = event.target.closest?.('.source-media');
  media?.classList.add('media-failed');
},true);
app.addEventListener('click', event => {
  const target = event.target.closest('button:enabled, a[href]');
  if (target && !target.closest('.map-canvas,.page-studio,.map-camera-controls,.day-tabs')) {
    playPressFeedback(target);
  }
}, {capture:true});
app.addEventListener('click',async event => {
  const [page,campaignId]=parseRoute();
  if(page==='promotion'){const href=event.target.closest('a')?.getAttribute('href')||'';if(href.startsWith('#/navigate'))promos.track(campaignId,'map');if(href.startsWith('https://wa.me/'))promos.track(campaignId,'share');}
  const promo=event.target.closest('[data-promo]');
  if(promo){const {promo:action,id}=promo.dataset;
    if(action==='bookmark'){if(!state.bookmarks.includes(id))promos.track(id,'save');state.bookmarks=state.bookmarks.includes(id)?state.bookmarks.filter(x=>x!==id):[...state.bookmarks,id];save(state.bookmarks.includes(id)?'Offer saved to your shortlist':'Removed from saved offers');}
    else if(action==='stop'){
      const isCardToggle = promo.hasAttribute('data-toggle-stop') || promo.classList.contains('promo-toggle-btn') || promo.classList.contains('promo-quick-btn');
      if (isCardToggle) {
        const exists = state.wander.includes(id);
        if (!exists) pinToVisit(promo);
        state.wander = exists ? state.wander.filter(x => x !== id) : [...state.wander, id];
        save(exists ? 'Store removed from My Visit' : 'Store pinned to My Visit');
      } else {
        if(!state.wander.includes(id)){state.wander.push(id);save('Store added to My Visit');}
        openPath('#/wander');return;
      }
    }
    else if(action==='show-placement'){promos.selectPlacement(id);}
    else {
      if (promo.disabled || app.querySelector('.hub-offer-info [aria-busy]')) return;
      if (action==='withdraw' && !confirm('Withdraw this campaign? It will be removed from shopper offers and its passes will stop working.')) return;
      promo.disabled=true;
      promo.setAttribute('aria-busy','true');
      try {
        const {message,to}=await promos.moderate(id,action);
        if (!promo.isConnected) return;
        toast(message);
        if (to) { openPath(to); return; }
      } catch (error) {
        toast(error.message);
        return;
      } finally {
        promo.disabled=false;
        promo.removeAttribute('aria-busy');
      }
    }
    render();return;
  }
  const anchor = event.target.closest('a[href^="#/"]');
  if (anchor && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
    event.preventDefault();
    openPath(anchor.getAttribute('href'));
    return;
  }
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const {action,id} = el.dataset;
  if (action === 'update-pwa') { toast(updatePwa()); return; }
  if (action === 'copy-mall-address') {
    try {
      await navigator.clipboard.writeText(mall.address);
      toast('Mall address copied.');
    } catch {
      toast('Copy the address from the Contact section.');
    }
    return;
  }
  if (action === 'pass-camera') {
    try { await scanStaffPass(app,campaignId); } catch (error) { toast(error.message); }
    return;
  }
  if (action === 'pass-stop-camera') {
    stopPassCamera();
    return;
  }
  if (action === 'pass-signout') {
    try { await signOutStaff(campaignId); render(); } catch (error) { toast(error.message); }
    return;
  }
  if (action === 'retry-studio' || action === 'refresh-studio') {
    el.disabled=true;
    try {
      await promos.refreshStudio();
      if (el.isConnected) {
        if (action === 'refresh-studio') toast('Campaign summary refreshed');
        render();
      }
    } catch (error) { toast(error.message); }
    finally { el.disabled=false; }
    return;
  }
  if (action === 'lock-studio') {
    try { await promos.lockStudio(); render({focus:'main'}); } catch (error) { toast(error.message); }
    return;
  }
  if (action === 'download-campaign-report') {
    promos.downloadReport(parseRoute()[2]);
    return;
  }
  if (action === 'copy-studio-link' || action === 'copy-studio-code') {
    const input = el.closest('.studio-share-kit').querySelector('[data-share-link]');
    try {
      await navigator.clipboard.writeText(input.value);
      toast(action === 'copy-studio-code' ? 'Code copied' : 'Link copied');
    } catch {
      input.select();
      toast('Select and copy the text');
    }
    return;
  }
  if (action === 'enter-app') {
    await enterShopperApp(el.closest('.welcome'));
  }
  else if (action === 'save-routine') {
    if (state.routine.length && !confirm('Replace your saved routine with this trip?')) return;
    state.routine = [...state.wander]; save('Routine saved on this device'); render({scroll:window.scrollY});
  } else if (action === 'delete-routine') {
    if (!confirm('Remove this routine? Your current trip will stay.')) return;
    state.routine = []; save('Routine removed'); render({scroll:window.scrollY});
  } else if (action === 'use-routine') {
    if (state.wander.join() === state.routine.join()) {
      if (state.visited.length && !confirm('Start this trip again and reset visit progress?')) return;
      state.visited = [];
    }
    state.wander = [...new Set([...state.wander,...state.routine])]; save('Your stops are ready');
    if (page === 'wander') render(); else openPath('#/wander');
  } else if (action === 'finish-trip') {
    if (!confirm('Clear this trip and its progress? Saved routines and parking will stay.')) return;
    state.wander = []; state.visited = []; save('Trip finished'); openPath('#/home');
  }
  else if(action==='import-visit'){state.wander=[...new Set([...state.wander,...(parseRoute()[1]||'').split(',').filter(findPlace)])];save('Stops saved');openPath('#/wander');}
  else if (action === 'move-stop') {
    const i = state.wander.indexOf(id);
    const j = i + Number(el.dataset.step);
    if (i >= 0 && j >= 0 && j < state.wander.length) {
      [state.wander[i],state.wander[j]] = [state.wander[j],state.wander[i]];
      save('Order updated');
      const step = state.wander[j+Number(el.dataset.step)] ? el.dataset.step : -Number(el.dataset.step);
      const focus = `[data-action="move-stop"][data-id="${id}"][data-step="${step}"]`;
      render({focus});
      app.querySelector(focus)?.closest('.saved-row').scrollIntoView({block:'nearest'});
    }
  }
  else if (action === 'open-menu') {
    const menu = app.querySelector('#mall-menu');
    if (!menu.open) {
      menu.showModal();
      el.setAttribute('aria-expanded','true');
    }
  } else if (action === 'close-menu') dismissMenu(app.querySelector('#mall-menu'));
  else if (action === 'open-shopper-tour') {
    const menu = el.closest('#mall-menu');
    const trigger = menu ? app.querySelector('[data-action="open-menu"][aria-expanded="true"]') : el;
    menu?.close();
    shopperTour.open(trigger);
  }
  else if (action === 'open-suggestions') {
    const menu = el.closest('#mall-menu');
    const trigger = menu ? app.querySelector('[data-action="open-menu"][aria-expanded="true"]') : el;
    menu?.close();
    suggestions.open(trigger);
  }
  else if (action === 'open-now-directory') {
    openPath(pathFor('directory', 'all'));
  }
  else if (action === 'add-saved-offers-to-visit') {
    const stores = promos.savedOfferStores(state.bookmarks);
    const added = stores.filter(storeId => !state.wander.includes(storeId));
    if (added.length) {
      state.wander = [...state.wander, ...added];
      save(`Added ${added.length} offer ${added.length === 1 ? 'store' : 'stores'} to My Visit.`);
    } else {
      toast('All saved offer stores are already in My Visit.');
    }
    if (parseRoute()[0] === 'wander') render();
    else openPath(pathFor('wander'));
  }
  else if (action === 'clear-visit-data') {
    if (!window.confirm('Clear favourites, stamps, routines, saved stops, offers, Weekend Passes and the parking note in this browser?')) return;
    Object.assign(state, blankState());
    clearSavedPasses();
    writeCarPhoto('');
    clearRecentSearches();
    try {
      localStorage.removeItem(key);
      toast('Saved visit data cleared.');
    } catch {
      toast('Visit data was cleared for this session only.');
    }
    render({focus:'main'});
  }
  else if (action === 'toggle-visited') {
    if (!findPlace(id)) return;
    const exists = state.visited.includes(id);
    state.visited = exists ? state.visited.filter(item => item !== id) : [...state.visited, id];
    const earned = mallTrails.filter(trail=>!state.stamps.includes(trail.id) &&
      trail.stops.every(stop=>state.wander.includes(stop) && state.visited.includes(stop)));
    state.stamps.push(...earned.map(t=>t.id));
    save(earned.length ? 'Trail stamp collected! View it in Trails.' : exists ? 'Stop unmarked.' : 'Stop marked visited.');
    const focus = el.closest('.visit-next')
      ? '.visit-next-done, .visit-next-actions a:only-child'
      : `.visited-toggle[data-id="${id}"]`;
    const previousWidth = document.querySelector('.visit-progress-bar span')?.style.width;
    render({scroll:window.scrollY,focus});
    advanceVisit(previousWidth);
  }
  else if (action === 'clear-visited') {
    const previousWidth = document.querySelector('.visit-progress-bar span')?.style.width;
    state.visited = [];
    save('Visited checks cleared.');
    render({focus:'.visit-next-done'});
    advanceVisit(previousWidth);
  }
  else if (action === 'optimize-wander') {
    const next = suggestedOrder(state.wander);
    if (next === state.wander) {toast('Your current order already fits the suggested walk.');return;}
    state.wander = next;
    save('Suggested order applied.');
    render();
  }
  else if (action === 'prioritize-closing') {
    state.wander = prioritizeClosingStops(state.wander);
    save('Closing-soon stops moved first.');
    render();
  }
  else if (action === 'load-trail') {
    const trail = mallTrails.find(item => item.id === id);
    if (trail) {
      state.wander = [...new Set([...state.wander, ...trail.stops.filter(findPlace)])];
      save(`${trail.name} added to My Visit.`);
      openPath(pathFor('wander'));
    }
  }
  else if (action === 'copy-visit-invite') {
    const names = state.wander.map(findPlace).filter(Boolean).map(p => p.name);
    const suggestion = state.wander.every(id=>shopPins[id]) ? nearestEntranceForStops(state.wander) : null;
    const shareUrl = new URL(pathFor('shared-visit', state.wander.join(',')), location.href).href;
    const text = `Join my Mall at Newmarket visit: ${names.join(', ')}${suggestion ? ` (Suggested meeting point: Entrance ${suggestion.entrance.label} · ${suggestion.entrance.name})` : ''} ${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      toast('Visit invite copied.');
    } catch {
      toast('Use Share on WhatsApp to send your invite.');
    }
  }
  else if (action === 'copy-car-meetup') {
    if (!state.car) return;
    const entranceId = state.car.entrance || entranceForParking(state.car.garage);
    const note = carMeetupNote({ ...state.car, entrance: entranceId }, state.carMeetup || '', parking);
    try {
      await navigator.clipboard.writeText(note.shareText);
      toast('Car bay & meetup pin copied.');
    } catch {
      toast('Use Share on WhatsApp to send the pin.');
    }
  }
  else if (action === 'arrival-gate') {
    const nextGateId = gateById(id).id;
    const stage = app.querySelector('#gmp-arrival-stage');
    current.arrivalGate = nextGateId;
    current.arrivalView = stage.dataset.viewMode === 'split' ? 'split' : 'streetview';
    setArrivalStageView(app, current.arrivalView);
    replaceArrivalHash(nextGateId, current.arrivalView);
    if (!switchArrivalGate(app, nextGateId)) {
      syncArrivalDeckDOM(app, nextGateId, {
        travelMode: current.mapTravel || 'driving',
        visitStops: state.wander,
      });
    }
    if (el.closest('.arrival-plan')) stage.focus({ preventScroll: true });
    revealArrivalPreview(stage);
  }
  else if (action === 'arrival-stage-mode') {
    current.arrivalView = el.dataset.mode;
    setArrivalStageView(app, current.arrivalView);
    const stage = app.querySelector('#gmp-arrival-stage');
    const gate = stage?.dataset.selectedGate;
    replaceArrivalHash(gate, current.arrivalView);
    if (current.arrivalView === 'entrances') arrivalPlan?.focusGate(gate);
    else if (['streetview', 'split'].includes(current.arrivalView)) revealArrivalPreview(stage);
  }
  else if (action === 'sv-look') {
    controlStreetView(app, el.dataset.sv);
  }
  else if (action === 'copy-arrival-rideshare') {
    const pickup = rideshareNote(id || current.arrivalGate || 'a');
    try {
      await navigator.clipboard.writeText(pickup.shareText);
      toast('Pickup message and location pin copied.');
    } catch {
      toast('Use Share on WhatsApp to send the pickup pin.');
    }
  }
  else if (action === 'select-rideshare') {
    current.rideshareGate = id || 'a';
    const pickup = rideshareNote(current.rideshareGate);
    for (const gate of app.querySelectorAll('.rideshare-gate')) {
      gate.setAttribute('aria-pressed', String(gate.dataset.id === pickup.entrance.id));
    }
    const msg = app.querySelector('#rideshare-message');
    if (msg) msg.textContent = pickup.message;
    const copyBtn = app.querySelector('[data-action="copy-rideshare"]');
    if (copyBtn) copyBtn.dataset.id = pickup.entrance.id;
    const preview = app.querySelector('.rideshare-preview');
    const gate360Btn = preview?.querySelector('[data-rideshare-360]');
    if (gate360Btn) gate360Btn.setAttribute('href', pathFor('navigate', 'arrival', pickup.entrance.id, 'streetview'));
    const mapBtn = preview?.querySelector('a[href^="#/navigate/from"]');
    if (mapBtn) mapBtn.setAttribute('href', pathFor('navigate', 'from', pickup.entrance.id));
    const waBtn = preview?.querySelector('[data-rideshare-share]');
    if (waBtn) waBtn.href = pickup.whatsapp;
  }
  else if (action === 'copy-rideshare') {
    const pickup = rideshareNote(id || current.rideshareGate || 'a');
    try {
      await navigator.clipboard.writeText(pickup.shareText);
      toast('Pickup message and location pin copied.');
    } catch {
      toast('Use Share on WhatsApp to send the pickup pin.');
    }
  }
  else if (action === 'copy-trust-report') {
    const form = app.querySelector('#trust-feedback-form');
    if (!form) return;
    const details = String(form.elements.details?.value ?? '').trim();
    if (!details) {
      toast('Describe what needs attention first.');
      form.elements.details?.focus();
      return;
    }
    const reportText = buildTrustReport(form);
    try {
      await navigator.clipboard.writeText(reportText);
      toast('Formatted report copied for reception.');
    } catch {
      toast('Copy unavailable — use Email reception below.');
    }
  }
  else if (action === 'toggle-open-now') {
    current.openOnly = !current.openOnly;
    for (const btn of app.querySelectorAll('[data-action="toggle-open-now"]')) {
      btn.setAttribute('aria-pressed', String(current.openOnly));
      if (btn.classList.contains('open-filter-chip')) btn.classList.toggle('active', current.openOnly);
    }
    const input = document.querySelector('#global-search, #directory-search');
    if (input) renderSearch(input);
  }
  else if (action === 'directory-sort') {
    const nextSort = el.dataset.sort || 'az';
    current.dirSort = nextSort;
    for (const btn of app.querySelectorAll('[data-action="directory-sort"]')) {
      const selected = btn.dataset.sort === nextSort;
      btn.classList.toggle('is-active', selected);
      btn.setAttribute('aria-pressed', String(selected));
    }
    const input = document.querySelector('#directory-search');
    if (input) renderSearch(input);
  }
  else if (action === 'directory-layout') {
    const nextLayout = el.dataset.layout || 'cards';
    current.dirLayout = nextLayout;
    for (const btn of app.querySelectorAll('[data-action="directory-layout"]')) {
      const selected = btn.dataset.layout === nextLayout;
      btn.classList.toggle('is-active', selected);
      btn.setAttribute('aria-pressed', String(selected));
    }
    const input = document.querySelector('#directory-search');
    if (input) renderSearch(input);
  }
  else if (action === 'directory-jump') {
    const letter = el.dataset.letter || '';
    const section = app.querySelector(`[data-letter-section="${CSS.escape(letter)}"]`);
    section?.querySelector('h3 a, .directory-name')?.focus({preventScroll:true});
    section?.scrollIntoView({ behavior: reduceMotion() ? 'instant' : 'smooth', block: 'start' });
  }
  else if (action === 'directory-top') {
    window.scrollTo({ top: 0, behavior: reduceMotion() ? 'instant' : 'smooth' });
  }
  else if (action === 'use-recent-search') {
    const query = el.dataset.query || '';
    const input = document.querySelector('#global-search');
    if (input) {
      input.value = query;
      current.query = query;
      pushRecentSearch(query);
      renderSearch(input);
    }
  }
  else if (action === 'clear-recent-searches') {
    clearRecentSearches();
    const input = document.querySelector('#global-search');
    if (input) renderSearch(input);
  }
  else if (action === 'remove-car-photo') {
    writeCarPhoto('');
    toast('Parking photo removed.');
    render({focus:'main'});
  }
  else if (action === 'reset-preferences') {
    const persisted = writePreference(null);
    resetCarouselOverrides();
    app.querySelectorAll('[data-preference]').forEach(select => { select.value = preferences[select.dataset.preference]; });
    toast(persisted ? 'Default preferences restored.' : 'Defaults restored for this session.');
  }
  else if (action === 'back') back();
  else if (action === 'planner-choose' || action === 'planner-save') updatePlanner(el,action);
  else if (action.startsWith('carousel-')) moveCarousel(el);
  else if (action === 'favourite') toggleSaved('favourites',id);
  else if (action === 'wander') toggleSaved('wander',id,el);
  else if (action === 'share') sharePlace(id);
  else if (action === 'share-map') sharePlace(id,el.dataset.gate);
  else if (action === 'map-find' || action === 'reset-map-filter') {
    if (action === 'reset-map-filter') mapAction(action,el);
    if(action === 'map-find' && activeMap){
      activeMap.entrance = '';
      activeMap.layer = 'shops';
      updateMap(activeMap,{visitStops:state.wander,carNote:state.car});
    }
    app.querySelector('#map-search')?.focus();
  }
  else if (mapActions.includes(action) && parseRoute()[0] === 'navigate') mapAction(action,el);
  else if (action === 'clear-parking') {
    state.car = null;
    state.carMeetup = '';
    writeCarPhoto('');
    save('Parking location cleared.');
    render({focus:'main'});
  }
});
let searchTimer;
let searchRefreshPending = false;
function refreshSearchResults() {
  const input = app.querySelector('#global-search');
  if (!input) return false;
  // Keep both the query and any focused result intact across background refreshes.
  searchRefreshPending = Boolean(app.querySelector('#search-results :focus'));
  if (!searchRefreshPending) renderSearch(input);
  return true;
}
function renderSearch(input) {
  clearTimeout(searchTimer);
  if (input.id === 'global-search') {
    searchRefreshPending = false;
    document.querySelector('#search-results').innerHTML = views.searchResults(input.value, { recent: readRecentSearches(), openOnly: Boolean(current.openOnly), stops: state.wander });
  } else {
    const [,group,category] = parseRoute();
    document.querySelector('#directory-results').innerHTML = views.directoryResults(
      group,
      category,
      input.value,
      Boolean(current.openOnly),
      {
        sort: current.dirSort || 'az',
        layout: current.dirLayout || 'cards',
        savedIds: state.wander,
      },
    );
  }
}
function resetCarouselOverrides() {
  for (const entry of entries.values()) {
    delete entry.spotlightPaused;
    delete entry.galleryPlaying;
  }
}
app.addEventListener('change', event => {
  const select = event.target;
  if (select.id === 'directory-category') return openPath(select.value);
  if (select.name === 'plan-stop') {
    const planner = select.closest('#visit-planner');
    const count = planner.querySelectorAll('[name=plan-stop]:checked').length;
    planner.querySelector('output').textContent = count + ' selected';
    const saveButton = planner.querySelector('[data-action="planner-save"]');
    const openPlan = planner.querySelector('.plan-actions a');
    const adding = [...planner.querySelectorAll(':checked')].some(input => !state.wander.includes(input.value));
    if (openPlan) openPlan.hidden = adding;
    if (saveButton) {
      saveButton.hidden = Boolean(openPlan) && !adding;
      saveButton.disabled = count === 0;
    }
    return;
  }
  if (select.name === 'map-travel') {
    current.mapTravel = select.value;
    if (!updateArrivalTravelMode(app, select.value)) {
      const gate = app.querySelector('#gmp-arrival-stage')?.dataset.selectedGate;
      syncArrivalDeckDOM(app, gate, { travelMode: select.value, visitStops: state.wander });
    }
    return;
  }
  if (select.matches('[data-car-meetup]')) {
    if (!state.car) return;
    state.carMeetup = findPlace(select.value)?.id || '';
    const entranceId = state.car.entrance || entranceForParking(state.car.garage);
    const note = carMeetupNote({ ...state.car, entrance: entranceId }, state.carMeetup, parking);
    const msg = app.querySelector('[data-car-meetup-msg]');
    if (msg) msg.textContent = note.message;
    const wa = app.querySelector('[data-car-whatsapp]');
    if (wa) wa.href = note.whatsapp;
    save(state.carMeetup ? 'Meetup spot updated.' : 'Meetup set to car bay.');
    return;
  }
  if (select.id === 'offer-period') {
    openPath(pathFor('promotions',select.value,select.closest('.offer-filters').dataset.group),{offerQuery:current.offerQuery});
    return;
  }
  if (select.id === 'hub-campaign-status') {
    applyCampaignFilter(app);
    return;
  }
  if (select.form?.id === 'campaign-submit') updateCampaignPreview(select.form);
  if (select.matches('#pass-settings [name=campaign]')) {
    select.form.elements.limit.value = select.selectedOptions[0].dataset.limit;
    return;
  }
  if (!select.matches('select[data-preference]')) return;
  const persisted = writePreference(select.dataset.preference,select.value);
  if (select.dataset.preference === 'autoplay') resetCarouselOverrides();
  toast(persisted ? 'Preference saved on this device.' : 'Preference applied for this session.');
});
app.addEventListener('input',event => {
  const input = event.target;
  if (input.id === 'hub-campaign-search') {
    applyCampaignFilter(app);
    return;
  }
  if (input.form?.id === 'campaign-submit' && (['title','terms'].includes(input.name) || input.type === 'date')) {
    updateCampaignPreview(input.form);
  }
  if (input.id === 'offer-search') {
    current.offerQuery = input.value;
    const filtersEl = app.querySelector('.offer-filters');
    const resultsEl = app.querySelector('#offer-catalogue-results');
    if (resultsEl) {
      resultsEl.innerHTML = promos.catalogueResults(filtersEl?.dataset.period || 'All', filtersEl?.dataset.group || 'all', state, input.value);
    }
    return;
  }
  if (input.id === 'map-search') {
    activeMap.query = input.value;
    activeMap.selected = '';
    activeMap.entrance = '';
    if (activeMap.amenity) {
      activeMap.amenity = '';
      app.querySelector('.amenity[aria-pressed=true]')?.setAttribute('aria-pressed','false');
    }
    updateMap(activeMap, { visitStops: state.wander, carNote: state.car });
  } else if (['global-search','directory-search'].includes(input.id)) {
    current.query = input.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      if (input.isConnected) renderSearch(input);
    }, 120);
  }
});
// A shortcut hidden by the touch keyboard must not reappear under the
// shopper's finger between pointerdown and click on a result.
app.addEventListener('pointerdown',event=>{
  if (!event.target.closest('#main') || !document.activeElement?.matches('input,select,textarea')) return;
  const quick=app.querySelector('.dock-context');
  if (!quick) return;
  quick.style.visibility='hidden';
  const restore=()=>{
    window.removeEventListener('pointercancel',restore,true);
    window.removeEventListener('pointerup',restore,true);
    requestAnimationFrame(()=>{quick.style.visibility='';});
  };
  window.addEventListener('pointerup',restore,true);
  window.addEventListener('pointercancel',restore,true);
},true);
app.addEventListener('focusout', event => {
  const results = app.querySelector('#search-results');
  if (searchRefreshPending && results?.contains(event.target) && !results.contains(event.relatedTarget)) {
    const input = app.querySelector('#global-search');
    queueMicrotask(() => { if (input?.isConnected) refreshSearchResults(); });
  }
  if (event.target?.id === 'global-search' && event.target.value.trim()) {
    pushRecentSearch(event.target.value);
  }
});
async function compressCarPhoto(file) {
  if (!file?.size) return '';
  if (file.size > 12000000) throw Error('Choose an image below 12 MB.');
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 560 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.65);
  } finally {
    image.close();
  }
}
function buildTrustReport(form) {
  const data = new FormData(form);
  const topic = String(data.get('topic') ?? '').trim();
  const store = String(data.get('store') ?? '').trim();
  const details = String(data.get('details') ?? '').trim();
  return [
    'Mall at Newmarket · Shopper Correction / Feedback',
    `Topic: ${topic}`,
    `Store / Area: ${store}`,
    `Details: ${details}`,
  ].join('\n');
}
app.addEventListener('submit',async event => {
  const form = event.target;
  const formId = form.getAttribute('id');
  if (formId?.startsWith('exhibition-') || form.dataset.exhibitionReview) {
    event.preventDefault();
    await handleExhibitionForm(form, event.submitter);
    return;
  }
  if (formId === 'trust-feedback-form') {
    event.preventDefault();
    const details = String(form.elements.details?.value ?? '').trim();
    if (!details) {
      toast('Describe what needs attention first.');
      form.elements.details?.focus();
      return;
    }
    const data = new FormData(form);
    const topic = String(data.get('topic') ?? '').trim();
    const reportText = buildTrustReport(form);
    navigator.clipboard?.writeText(reportText).catch(() => {});
    const mailtoUrl = `mailto:${mall.email}?subject=${encodeURIComponent(`Newmarket visitor report: ${topic}`)}&body=${encodeURIComponent(reportText + '\n')}`;
    form.elements.details.value = '';
    toast('Report prepared for mall reception.');
    location.href = mailtoUrl;
    return;
  }
  const studioForms = ['request-changes','staff-pair','demo-login','campaign-submit','studio-login','invite','studio-placement','studio-report','studio-sign','pass-settings','pass-staff-key','retailer-login','directory-select','directory-update','listing-proposal','close-review','staff-issue','staff-disable'];
  const passForms = ['pass-claim','pass-status','pass-staff-login','pass-redeem'];
  if (studioForms.includes(form.dataset.studioForm || formId) || passForms.includes(formId)) {
    event.preventDefault();
    const submit = event.submitter || form.querySelector('button[type=submit],button:not([type])');
    if (!submit || submit.disabled || form.hasAttribute('aria-busy')) return;
    if (form.dataset.studioForm==='staff-disable' && !confirm('Disable this account and close its sessions?')) return;
    if (formId==='staff-issue' && staff.accounts.some(a=>a.id===form.elements.id.value.toLowerCase().trim()) &&
        !confirm('Replace this account’s code and close all its existing sessions?')) return;
    form.querySelector('[data-form-error]')?.setAttribute('hidden','');
    form.setAttribute('aria-busy','true');
    submit.disabled = true;
    const route = parseRoute();
    try {
      let message;
      if (formId === 'pass-claim') {
        const pass = await promos.claimWeekendPass(route[1]);
        if (!state.bookmarks.includes(pass.campaign)) {
          state.bookmarks.push(pass.campaign);
          save('Offer saved to My Visit');
        }
        message = pass.redeemedAt ? 'This pass was already redeemed' : 'Weekend Pass reserved';
      } else if (formId === 'pass-status') {
        message = await refreshPass(route[1]);
      } else if (passForms.includes(formId)) {
        app.querySelector('.pass-receipt')?.remove();
        message = await staffForm(form,route[1]);
        if (formId==='pass-staff-login' && staff.enabled) await promos.syncWorkspace();
      } else {
        message = await promos.handleForm(form,route);
      }
      if (message && form.isConnected) {
        if (typeof message === 'object') {
          toast(message.message);
          if (location.hash===message.to) render({scroll:0,focus:'main'});
          else openPath(message.to);
        } else {
          toast(message);
          render();
          if (formId==='pass-claim' || formId==='pass-status') {
            const passPanel=app.querySelector('.pass-panel');
            passPanel?.focus({preventScroll:true});
            passPanel?.scrollIntoView({block:'center',behavior:reduceMotion()?'instant':'smooth'});
          }
        }
      }
    } catch (error) {
      if (form.isConnected) {
        if (error.status === 401 && formId === 'pass-redeem') {toast(error.message);render();}
        else formNotice(form,error.message);
      }
    } finally {
      submit.disabled = false;
      form.removeAttribute('aria-busy');
    }
    return;
  }
  if (!['parking-form','overview-search'].includes(formId)) return;
  event.preventDefault();
  const data = new FormData(form);
  if (formId === 'overview-search') {
    const query = String(data.get('query') ?? '').trim().slice(0,100);
    if (query) pushRecentSearch(query);
    openPath(splitErrands(query).length>1 ? planPath(query) : query ? pathFor('search',query) : pathFor('search'));
    return;
  }
  const bay = String(data.get('bay') ?? '').trim();
  if (!bay) {
    toast('Enter a bay or landmark.');
    form.elements.bay.focus();
    return;
  }
  const photoFile = form.elements.carPhoto?.files?.[0];
  let photoSaved = true;
  if (photoFile) {
    try {
      const encoded = await compressCarPhoto(photoFile);
      photoSaved = writeCarPhoto(encoded);
    } catch (error) {
      toast(error.message || 'Could not attach that photo.');
    }
  }
  state.car = {
    garage:String(data.get('garage')),
    entrance:String(data.get('entrance') ?? ''),
    bay,
    savedAt: localTimeSAST(),
  };
  save(photoSaved ? 'Parking location saved.' : 'Parking note saved (photo was too large for browser storage).');
  render({focus:'main'});
});
document.querySelector('.skip').addEventListener('click',event => {
  event.preventDefault();
  document.querySelector('#main').focus();
});
function refreshHomeHours() {
  const banner = app.querySelector('.page-hours .hours-live-banner');
  if (banner) banner.innerHTML = views.hoursBanner();
  const hours = app.querySelector('[data-home-hours]');
  if (!hours) return;
  const now = new Date();
  const copy = views.homeHoursCopy(now);
  if (hours.innerHTML !== copy) hours.innerHTML = copy;
  const clock = app.querySelector('[data-home-clock]');
  const time = localTimeSAST(now);
  if (clock && clock.textContent !== time) {
    clock.textContent = time;
    clock.dateTime = time;
  }
}

function showDirectoryNotice() {
  const main=app.querySelector('#main');
  main?.querySelector('[data-directory-unavailable]')?.remove();
  if(!main || !directoryStatus.unavailable || !main.matches('.page-home,.page-explore,.page-directory,.page-place,.page-navigate,.page-hours,.page-search,.page-plan-trip,.page-wander,.page-site-plan'))return;
  const note=document.createElement('p');
  note.dataset.directoryUnavailable='';
  note.setAttribute('role','status');
  note.textContent=navigator.onLine === false && publishedPreview
    ? 'Offline. Your saved stops, parking note and 2D map are available. Check hours when you reconnect.'
    : directoryNotice(directoryStatus);
  if(main.matches('.page-home'))main.querySelector('.nm-shortcuts').after(note);
  else main.prepend(note);
}

function tickHomeClock() {
  refreshHomeHours();
  // Align with the next clock minute; do not rerender Home or move focus.
  window.setTimeout(tickHomeClock, 60000 - Date.now() % 60000 + 25);
}
tickHomeClock();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshHomeHours();
});
window.addEventListener('pageshow', refreshHomeHours);

window.addEventListener('offline', () => {
  setHoursVerified(false);
  refreshHomeHours();
  directoryStatus.unavailable = true;
  directoryStatus.fetchedAt = loadDirectorySnapshot()?.fetchedAt || null;
  for (const badge of app.querySelectorAll('.status-badge[data-status="open"],.status-badge[data-status="closing"],.status-badge[data-status="closed"]')) {
    badge.dataset.status = 'unknown'; badge.textContent = 'Hours unavailable';
  }
  app.querySelectorAll('.closing-alert-card').forEach(card => { card.hidden = true; });
  showDirectoryNotice();
});
window.addEventListener('online', () => {
  if (publishedPreview) directoryStatus.unavailable = false;
  void promos.initialisePromotions().then(() => {
    refreshHomeHours();
    if (refreshSearchResults()) return;
    if (!app.querySelector('form :focus,dialog[open],.photo-gallery :focus') && !pendingNavigation)
      render({preserveGallery:parseRoute()[0] === 'home'});
  });
});
connectHub(app,{render,openPath,toast});
if (publishedPreview && navigator.onLine === false) directoryStatus.unavailable = true;
render({scroll:0});
void registerPwa();

promos.initialisePromotions().then(async () => {
  refreshHomeHours();
  // Show a failed directory refresh without replacing focused controls or the gallery.
  showDirectoryNotice();
  if (refreshSearchResults()) return;
  if (publishedPreview && !app.querySelector('.page-studio,.page-submit-promotion,.page-promotions,.page-offers,.page-offer,.page-promotion')) return;
  // The arrival page has no promotion content. Keep its active Google viewer and focus intact.
  if (app.querySelector('.arrival-theater')) return;
  if (enteringWelcome) {
    refreshAfterWelcome = true;
    return;
  }
  const main = app.querySelector('#main');
  const home = main?.classList.contains('page-home');
  if (home && (current.heroSlide || renderedHomeContent === views.homeView(state,current.plan))) return;
  // Loading offers must not replace the home DOM in the middle of its entrance.
  const entrance = main?.getAnimations?.().find(animation => animation.animationName === 'page-fade-in');
  if (entrance?.playState === 'running') await entrance.finished.catch(() => {});
  if (main === app.querySelector('#main') && !app.querySelector('form :focus, dialog[open], .photo-gallery :focus')) {
    render({preserveGallery:home});
  }
});
