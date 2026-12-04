import { places } from './data.js';

// Points are measured on the supplied artwork in its original pixel coordinates.
export const artwork = {width:2048,height:1446};
export const retailCentre = [965,737];
const percent = (value, length) => (value / length * 100).toFixed(4) + '%';
export const planPoint = ([x,y]) => [percent(x,artwork.width),percent(y,artwork.height)];

export const buildings = [
  {height:20,color:'#6eaa94',outline:[[516,566],[673,482],[694,518],[756,484],[822,607],[799,647],[625,748],[611,725],[595,694],[606,685],[554,591],[525,607]]},
  {height:11,color:'#d65359',outline:[[795,545],[855,511],[878,550],[881,544],[910,602],[887,636],[838,620]]},
  {height:16,color:'#6cae96',outline:[[867,523],[962,473],[1025,593],[1005,625],[966,644],[919,628]]},
  {height:23,color:'#175a60',outline:[[1069,566],[1097,550],[1143,435],[1452,564],[1402,678],[1347,703],[1152,624],[1113,638],[1078,581]]},
  {height:12,color:'#c45e62',outline:[[1453,566],[1553,608],[1540,637],[1549,640],[1541,659],[1531,656],[1521,684],[1417,644]]},
  {height:9,color:'#715083',outline:[[1018,564],[1050,544],[1077,586],[1055,631],[1019,626],[1030,594]]},
  {height:9,color:'#485e87',outline:[[429,937],[440,915],[457,838],[483,821],[486,810],[536,782],[599,752],[626,748],[653,738],[715,697],[789,660],[811,643],[835,643],[851,662],[832,681],[808,682],[802,689],[776,698],[714,727],[666,759],[619,774],[598,800],[590,824],[582,848],[568,846],[540,865],[500,887],[484,907],[491,933],[478,979],[444,968],[429,951]]},
  {height:9,color:'#4b6795',outline:[[600,847],[624,786],[695,764],[731,746],[765,779],[747,782],[770,799],[801,842],[755,865],[750,844],[742,872],[714,888],[677,891],[622,874],[600,862]]},
  {height:9,color:'#496d94',outline:[[783,719],[811,703],[844,682],[863,703],[858,713],[895,648],[955,659],[945,705],[927,752],[916,769],[901,779],[876,733],[873,738],[898,784],[831,819]]},
  {height:10,color:'#a12846',outline:[[1408,964],[1510,1006],[1466,1107],[1367,1065]]},
];

// Match current listings to readable unit numbers on the reference.
// Unit 59 is omitted because the artwork still labels it Decathlon.
const unitPoints = {
  '11':[682,625,20],'9':[855,574,11],'8':[948,566,16],'2':[1270,585,23],'1':[1491,647,12],
  '36':[728,770,9],'28':[692,876,9],'25':[533,843,9],
  '55':[485,861,9],'56':[463,903,9],'23':[583,782,9],'19':[685,726,9],
  '16-18':[738,696,9],'14':[807,666,9],'12A':[840,651,9],'12B':[821,652,9],
  '13':[828,663,9],'21':[600,735,9],'20':[657,751,9],'22A':[620,753,9],'20A':[638,765,9],
  '34':[664,801,9],'31':[620,837,9],'32':[629,820,9],'31A':[617,829,9],'35':[697,772,9],
  '37':[751,799,9],'38':[773,831,9],'26':[696,845,9],'29':[661,871,9],'30':[616,855,9],
  '24A':[575,829,9],'54':[903,744,9],'52':[918,701,9],'51':[942,672,9],
  '48':[899,668,9],'45':[844,699,9],'44':[831,714,9],'43':[805,734,9],
  '4':[1047,577,9],'3':[1074,619,0],'5-7':[957,631,16],
};
export const shopPins = Object.create(null);
export function refreshShopPins() {
  for (const place of places) {
    if (!place.mapUnitChanged && Object.hasOwn(unitPoints, place.unit)) shopPins[place.id] = unitPoints[place.unit];
    else delete shopPins[place.id];
  }
}
refreshShopPins();
export const featuredPins = new Set(['checkers-hyper','food-lovers-market','builders-warehouse','virgin-active','dis-chem','mugg-and-bean','rocomamas']);

export const entrancePins = [
  {id:'a',label:'A',name:'Voortrekker Road',detail:'Main entrance via Voortrekker Road.',point:[1630,684,0]},
  {id:'b',label:'B',name:'Heidelberg Road',detail:'Entrance via Heidelberg Road.',point:[157,694,0]},
  {id:'c',label:'C',name:'Ascot Road',detail:'Entrance via Ascot Road.',point:[447,557,0]},
  {id:'d',label:'D',name:'Ring Road East',detail:'Entrance via Ring Road East.',point:[1868,715,0]},
  {id:'e',label:'E',name:'Ring Road West',detail:'Entrance via Ring Road West.',point:[1216,364,0]},
];

