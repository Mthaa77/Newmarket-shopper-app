import test from 'node:test';
import assert from 'node:assert/strict';
import {
  directory,
  search,
  route,
  edges,
  nodes,
  courts,
  stops,
  pins,
} from '../public/navigate/model.js';
import { shells } from '../public/navigate/footprint.js';

function inside([x, y], poly) {
  let hit = false;
  poly.forEach(([a, b], i) => {
    const [c, d] = poly.at(i - 1);
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit;
  });
  return hit;
}
test('preview pins inside their historical shells', () => {
  for (const [id, [key, x, y]] of Object.entries(pins)) {
    assert.ok(directory.find((s) => s.id === id)?.pin && inside([x, y], shells[key]), id);
  }
});
test('unwalked edges clear all traced retail outlines', () => {
  const side = ([x, y], [u, v], [a, b]) => Math.sign((u - x) * (b - y) - (v - y) * (a - x));
  for (const { a, b, source } of edges) {
    const A = nodes[a],
      B = nodes[b];
    assert.ok(source);
    for (const [id, p] of Object.entries(shells)) {
      const msg = a + ' to ' + b + ' intersects ' + id;
      assert.ok(!inside(A, p) && !inside(B, p), msg);
      p.forEach((C, i) => {
        const D = p.at(i - 1);
        assert.ok(side(A, B, C) * side(A, B, D) > 0 || side(C, D, A) * side(C, D, B) > 0, msg);
      });
    }
  }
});
test('only explicit undirected edges, no final hop or approach starts', () => {
  for (const start of [...Object.keys(courts), 'A', 'B', 'C', 'D', 'E']) {
    for (const { id } of directory) {
      const path = route(start, id);
      if (!courts[start] || !stops[id]) assert.deepEqual(path, []);
      else {
        assert.equal(path[0], start);
        assert.equal(path.at(-1), id);
        path
          .slice(1)
          .forEach((v, i) =>
            assert.ok(
              edges.some(({ a, b }) => (a === v && b === path[i]) || (b === v && a === path[i])),
            ),
          );
      }
    }
  }
});
test('directory, normalized search and conflicts', () => {
  assert.equal(search("food lover's")[0].unit, '8');
  assert.equal(search('Unit 11').length, 2);
  for (const n of ['9', '59']) assert.ok(search(n)[0].issue && !search(n)[0].pin);
  assert.deepEqual(search('unknown tenant'), []);
});

import { journey } from '../public/navigate/travel.js';
test('every playback interval and stationary stop stays on the active edge', () => {
  for (const start of Object.keys(courts))
    for (const id of Object.keys(stops)) {
      const path = route(start, id),
        trip = journey(path);
      assert.deepEqual(trip.at(0).point, nodes[start]);
      for (let n = 0; n <= 500; n++) {
        const {
          point: [x, y],
          i,
        } = trip.at(n / 500);
        const [a, b] = nodes[path[i]],
          [u, v] = nodes[path[i + 1]];
        assert.ok(Math.abs((u - a) * (y - b) - (v - b) * (x - a)) < 1e-7);
        assert.ok((x - a) * (x - u) + (y - b) * (y - v) <= 1e-7);
      }
      const [x, y] = trip.at(1).point,
        [a, b] = stops[id][1];
      assert.ok(Math.hypot(x - a, y - b) < 1e-8);
    }
});
