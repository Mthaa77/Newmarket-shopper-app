import test from 'node:test';
import assert from 'node:assert/strict';
import { groupedHours, branchFields, branchHours } from '../src/branch-hours.js';
import { withPublishedSchedules } from '../lib/branch-schedules.js';
import { readDirectoryUpdate, applyDirectory } from '../src/directory-content.js';
import { findPlace, tradingStatus } from '../src/data.js';
import { loadDirectorySnapshot, saveDirectorySnapshot } from '../src/offline.js';

const version=withPublishedSchedules({});
const coffee=version['mugg-and-bean'];
const sample={id:'mugg-and-bean',name:coffee.name,phone:coffee.phone,description:coffee.description,unit:coffee.unit,
  weekday:'07:00-19:00',friday:'07:00–20:00',saturday:'08:00–18:00',sunday:'08:00–18:00',holiday:''};

test('published hours match the Newmarket branch and can round-trip through the editor',()=>{
  assert.equal(Object.keys(version).length,10);
  for(const [id,listing] of Object.entries(version)) {
    assert.equal(findPlace(id).unit,listing.unit);
    assert.match(listing.branchSource,/^https:\/\//);
    const hours=branchHours(listing);
    const review=readDirectoryUpdate({...listing,id,...Object.fromEntries(branchFields.map((day,i)=>[day,hours[i]]))});
    assert.deepEqual(branchHours(review),hours);
    assert.equal(review.branchSource,undefined);
  }
  assert.equal(groupedHours(coffee)[0].days,'Monday–Thursday');
  assert.equal(groupedHours(coffee,true)[1].hours,'07:00–20:00');
  assert.equal(groupedHours(version['food-lovers-market']).length,2);
  assert.equal(readDirectoryUpdate({...sample,tuesday:'25:01–27:25'}),null);
  assert.equal(readDirectoryUpdate({...sample,tuesday:'23:00–05:00'}),null);
  assert.equal(readDirectoryUpdate({...sample,wednesday:''}).weekdays[2],'');
});

test('SAST day, full-day exceptions and missing holiday hours take precedence over regular trading',()=>{
  const status=(listing,at)=>tradingStatus(listing,new Date(at));
  assert.equal(status(coffee,'2026-12-17T17:15:00Z').state,'closed');
  assert.equal(status(coffee,'2026-12-18T17:15:00Z').state,'closing');
  assert.equal(status(coffee,'2026-12-18T22:01:00Z').hours,'08:00–18:00');
  assert.equal(status(coffee,'2026-12-25T10:00:00Z').state,'unknown');
  assert.equal(status({...coffee,hours:coffee.hours.slice(0,3)},'2026-12-25T10:00:00Z').state,'unknown');
  assert.equal(status(version['bargain-books'],'2026-12-22T16:15:00Z').hours,'09:00–19:00');
  assert.equal(status(version['bargain-books'],'2026-12-25T08:30:00Z').state,'closed');
  assert.equal(status(version['bargain-books'],'2026-12-26T11:00:00Z').state,'open');
  assert.equal(status(version['bargain-books'],'2027-01-01T09:00:00Z').hours,'09:00–14:00');
});

test('the directory snapshot keeps public weekday and holiday overrides and discards invalid data and metadata',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage'), storage=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>storage.get(key),setItem:(key,v)=>storage.set(key,v)}});
  t.after(()=>old?Object.defineProperty(globalThis,'localStorage',old):delete globalThis.localStorage);
  saveDirectorySnapshot({...version,'mugg-and-bean':{...coffee,revision:'private',unused:'drop'},
    'woolworths':{...coffee,weekdays:['Closed']},'checkers-hyper':{...coffee,exceptionHours:{'2026-12-25':'Closed\n2027-01-01 Closed'}},
    'centre-hours':{hours:['09:00–18:00','09:00–17:00','09:00–15:00','Closed']}});
  const {records}=loadDirectorySnapshot();
  assert.deepEqual(records['mugg-and-bean'].weekdays,coffee.weekdays);
  assert.deepEqual(records['bargain-books'].exceptionHours,version['bargain-books'].exceptionHours);
  assert.equal(records['centre-hours'].hours[3],'Closed');
  assert.equal(records.woolworths,undefined);
  assert.equal(records['checkers-hyper'],undefined);
  assert.doesNotMatch(JSON.stringify(records),/private|drop|revision|branchSource|reviewedOn/);
});

test('a published centre change replaces the complete branch schedule and source',t=>{
  t.after(()=>applyDirectory({}));
  applyDirectory(version);
  const place=findPlace('mugg-and-bean');
  assert.equal(place.branchSource,coffee.branchSource);
  const update=readDirectoryUpdate({...sample,friday:sample.weekday,holiday:'Closed'});
  applyDirectory(withPublishedSchedules({'mugg-and-bean':update}));
  assert.equal(place.weekdays,undefined);
  assert.equal(place.branchSource,undefined);
  assert.equal(tradingStatus(place,new Date('2026-12-25T10:00:00Z')).state,'closed');
  assert.equal(tradingStatus(place,new Date('2026-12-18T17:15:00Z')).state,'closed');
});
