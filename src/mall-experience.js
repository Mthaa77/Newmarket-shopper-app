import { findPlace, localTimeSAST, placeLocation, places, tradingHours, tradingStatus } from './data.js';
import { isPublicHoliday } from './public-holidays.js';
import { today } from './campaigns.js';
import { gateById, googleEntrancePin } from './mall-location.js';
import { entrancePins, nearestEntranceForStops, orderStopsForWalk, shopPins, walkingRoute } from './map-layout.js';

function minutesNowSAST(date = new Date()) {
  const [h, m] = localTimeSAST(date).split(':').map(Number);
  return h * 60 + m;
}

export function visitMoment(date = new Date()) {
  const mins = minutesNowSAST(date);
  const holiday = isPublicHoliday(today(date));
  if (mins < 690) {
    return {
      id: 'morning',
      plan: 'errands',
      heading: holiday ? 'Public holiday morning' : 'Morning coffee & errands',
      summary: 'Start with a fresh coffee at Seattle Coffee or Mugg & Bean before beating the grocery rush.',
      focusNote: 'Best for early groceries, banking & Virgin Active',
    };
  }
  if (mins < 900) {
    return {
      id: 'midday',
      plan: 'lunch',
      heading: 'Midday dining & quick stops',
      summary: 'Settle in for lunch along the open-air dining strip or pair errands with a quick bite.',
      focusNote: 'Peak terrace dining & café hours',
    };
  }
  if (mins < 1110) {
    return {
      id: 'afternoon',
      plan: 'errands',
      heading: 'Afternoon basket & home run',
      summary: 'Tick off pharmacy, optometry or banking stops first, then pick up groceries and dinner.',
      focusNote: 'Check closing times for specialist services',
    };
  }
  return {
    id: 'evening',
    plan: 'weekend',
    heading: 'Plan your next Newmarket trip',
    summary: 'Save stores to My Visit tonight, pick a parking entrance and load offers before you arrive.',
    focusNote: 'Most retail closes by 18:00 weekdays · 15:00 Sun/holidays',
  };
}

export function centreNotices(date = new Date()) {
  const holiday = isPublicHoliday(today(date));
  const status = tradingStatus(null, date);
  return [
    {
      id: 'power',
      icon: 'spark',
      title: 'Backup power ready',
      detail: 'Anchors, card tills, ATMs & dining stay open during grid outages.',
    },
    {
      id: 'parking',
      icon: 'car',
      title: 'Free open-air parking',
      detail: 'Step-free surface bays across Heidelberg, Ascot & Voortrekker entrances.',
    },
    {
      id: 'hours',
      icon: 'clock',
      title: status.state === 'unknown' ? 'Trading hours unavailable' : holiday ? 'Public holiday hours' : 'Live Alberton trading',
      detail: `${status.label} · ${localTimeSAST(date)} SAST`,
    },
  ];
}

const curatedPairings = {
  'bay-wash': ['seattle-coffee-company', 'mugg-and-bean', 'food-lovers-market'],
  'dis-chem': ['mugg-and-bean', 'seattle-coffee-company', 'checkers-hyper'],
  'builders-warehouse': ['rocomamas', 'bruchs-biltong', 'checkers-hyper'],
  'virgin-active': ['seattle-coffee-company', 'food-lovers-market', 'iv-bar'],
  'icare-optometrist': ['mugg-and-bean', 'bargain-books', 'woolworths'],
  'osmans-optical': ['wimpy', 'bruchs-biltong', 'yuppiechef'],
  'webuycars': ['checkers-hyper', 'steers', 'absa-and-atms'],
  'checkers-hyper': ['checkers-liquor', 'dis-chem', 'mugg-and-bean'],
  'food-lovers-market': ['seattle-coffee-company', 'dis-chem', 'panarottis'],
  'makro': ['builders-warehouse', 'food-lovers-market', 'kfc'],
};

