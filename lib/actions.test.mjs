import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareEvent} from './actions.mjs';
import {reduceEvents,demoEvents,rules} from './model.mjs';
import {strikeCount,memberStrikeIndex,strikeState} from './strikes.mjs';

const policy={enabled:true,limit:2,action:'automatic'};
const a={...demoEvents.find(e=>e.record.name==='Lucas M.').record,id:'a',phone:'1042',status:'Advertência'};
const b={...a,id:'b',name:'Outra pessoa',phone:'1043'};
const initial=[{type:'create',record:a},{type:'create',record:b}];
let sequence=0;
const event=(body,events)=>prepareEvent(body,{records:reduceEvents(events),rules,policy,actor:'admin@example.invalid',makeId:()=>String(++sequence),now:'2026-12-29T12:00:00Z'});
test('editing a member preserves stable identity, strikes and original event',()=>{
 const edit=event({type:'member-edit',memberId:'a',name:'Lucas editado',phone:'5579000000000'},initial);
 const updated=[...initial,edit];
 const record=reduceEvents(updated).find(r=>r.id==='a');
 assert.equal(record.memberId,'a');assert.equal(record.name,'Lucas editado');assert.equal(a.name,'Lucas M.');
 assert.equal(strikeCount(reduceEvents(updated),record),1);
 const next=event({type:'create',record:{...a,name:record.name,phone:record.phone}},updated);
 const result=reduceEvents([...updated,next]);
 assert.equal(result[0].memberId,'a');assert.equal(result[0].status,'Banimento');assert.equal(strikeCount(result,record),2);
});
test('member identifiers cannot collide or resolve outside the community',()=>{
 assert.throws(()=>event({type:'member-edit',memberId:'a',name:b.name,phone:b.phone},initial),/outro membro/);
 assert.throws(()=>event({type:'member-ban',memberId:'foreign',reason:'Motivo'},initial),/não encontrado/);
});
test('direct ban requires a reason, does not add strikes, and can be lifted',()=>{
 assert.throws(()=>event({type:'member-ban',memberId:'a',reason:''},initial),/motivo/);
 const ban=event({type:'member-ban',memberId:'a',reason:'Decisão administrativa'},initial);
 const withBan=[...initial,ban],records=reduceEvents(withBan);
 assert.equal(records[0].kind,'sanction');assert.equal(records[0].status,'Banimento');
 assert.equal(strikeCount(records,a),1);
 assert.throws(()=>event({type:'member-ban',memberId:'a',reason:'Duplicado'},withBan),/já possui/);
 const lifted=event({type:'lift-ban',id:ban.record.id,reason:'Revisão'},withBan);
 const final=reduceEvents([...withBan,lifted]);
 assert.equal(final[0].status,'Banimento revogado');assert.equal(strikeCount(final,a),1);
 assert.equal(strikeState(memberStrikeIndex(final),final[0],policy).banned,false);
});
test('lifting a strike-based ban preserves the infraction and count',()=>{
 const second=event({type:'create',record:a},initial);
 const prior=[...initial,second],records=reduceEvents(prior);
 assert.equal(records[0].status,'Banimento');
 const lift=event({type:'lift-ban',id:second.record.id,reason:'Recurso aceito'},prior);
 const result=reduceEvents([...prior,lift]);
 assert.equal(result[0].status,'Banimento revogado');assert.equal(strikeCount(result,a),2);
 assert.equal(result[0].automaticBan,true);
});
test('record correction validates details and cannot inject a punishment or identity change',()=>{
 const patch={rule:'03',level:'Grave',date:a.date,until:'',notes:'Corrigido',evidence:'',status:'Banimento',memberId:'b'};
 const edit=event({type:'record-edit',id:'a',patch},initial);
 const r=reduceEvents([...initial,edit]).find(r=>r.id==='a');
 assert.equal(r.notes,'Corrigido');assert.equal(r.level,'Grave');assert.equal(r.status,'Advertência');assert.equal(r.memberId,'a');assert.equal(r.editedBy,'admin@example.invalid');
 assert.throws(()=>event({type:'record-edit',id:'a',patch:{...patch,level:'Inválida'}},initial));
});
test('a revoked member record still allows a new direct ban without inventing an infraction',()=>{
 const revoked=[...initial,event({type:'revoke',id:'a',reason:'Erro'},initial)];
 const ban=event({type:'member-ban',memberId:'a',reason:'Decisão separada'},revoked);
 const result=reduceEvents([...revoked,ban]);
 assert.equal(strikeCount(result,a),0);assert.equal(result[0].status,'Banimento');
});
