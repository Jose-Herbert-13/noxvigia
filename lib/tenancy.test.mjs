import test from 'node:test';
import assert from 'node:assert/strict';
import {newCommunity,newInvite,reduceRegistry,access,acceptInvite,publicCommunity,validRules,permission} from './tenancy.mjs';
import {validateRecord,demoEvents} from './model.mjs';
const owner={sub:'111',email:'owner@example.invalid',name:'Owner'};
const other={sub:'222',email:'other@example.invalid',name:'Other'};
const viewer={sub:'333',email:'viewer@example.invalid',name:'Viewer'};
const first=newCommunity({name:'First'},owner,'sheet-1','first');
const second=newCommunity({name:'Second'},other,'sheet-2','second');
const base=[{type:'community.create',community:first},{type:'community.create',community:second}];
test('tenant links do not grant access and registry sheet IDs stay private',()=>{
 const s=reduceRegistry(base);
 assert.equal(access(s,'first',other),null);
 assert.equal(access(s,'second',owner,'write'),null);
 assert.equal(access(s,'first',owner,'manage').community.sheetId,'sheet-1');
 assert.equal(publicCommunity(first,'owner').sheetId,undefined);
 assert.equal(publicCommunity(first,'owner').owner,undefined);
});
test('invitation is scoped to email and tenant, expiring and single use',()=>{
 const i=newInvite('first',viewer.email,'viewer',1000);
 const s=reduceRegistry([...base,i.event]);
 assert.throws(()=>acceptInvite(s,i.token,other,1100));
 assert.throws(()=>acceptInvite(s,i.token,viewer,i.event.expiresAt+1));
 const accepted=acceptInvite(s,i.token,viewer,1100);
 const updated=reduceRegistry([...base,i.event,accepted]);
 assert.equal(access(updated,'first',viewer).role,'viewer');
 assert.equal(access(updated,'first',viewer,'write'),null);
 assert.equal(access(updated,'second',viewer),null);
 assert.throws(()=>acceptInvite(updated,i.token,viewer,1200));
 assert.equal(i.event.token,undefined);
});
test('administrator can edit infractions but not members; owner can revoke access',()=>{
 const i=newInvite('first',other.email,'admin',1000),s=reduceRegistry([...base,i.event]);
 const accepted=acceptInvite(s,i.token,other,1500);
 const events=[...base,i.event,accepted];
 assert.equal(access(reduceRegistry(events),'first',other,'write').role,'admin');
 assert.equal(access(reduceRegistry(events),'first',other,'manage'),null);
 const pending=newInvite('first',other.email,'admin',2000);
 const removed=reduceRegistry([...events,pending.event,{type:'member.remove',communityId:'first',sub:other.sub}]);
 assert.equal(access(removed,'first',other),null);
 assert.throws(()=>acceptInvite(removed,pending.token,other,2100));
 assert.equal(access(removed,'second',other,'manage').role,'owner');
});
test('revoked invitation cannot be accepted',()=>{
 const i=newInvite('first',viewer.email,'viewer',1000);
 assert.throws(()=>acceptInvite(reduceRegistry([...base,i.event,{type:'invite.revoke',communityId:'first',hash:i.event.hash}]),i.token,viewer,1500));
});
test('custom rules are isolated and recorded with title snapshot',()=>{
 const rules=validRules([{id:'custom',title:'Regra customizada',desc:'Descrição'}]);
 assert.throws(()=>validateRecord({...demoEvents[0].record,rule:'custom'},first.rules));
 assert.equal(validateRecord({...demoEvents[0].record,rule:'custom'},rules).ruleTitle,'Regra customizada');
 assert.throws(()=>validRules([...rules,...rules]));
});
