import test from 'node:test';
import assert from 'node:assert/strict';
import {provision} from './provision.mjs';
const user={sub:'owner',name:'Owner',email:'owner@example.invalid'};
test('provisions a user-owned sheet, grants service account access, then registers the tenant',async()=>{
 const calls=[],events=[];
 const c=await provision({name:'Example',platform:'WhatsApp'},user,'temporary-token','test-id',{
  read:async()=>({communities:new Map()}),append:async event=>events.push(event),account:()=>({email:'service@example.invalid'}),
  fetcher:async (url,options)=>{
   calls.push({url,body:JSON.parse(options.body),authorization:options.headers.Authorization});
   return new Response(JSON.stringify(calls.length===1?{spreadsheetId:'owned-sheet'}:{}));
  }
 });
 assert.equal(c.sheetId,'owned-sheet');assert.equal(c.owner.sub,'owner');
 assert.equal(calls[0].authorization,'Bearer temporary-token');
 assert.equal(calls[1].body.emailAddress,'service@example.invalid');
 assert.equal(calls[1].body.role,'writer');
 assert.equal(events.length,1);
 assert.equal(JSON.stringify(events).includes('temporary-token'),false);
});
test('failed permission grant does not register an inaccessible community',async()=>{
 let calls=0,registered=false;
 await assert.rejects(provision({name:'Example'},user,'temp','id',{read:async()=>({communities:new Map()}),append:async()=>{registered=true;},account:()=>({email:'service@example.invalid'}),fetcher:async()=>new Response(JSON.stringify({spreadsheetId:'owned-sheet'}),{status:++calls===1?200:403})}),/Google recusou/);
 assert.equal(registered,false);
});
