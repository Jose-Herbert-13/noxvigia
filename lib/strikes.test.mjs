import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStrikePolicy,memberKey,strikeCount,strikeState,memberStrikeIndex,previewStrike} from './strikes.mjs';
import {reduceEvents} from './model.mjs';
import {newCommunity,reduceRegistry,publicCommunity} from './tenancy.mjs';

const auto={enabled:true,limit:2,action:'automatic'};
const manual={enabled:true,limit:2,action:'manual'};
const base={name:'Ana Silva',phone:'5579000000000',status:'Advertência',until:''};
const create=(id,policy=auto,overrides={})=>({type:'create',record:{...base,...overrides,id,strikePolicy:policy}});
const revoke=id=>({type:'revoke',id,actor:'admin',reason:'Revisão'});
test('two infractions automatically produce exactly one ban in append order',()=>{
 const events=[create('a'),create('b'),create('c')];
 const records=reduceEvents(events);
 assert.deepEqual(records.map(r=>r.status),['Advertência','Banimento','Advertência']);
 assert.equal(records.find(r=>r.id==='b').strikeCountAtRegistration,2);
 assert.equal(records.find(r=>r.id==='b').automaticBan,true);
 assert.equal(strikeCount(records,base),3);
 assert.equal(events[1].record.status,'Advertência');
});
test('revocation before threshold removes a strike and prevents the next ban',()=>{
 const records=reduceEvents([create('a'),revoke('a'),create('b')]);
 assert.equal(records[0].status,'Advertência');
 assert.equal(strikeCount(records,base),1);
});
test('revocation after ban lowers the current count without silently undoing a prior decision',()=>{
 const records=reduceEvents([create('a'),create('b'),revoke('a')]);
 assert.equal(records[0].status,'Banimento');
 assert.equal(strikeCount(records,base),1);
 assert.equal(records[0].strikeCountAtRegistration,2);
});
test('review mode flags the threshold; administrative ban does not add an infraction',()=>{
 const events=[create('a',manual),create('b',manual)];
 const before=reduceEvents(events);
 assert.equal(before[0].status,'Advertência');
 assert.deepEqual(strikeState(memberStrikeIndex(before),before[0],manual),{count:2,banned:false,limit:2,reached:true});
 const after=reduceEvents([...events,{type:'ban',id:'b',actor:'admin',reason:'Limite atingido'},{type:'ban',id:'a',actor:'admin'}]);
 assert.equal(after.filter(r=>r.status==='Banimento').length,1);
 assert.equal(strikeCount(after,base),2);
 assert.equal(after[0].banActor,'admin');
});
test('custom limit and disabled policy use independent historical snapshots',()=>{
 const disabled={...auto,enabled:false},limit3={...auto,limit:3};
 const records=reduceEvents([create('a',disabled),create('b',limit3),create('c',limit3)]);
 assert.equal(records[0].status,'Banimento');
 assert.equal(records[1].status,'Advertência');
 assert.equal(records[2].strikeCountAtRegistration,undefined);
 assert.equal(previewStrike(records,base,{...auto,limit:4}).alreadyBanned,true);
});
test('member matching: full phone survives name edits; short suffix requires same name',()=>{
 assert.equal(memberKey(base),memberKey({...base,name:'Ana S.'}));
 assert.notEqual(memberKey({name:'Ana',phone:'1234'}),memberKey({name:'Bia',phone:'1234'}));
 assert.equal(memberKey({name:' Ána  Silva ',phone:'1234'}),memberKey({name:'Ana Silva',phone:'1234'}));
 assert.notEqual(memberKey(base),memberKey({name:base.name,phone:'0000'}));
 const records=reduceEvents([create('a'),create('b',auto,{phone:'5579111111111'})]);
 assert.equal(records[0].status,'Advertência');
});
test('validates bounds and stores strike policy per community without mutating previous tenants',()=>{
 assert.throws(()=>validateStrikePolicy({...auto,limit:0}));
 assert.throws(()=>validateStrikePolicy({...auto,limit:2.5}));
 assert.throws(()=>validateStrikePolicy({...auto,action:'unknown'}));
 const user={sub:'1',email:'a@example.invalid',name:'A'};
 const a=newCommunity({name:'A'},user,'a','a'),b=newCommunity({name:'B'},user,'b','b');
 const state=reduceRegistry([{type:'community.create',community:a},{type:'community.create',community:b},{type:'community.update',communityId:'a',name:a.name,platform:a.platform,rules:a.rules,strikePolicy:auto}]);
 assert.equal(publicCommunity(state.communities.get('a'),'owner').strikePolicy.enabled,true);
 assert.equal(publicCommunity(state.communities.get('b'),'owner').strikePolicy.enabled,false);
});