export function nearbyPairings(placeId, limit = 3) {
  const source = findPlace(placeId);
  if (!source) return [];
  const sourcePin = shopPins[placeId];
  const preferredIds = (curatedPairings[placeId] || []).filter(id => id !== placeId && findPlace(id));

  if (sourcePin) {
    const candidates = places
      .filter(p => p.id !== placeId && Object.hasOwn(shopPins, p.id))
      .map(place => {
        const route = walkingRoute(sourcePin, shopPins[place.id]);
        const sameGroupPenalty = place.group === source.group ? 120 : 0;
        const preferredBonus = preferredIds.includes(place.id) ? -140 : 0;
        const dineBonus = source.group !== 'dine' && place.group === 'dine' ? -70 : 0;
        return {
          place,
          route,
          score: route.meters + sameGroupPenalty + preferredBonus + dineBonus,
        };
      })
      .sort((a, b) => a.score - b.score);

    const picks = [];
    const seenGroups = new Set();
    for (const candidate of candidates) {
      if (picks.length >= limit) break;
      if (picks.length < 2 && seenGroups.has(candidate.place.category)) continue;
      seenGroups.add(candidate.place.category);
      picks.push(candidate);
    }
    return picks;
  }

  const fallbackIds = preferredIds.length
    ? preferredIds
    : source.group === 'dine'
      ? ['checkers-hyper', 'dis-chem', 'woolworths']
      : ['mugg-and-bean', 'seattle-coffee-company', 'food-lovers-market'];

  return fallbackIds
    .slice(0, limit)
    .map(id => findPlace(id))
    .filter(Boolean)
    .map(place => ({ place, route: null }));
}

export function storeQuickAction(place) {
  if (!place) return null;
  const phone = place.phone?.split(/\s*\/\s*/).find(Boolean);
  if (!phone) return null;
  const telHref = 'tel:' + phone.replace(/[^0-9+]/g, '');
  if (place.category === 'Restaurants' || place.category === 'Cafés') {
    return { href: telHref, icon: 'phone', label: 'Call to book / order' };
  }
  if (place.id === 'icare-optometrist' || place.id === 'osmans-optical') {
    return { href: telHref, icon: 'calendar', label: 'Book an eye test' };
  }
  if (place.id === 'virgin-active') {
    return { href: telHref, icon: 'spark', label: 'Club & guest pass desk' };
  }
  if (place.category === 'Automotive') {
    return { href: telHref, icon: 'car', label: 'Call service bay' };
  }
  if (place.id === 'dis-chem' || place.id === 'checkers-medirite') {
    return { href: telHref, icon: 'phone', label: 'Dispensary & scripts' };
  }
  return null;
}

export function closingSoonStops(stopIds, date = new Date()) {
  return stopIds
    .map(id => ({ place: findPlace(id), status: tradingStatus(findPlace(id), date) }))
    .filter(entry => entry.place && entry.status.state === 'closing');
}

export function prioritizeClosingStops(stopIds, date = new Date()) {
  const rank = state => (state === 'closing' ? 0 : state === 'open' ? 1 : 2);
  return [...stopIds].sort((a, b) => {
    const sa = tradingStatus(findPlace(a), date).state;
    const sb = tradingStatus(findPlace(b), date).state;
    return rank(sa) - rank(sb);
  });
}

export const mallTrails = [
  {
    id: 'coffee-errands',
    name: 'Morning Coffee & Fresh Market Trail',
    badge: '3 stops · Shop & Dine',
    copy: 'Pair speciality coffee with fresh produce and pharmacy essentials along the western concourse.',
    stops: ['seattle-coffee-company', 'food-lovers-market', 'dis-chem'],
  },
  {
    id: 'home-braai',
    name: 'Home Project & Braai Run',
    badge: '3 stops · Home & Groceries',
    copy: 'Pick up hardware supplies, grab biltong and snacks, then finish with groceries at Checkers Hyper.',
    stops: ['builders-warehouse', 'bruchs-biltong', 'checkers-hyper'],
  },
  {
    id: 'family-day',
    name: 'Family Lunch & Browse Trail',
    badge: '3 stops · Dine & Lifestyle',
    copy: 'Sit down for family pizza or steaks, browse books and pick up sweet treats on the way back to the car.',
    stops: ['spur', 'bargain-books', 'milky-lane'],
  },
];

