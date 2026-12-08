import test from 'node:test';
import assert from 'node:assert/strict';
import {homeContext} from '../src/home-context.js';
import {contextAction} from '../src/context-actions.js';
import {homeView} from '../src/views.js';
const places=[{id:'one',name:'First store'},{id:'two',name:'Second store'}];
test('home prioritises saved visits and parking without inventing a next stop',()=>{
 const empty=homeContext({state:{wander:[],visited:[],car:null},directory:places});
 assert.deepEqual(empty.actions.map(x=>x.id),['navigate','offers','parking','stores']);assert.equal(empty.resume,null);
 const visit=homeContext({state:{wander:['one','two'],visited:['one'],car:{bay:'A4'}},directory:places});
 assert.equal(visit.resume.next,'Second store');assert.equal(visit.resume.count,2);
 assert.equal(homeContext({state:{wander:[],car:{bay:'A4'}},directory:places}).resume.bay,'A4');
 assert.equal(homeContext({state:{wander:['unknown']},directory:places}).resume,null);
});
test('context action has a valid destination and is absent from protected and map routes',()=>{
 assert.deepEqual(contextAction('home',{wander:['one'],car:{bay:'A4'}}).route,['wander']);
 assert.deepEqual(contextAction('explore',{wander:[],car:{bay:'A4'}}).route,['commute']);
 for(const page of ['studio','redeem-pass','navigate','place','wander'])assert.equal(contextAction(page,{wander:['one']}),null);
 assert.equal(contextAction('home',{wander:[]}),null);
});
test('home renders usable task links and does not claim backup power or free parking',()=>{
 const html=homeView({wander:[],visited:[],car:null,favourites:[],bookmarks:[]});
 for(const href of ['#/navigate','#/promotions','#/commute','#/directory/shop'])assert.ok(html.includes('href="'+href+'"'),href);
 assert.doesNotMatch(html,/Backup power ready|Free open-air parking|Peak terrace dining/);
});
