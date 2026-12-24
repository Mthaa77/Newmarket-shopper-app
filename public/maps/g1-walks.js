export const WALK_NODES = {
  eA:[1090, 858],
  eB:[218, 623],
  eC:[628, 464],
  eD:[1382, 430],
  eE:[1240, 236],
  c1:[409.1, 599.4],
  c2:[640.1, 456.6],
  c3:[544.9, 564.4],
  c4:[598.1, 659.6],
  n1:[502.9, 516.8],
  n2:[390.9, 542.0],
  n3:[642.9, 584.0],
  n4:[698.9, 486.0],
  s1:[418.9, 696.0],
  s2:[544.9, 710.0],
  s3:[656.9, 640.0],
  w1:[306.9, 612.0],
  w2:[334.9, 710.0],
  e1:[740.9, 584.0],
  e2:[754.9, 696.0],
  p1:[488.9, 766.0],
  p2:[838.9, 570.0]
};
export const WALK_EDGES = [
  ['eA','p1'],
  ['eB','w2'],
  ['eC','n1'],
  ['eD','e2'],
  ['eE','n4'],
  ['c1','n2'],
  ['c1','w1'],
  ['c1','s1'],
  ['c2','n1'],
  ['c2','n4'],
  ['c2','n3'],
  ['c3','n1'],
  ['c3','n3'],
  ['c3','c4'],
  ['c4','s2'],
  ['c4','s3'],
  ['c1','s2'],
  ['n2','w1'],
  ['w1','w2'],
  ['w2','s1'],
  ['s1','p1'],
  ['s2','p1'],
  ['n1','n4'],
  ['n3','e1'],
  ['n4','e1'],
  ['e1','e2'],
  ['e2','s3'],
  ['s3','c4'],
  ['n3','c4'],
  ['e1','p2'],
  ['p2','s3'],
  ['w2','c1'],
  ['n2','n1']
];

// The G1 coordinates are in the 1500 × 1060 model plane. They are distinct
// from the historic artwork. Only A–E are arrival gates, F–H are landmarks.
const nodes = Object.keys(WALK_NODES);
const neighbours = new Map(nodes.map(id => [id, []]));
for (const [a,b] of WALK_EDGES) {
  neighbours.get(a).push(b);
  neighbours.get(b).push(a);
}
const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
const nearest = p => nodes.reduce((a,b) => distance(p,WALK_NODES[a]) <= distance(p,WALK_NODES[b]) ? a : b);

// Snap each end to the network before searching. A direct gate-to-shop
// chord through the buildings should never win over the drawn walkways.
export function routeBetween(from, to) {
  if (!from || !to) return [];
  const start = nearest(from), end = nearest(to);
  const remaining = new Set(nodes);
  const cost = Object.fromEntries(nodes.map(n=>[n,Infinity]));
  const prev = {};
  cost[start]=0;
  while (remaining.size) {
    const here = [...remaining].reduce((a,b) => cost[a] <= cost[b] ? a : b);
    if (!Number.isFinite(cost[here])) return [];
    if (here===end) break;
    remaining.delete(here);
    for (const next of neighbours.get(here)) {
      const total = cost[here]+distance(WALK_NODES[here],WALK_NODES[next]);
      if (total < cost[next]) { cost[next]=total; prev[next]=here; }
    }
  }
  const points = [to];
  for (let n=end;n;n=prev[n]) points.unshift(WALK_NODES[n]);
  points.unshift(from);
  return points.filter((p,i)=>!i || distance(p,points[i-1])>.01);
}

export function gateRoute(gate, target) {
  if (!/^[A-E]$/.test(gate) || !target) return null;
  const points = routeBetween(WALK_NODES['e'+gate],target);
  if (points.length<2) return null;
  const meters = Math.round(points.reduce((sum,p,i)=>sum+(i?distance(points[i-1],p):0),0)*.25);
  return {points,meters,minutes:Math.max(1,Math.round(meters/80))};
}
