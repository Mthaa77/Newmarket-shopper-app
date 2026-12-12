import test from 'node:test';
import assert from 'node:assert/strict';
import { findMatches } from '../src/search-index.js';
import { searchIntent } from '../src/search-intent.js';

test('search ranks exact names and units and refreshes edited directory objects', () => {
  const cafe = { id:'cafe', name:'Café Oak', unit:'12B', category:'Cafés' };
  const beans = { id:'beans', name:'Coffee Beans', description:'Café Oak blend' };
  assert.deepEqual(findMatches([beans,cafe], 'Cafe Oak'), [cafe,beans]);
  assert.deepEqual(findMatches([beans,cafe], '12b'), [cafe]);
  assert.deepEqual(findMatches([beans,cafe], '12c'), []);
  assert.deepEqual(findMatches([beans,cafe], '?!'), []);
  cafe.unit = '92';
  assert.deepEqual(findMatches([beans,cafe], '12b'), []);
  assert.deepEqual(findMatches([beans,cafe], '92'), [cafe]);
});

test('search intent resolves a named anchor and keeps unknown queries intact', () => {
  const anchor = { name:'Café Oak' };
  assert.deepEqual(searchIntent('Coffee near Cafe Oak open now', [anchor]), {
    term:'Coffee', anchor, openOnly:true,
  });
  assert.equal(searchIntent('Coffee near nowhere', [anchor]).term, 'Coffee near nowhere');
});

test('near searches distinguish similar store names',()=>{
  const stores=[{name:'Checkers Hyper'},{name:'Checkers Medirite'}];
  assert.deepEqual(searchIntent('coffee near Checkers',stores).choices,stores);
  assert.equal(searchIntent('coffee near checkers hyp',stores).anchor,stores[0]);
});