export function passportStatus(state) {
  const visitedPlaces = (state.visited || []).map(findPlace).filter(Boolean);
  const visitedGroups = new Set(visitedPlaces.map(place => place.group));
  const targetStops = 3;
  const count = visitedPlaces.length;
  const completed = count >= targetStops && visitedGroups.size >= 2;
  return {
    count,
    targetStops,
    groupCount: visitedGroups.size,
    completed,
    summary: completed
      ? 'Newmarket Multi-Stop Trail complete.'
      : count === 0
        ? 'Check off 3 stops across 2+ mall categories during one trip to complete a Newmarket Trail.'
        : count >= targetStops ? 'Visit a different mall category to complete your trail.'
        : `${targetStops - count} more ${targetStops - count === 1 ? 'stop' : 'stops'}${visitedGroups.size < 2 ? ' (across 2+ categories)' : ''} to complete today’s Newmarket Trail.`,
  };
}

export const bulkyLoadingZones = [
  {
    storeId: 'builders-warehouse',
    entranceId: 'a',
    bay: 'Voortrekker Rd / Ring Rd East loading bays',
    note: 'Direct trolley access for timber, paint and bulk hardware.',
  },
  {
    storeId: 'checkers-hyper',
    entranceId: 'b',
    bay: 'Heidelberg Rd surface bays (West Wing)',
    note: 'Short flat trolley push from Shop 11 straight to surface parking.',
  },
  {
    storeId: 'food-lovers-market',
    entranceId: 'c',
    bay: 'Ascot Rd side bays (North-West)',
    note: 'Closest surface bays for fresh produce and deli boxes.',
  },
  {
    storeId: 'makro',
    entranceId: 'b',
    bay: 'Standalone Makro Alberton bays',
    note: 'Dedicated bulk-trolley parking lot off Heidelberg Road.',
  },
];

export const accessibilityHighlights = [
  {
    icon: 'access',
    title: 'Single-level open-air concourse',
    detail: 'Ground-floor walkways connect major anchors without steep indoor ramps or multi-level lifts.',
  },
  {
    icon: 'car',
    title: 'Wide surface bays near Entrances A, B & C',
    detail: 'Direct kerbside access for prams, wheelchairs and assisted drop-offs.',
  },
  {
    icon: 'wash',
    title: 'Accessible washrooms & family changing',
    detail: 'Marked on the published mall PDF layout; reception on 011 907 1000 can direct you to the nearest suite.',
  },
  {
    icon: 'dine',
    title: 'Pram-friendly family dining',
    detail: 'Spur, Panarottis, Wimpy, Mugg & Bean and RocoMamas offer easy ground-level seating.',
  },
];

export function rideshareNote(entranceId = 'a') {
  const entrance = entrancePins.find(item => item.id === entranceId) || entrancePins[0];
  const message = `Meet me at Mall at Newmarket, Alberton · Entrance ${entrance.label} (${entrance.name}).`;
  const pin = googleEntrancePin(entrance.id);
  const shareText = `${message}\n${pin}`;
  return {
    entrance, message, pin, shareText,
    whatsapp: 'https://wa.me/?text=' + encodeURIComponent(shareText),
  };
}

export function todaySummaryLine(date = new Date()) {
  const status = tradingStatus(null, date);
  const holiday = isPublicHoliday(today(date));
  const row = holiday ? tradingHours[2] : tradingHours[new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'Africa/Johannesburg' }).format(date) === 'Sat' ? 1 : new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'Africa/Johannesburg' }).format(date) === 'Sun' ? 2 : 0];
  return `${status.label} · ${row.hours}`;
}

export const trustMetadata = {
  auditDate: '4 December 2026',
  auditShort: '4 Dec 2026',
  propertyOwner: 'Moolman Group',
  jurisdiction: 'Alberton, Gauteng · South Africa',
  securityLine: '011 907 1000',
  securityTel: '+27119071000',
  privacyStandard: 'POPIA-aligned device storage',
};

export const centreTrustPillars = [
  {
    id: 'security',
    icon: 'info',
    title: 'On-site security & CCTV',
    detail: 'Visible open-air patrols across walkways and surface parking bays, connected to centre control via 011 907 1000.',
  },
  {
    id: 'power',
    icon: 'spark',
    title: 'Backup power readiness',
    detail: 'Essential groceries, pharmacies, banking ATMs and restaurants continue trading during grid outages.',
  },
  {
    id: 'directory',
    icon: 'check',
    title: 'Audited tenant directory',
    detail: `All ${places.length} store names, shop numbers and direct phone lines verified against the published centre directory on ${trustMetadata.auditDate}.`,
  },
  {
    id: 'privacy',
    icon: 'access',
    title: 'POPIA-respecting privacy',
    detail: 'Browse with zero shopper account or ad trackers; saved stops and parking notes remain on your device unless cleared in Settings.',
  },
];

