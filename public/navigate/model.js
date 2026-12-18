import { issues, stops } from '../../src/concourse.js';
export { issues, stops };
import { tenantRecords } from '../../src/tenants.js';

// Only join listings with matching names and units. These points label roofs.
export const pins = {
  'checkers-hyper': [429, 717, 219, '11'],
  'food-lovers-market': [544, 918, 190, '8'],
  'builders-warehouse': [564, 1133, 193, '2'],
  'virgin-active': [542, 1297, 232, '1'],
  'mugg-and-bean': [403, 759, 327, '36'],
  rocomamas: [413, 735, 408, '28'],
  'outdoor-warehouse': [423, 617, 378, '25'],
  yuppiechef: [404, 783, 352, '37'],
  pep: [563, 1008, 226, '3'],
  rochester: [589, 986, 208, '4'],
  'mr-price-sport': [405, 793, 375, '38'],
  volpes: [427, 566, 444, '56'],
  'checkers-liquor': [428, 674, 307, '21'],
  'fnb-and-atms': [440, 721, 306, '19'],
  'incredible-connection': [436, 764, 285, '16-18'],
  'capitec-and-atm': [441, 813, 259, '14'],
  wimpy: [410, 689, 392, '30'],
};
export const directory = tenantRecords
  .map(([id, name, group, category, unit]) => {
    const pin = pins[id]?.[3] === unit ? pins[id] : null;
    return {
      id,
      name,
      group,
      category,
      unit: id === 'seattle-coffee-company' ? '5-7' : unit,
      pin,
      issue: issues[id],
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));
const clean = (s) => s.toLowerCase().replace(/\band\b|[^a-z0-9]/g, '');
export function search(query, filter = 'All') {
  const q = clean(query.trim().replace(/^(shop|unit)\s*#?\s*(?=\d)/i, ''));
  if (query.trim() && !q) return [];
  return directory.filter((s) => {
    if (
      filter !== 'All' &&
      !(filter === 'Routes' ? Object.hasOwn(stops,s.id) : filter === 'Mapped'
        ? s.pin
        : filter === 'Dining'
          ? s.group === 'dine'
          : s.category.startsWith(filter))
    )
      return false;
    return !q || (/^\d/.test(q) ? clean(s.unit) === q : clean(s.name).includes(q));
  });
}

// Public-space landmarks only. Inferred centre lines through open space on
// the brochure plan, not pedestrian entrances, shop doors or survey data.
export const courts = { 'Court 1': [691, 338], 'Court 2': [857, 246], 'Court 3': [787, 318] };
export const nodes = {
  ...courts,
  bend: [699, 338],
  fork: [769, 301],
  turn: [777, 312],
  east: [841, 265],
  ...Object.fromEntries(Object.entries(stops).map(([id, [, point]]) => [id, point])),
};
const spine = [
  'checkers-hyper',
  'Court 1',
  'bend',
  'fnb-and-atms',
  'mugg-and-bean',
  'incredible-connection',
  'fork',
  'east',
  'Court 2',
  'food-lovers-market',
];
export const edges = [
  ...spine.slice(1).map((b, i) => [spine[i], b]),
  ['fork', 'turn'],
  ['turn', 'Court 3'],
].map(([a, b]) => ({ a, b, source: '2024 plan p. 5 · inferred, unwalked' }));
export function route(start, id) {
  if (
    !Object.hasOwn(courts, start) ||
    !Object.hasOwn(stops, id) ||
    !directory.find((s) => s.id === id)?.pin
  )
    return [];
  const queue = [[start]];
  while (queue.length) {
    const path = queue.shift(),
      last = path.at(-1);
    if (last === id) return path;
    for (const { a, b } of edges) {
      const next = a === last ? b : b === last ? a : null;
      if (next && !path.includes(next)) queue.push([...path, next]);
    }
  }
  return [];
}
