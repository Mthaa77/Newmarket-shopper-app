import { nodes } from './model.js';

// Interpolate only between successive graph nodes, never a store pin.
export function journey(path) {
  const lengths = path.slice(1).map((id, i) => {
    const a = nodes[path[i]],
      b = nodes[id];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  });
  const total = lengths.reduce((a, b) => a + b, 0);
  function at(t) {
    let distance = t * total;
    for (const [i, len] of lengths.entries()) {
      if (distance < len || i === lengths.length - 1) {
        const a = nodes[path[i]],
          b = nodes[path[i + 1]];
        const point = a.map((x, j) => x + (b[j] - x) * Math.min(1, distance / len));
        return { point, i };
      }
      distance -= len;
    }
  }
  return { at, total, path };
}