export const emergencyContacts = [
  {
    label: 'Centre Reception & Security Desk',
    number: '011 907 1000',
    tel: '+27119071000',
    detail: 'Lost property, first aid, accessibility assistance & security escalation',
  },
  {
    label: 'SAPS Emergency (National)',
    number: '10111',
    tel: '10111',
    detail: 'South African Police Service emergency dispatch',
  },
  {
    label: 'Medical & Fire Emergency',
    number: '10177',
    tel: '10177',
    detail: 'Ambulance, fire & emergency rescue (or 112 from any mobile network)',
  },
];

const ageRestrictedIds = new Set(['checkers-liquor', 'goldrush-bingo', 'vuse']);
export const isAgeRestricted = place => Boolean(place && ageRestrictedIds.has(place.id));

export const provenanceSources = [
  {
    source: 'Mall at Newmarket Store Directory',
    cadence: `Audited ${trustMetadata.auditDate}`,
    scope: `${places.length} retail, dining, lifestyle and service listings`,
  },
  {
    source: 'Published Building Layout (PDF)',
    cadence: 'Reference floor plan',
    scope: `${Object.keys(shopPins).length} mapped indoor/concourse shop pins and entrances A–E`,
  },
  {
    source: 'Moolman Group Property Profile',
    cadence: 'Centre heritage & site record',
    scope: 'Opened October 2015 · Expanded 2023 · Alberton',
  },
  {
    source: 'South African Public Holidays Schedule',
    cadence: '2026–2027 statutory & observed dates',
    scope: 'Automatic SAST holiday trading-hour adjustments',
  },
];