export function buildingMesh({outline,color,height}, photoURL) {
  const points = outline.map(point => planPoint(point).join(' ')).join(',');
  const roof = `<div class="map-roof" style="--height:${height}px;clip-path:polygon(${points});background-image:url('${photoURL}')"></div>`;
  const walls = outline.map(([x,y],index) => {
    const [endX,endY] = outline[(index + 1) % outline.length];
    const angle = Math.atan2(endY-y,endX-x);
    const [left,top] = planPoint([x,y]);
    const width = percent(Math.hypot(endX-x,endY-y),artwork.width);
    const brightness = .81 + .15 * Math.cos(angle + 1.2);
    return `<div class="map-wall" style="left:${left};top:${top};width:${width};height:${height}px;--angle:${angle.toFixed(5)}rad;background:${color};--light:${brightness.toFixed(2)}"></div>`;
  }).join('');
  return walls + roof;
}

const entranceParkingMap = {
  a: 'other',
  b: 'heidelberg',
  c: 'ascot',
  d: 'ring-road-east',
  e: 'other',
};
const parkingEntranceMap = {
  heidelberg: 'b',
  ascot: 'c',
  'ring-road-east': 'd',
  other: 'a',
};
export const entranceForParking = garageId => parkingEntranceMap[garageId] || 'a';
export const parkingForEntrance = entranceId => entranceParkingMap[entranceId] || 'other';

function distance2d([x1, y1], [x2, y2]) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function nearestEntranceForStops(stopIds) {
  const points = stopIds.map(id => shopPins[id]).filter(Boolean);
  if (!points.length) return null;
  const centroid = [
    points.reduce((sum, [x]) => sum + x, 0) / points.length,
    points.reduce((sum, [, y]) => sum + y, 0) / points.length,
  ];
  let best = entrancePins[0];
  let bestDistance = Infinity;
  for (const pin of entrancePins) {
    const d = distance2d(centroid, pin.point);
    if (d < bestDistance) {
      bestDistance = d;
      best = pin;
    }
  }
  return { entrance: best, parking: parkingForEntrance(best.id) };
}

export function orderStopsForWalk(stopIds, startEntranceId = '') {
  const unique = [...new Set(stopIds)];
  const pinned = unique.filter(id => Object.hasOwn(shopPins, id));
  const unpinned = unique.filter(id => !Object.hasOwn(shopPins, id));
  if (pinned.length <= 1) return [...pinned, ...unpinned];

  const startEntrance = entrancePins.find(pin => pin.id === startEntranceId) || nearestEntranceForStops(pinned)?.entrance;
  let currentPoint = startEntrance ? startEntrance.point : shopPins[pinned[0]];
  const remaining = [...pinned];
  const ordered = [];
  while (remaining.length) {
    let bestIndex = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = distance2d(currentPoint, shopPins[remaining[i]]);
      if (d < bestDist) {
        bestDist = d;
        bestIndex = i;
      }
    }
    const [nextId] = remaining.splice(bestIndex, 1);
    ordered.push(nextId);
    currentPoint = shopPins[nextId];
  }
  return [...ordered, ...unpinned];
}

// Central open-air concourse spine waypoints across the 2048x1446 plan.
const spineNodes = [[520, 680], [820, 650], [1040, 655], [1340, 690]];
function closestSpinePoint(point) {
  let best = spineNodes[0];
  let bestD = Infinity;
  for (const node of spineNodes) {
    const d = distance2d(point, node);
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

export function walkingRoute(fromPoint, toPoint) {
  if (!fromPoint || !toPoint) return null;
  const dx = toPoint[0] - fromPoint[0];
  const dy = toPoint[1] - fromPoint[1];
  const straightPx = Math.hypot(dx, dy);
  const points = [[fromPoint[0], fromPoint[1]]];
  if (straightPx > 260) {
    const s1 = closestSpinePoint(fromPoint);
    const s2 = closestSpinePoint(toPoint);
    if (distance2d(fromPoint, s1) > 85) points.push(s1);
    if (s1 !== s2 && distance2d(s1, s2) > 40) points.push(s2);
  }
  points.push([toPoint[0], toPoint[1]]);

  let pathPx = 0;
  for (let i = 1; i < points.length; i++) pathPx += distance2d(points[i - 1], points[i]);
  const meters = Math.max(20, Math.round((pathPx * 0.185) / 10) * 10);
  const minutes = Math.max(1, Math.round(meters / 75));

  const angle = Math.atan2(-dy, dx) * 180 / Math.PI;
  const sector = Math.round(((angle % 360) + 360) % 360 / 45) % 8;
  const directions = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  return { points, meters, minutes, direction: directions[sector] };
}