export function gateWalkPreview(gateId, visitStops = [], limit = 3) {
  const gate = gateById(gateId);
  const entrance = entrancePins.find(pin => pin.id === gate.id);
  if (!entrance) return [];
  const visitSet = new Set(visitStops.filter(id => Object.hasOwn(shopPins, id)));
  const candidateIds = visitSet.size ? [...visitSet] : gate.anchorIds;
  return candidateIds
    .map(id => {
      const place = findPlace(id);
      const pin = shopPins[id];
      if (!place || !pin) return null;
      const route = walkingRoute(entrance.point, pin);
      return {
        id: place.id,
        name: place.name,
        unitLabel: placeLocation(place),
        minutes: route.minutes,
        meters: route.meters,
        direction: route.direction,
        isVisitStop: visitSet.has(place.id),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.meters - b.meters)
    .slice(0, limit);
}

export function nearestGateForPlace(placeId) {
  if (!placeId || !Object.hasOwn(shopPins, placeId)) return null;
  const suggestion = nearestEntranceForStops([placeId]);
  return suggestion?.entrance ? gateById(suggestion.entrance.id) : null;
}

const anchorBrowseIds = new Set([
  'checkers-hyper', 'food-lovers-market', 'builders-warehouse', 'makro',
  'woolworths', 'dis-chem', 'virgin-active', 'mr-price-home',
]);

export function estimateVisitRoute(stopIds = [], gateId = '') {
  const uniqueIds = [...new Set(stopIds)].filter(findPlace);
  if (!uniqueIds.length) {
    return {
      stopCount: 0, mappedCount: 0, gate: null,
      totalMeters: 0, walkMinutes: 0, errandMinutes: 0, orderedIds: [],
    };
  }
  const suggestion = nearestEntranceForStops(uniqueIds);
  const resolvedGateId = gateId || suggestion?.entrance?.id || 'a';
  const gate = gateById(resolvedGateId);
  const entrance = entrancePins.find(pin => pin.id === gate.id);
  const orderedIds = uniqueIds; // Estimate the actual list, only reorder on request.
  const mappedOrdered = orderedIds.filter(id => Object.hasOwn(shopPins, id));

  let totalMeters = 0;
  let prevPoint = entrance?.point || (mappedOrdered[0] ? shopPins[mappedOrdered[0]] : null);
  for (const id of mappedOrdered) {
    const targetPoint = shopPins[id];
    if (prevPoint && targetPoint && prevPoint !== targetPoint) {
      const segment = walkingRoute(prevPoint, targetPoint);
      if (segment) totalMeters += segment.meters;
    }
    prevPoint = targetPoint;
  }

  const walkMinutes = mappedOrdered.length ? Math.max(2, Math.round(totalMeters / 75)) : 0;
  const stopMinutes = uniqueIds.reduce((sum, id) => {
    const place = findPlace(id);
    if (!place) return sum;
    if (anchorBrowseIds.has(id)) return sum + 18;
    if (place.group === 'dine') return sum + 15;
    return sum + 9;
  }, 0);

  return {
    stopCount: uniqueIds.length,
    mappedCount: mappedOrdered.length,
    gate,
    totalMeters,
    walkMinutes,
    errandMinutes: walkMinutes + stopMinutes,
    orderedIds,
  };
}

export function companionsAlongRoute(stopIds = [], limit = 3) {
  const savedSet = new Set(stopIds.filter(findPlace));
  const mappedStops = [...savedSet].filter(id => Object.hasOwn(shopPins, id));
  const candidatePool = places.filter(p => !savedSet.has(p.id) && Object.hasOwn(shopPins, p.id));
  if (!mappedStops.length) {
    return ['seattle-coffee-company', 'mugg-and-bean', 'dis-chem']
      .filter(id => !savedSet.has(id))
      .slice(0, limit)
      .map(id => ({ place: findPlace(id), route: null }))
      .filter(entry => entry.place);
  }

  const centroid = [
    mappedStops.reduce((s, id) => s + shopPins[id][0], 0) / mappedStops.length,
    mappedStops.reduce((s, id) => s + shopPins[id][1], 0) / mappedStops.length,
  ];
  const hasDine = [...savedSet].some(id => findPlace(id)?.group === 'dine');
  const hasHealth = [...savedSet].some(id => findPlace(id)?.category === 'Health & personal care');

  const scored = candidatePool.map(place => {
    const route = walkingRoute(centroid, shopPins[place.id]);
    let bonus = 0;
    if (!hasDine && (place.category === 'Cafés' || place.category === 'Quick bites')) bonus -= 95;
    else if (!hasDine && place.group === 'dine') bonus -= 55;
    if (!hasHealth && place.category === 'Health & personal care') bonus -= 45;
    return {
      place,
      route,
      score: (route?.meters || 200) + bonus,
    };
  }).sort((a, b) => a.score - b.score);

  const picked = [];
  const usedCats = new Set();
  for (const item of scored) {
    if (picked.length >= limit) break;
    if (usedCats.has(item.place.category) && picked.length < limit - 1) continue;
    usedCats.add(item.place.category);
    picked.push(item);
  }
  return picked;
}

export function carMeetupNote(car, meetupPlaceId = '', parkingAreas = []) {
  if (!car) return null;
  const gate = gateById(car.entrance || 'a');
  const entrance = entrancePins.find(item => item.id === gate.id) || entrancePins[0];
  const area = parkingAreas.find(a => a.id === car.garage)?.name || 'Surface parking';
  const meetupStore = meetupPlaceId ? findPlace(meetupPlaceId) : null;
  const pin = googleEntrancePin(entrance.id);
  const meetupPart = meetupStore
    ? ` Let’s meet at ${meetupStore.name} (${placeLocation(meetupStore)}).`
    : '';
  const message = `Parked at Mall at Newmarket · ${area} near Entrance ${entrance.label} (${entrance.name}) — ${car.bay}.${meetupPart}`;
  const shareText = `${message}\n${pin}`;
  return {
    gate,
    entrance,
    area,
    meetupStore,
    pin,
    message,
    shareText,
    whatsapp: 'https://wa.me/?text=' + encodeURIComponent(shareText),
  };
}

export function tradingCountdownLabel(place = null, date = new Date()) {
  const status = tradingStatus(place, date);
  if (status.state !== 'closing' || !status.hours) return status.label;
  const match = /^\d{2}:\d{2}\s*[–-]\s*(\d{2}):(\d{2})$/.exec(status.hours);
  if (!match) return status.label;
  const closeMinutes = Number(match[1]) * 60 + Number(match[2]);
  const remaining = Math.max(1, closeMinutes - minutesNowSAST(date));
  return remaining <= 60 ? `Closes in ${remaining} min` : status.label;
}

