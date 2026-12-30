import {randomUUID} from 'node:crypto';
import {tenantGuard,json} from '../../../../../lib/http.mjs';
import {recordsFor} from '../../../../../lib/registry.mjs';
import {reduceEvents} from '../../../../../lib/model.mjs';
import {prepareEvent} from '../../../../../lib/actions.mjs';
export const dynamic='force-dynamic';
export async function GET(req,{params}){
 try{const {id}=await params;const g=await tenantGuard(req,id);if(g.response)return g.response;
 return json({records:reduceEvents(await recordsFor(g.community).readEvents())});}catch{return json({error:'Não foi possível ler a planilha da comunidade.'},502);}
}
export async function POST(req,{params}){
 try{
  const {id}=await params;const g=await tenantGuard(req,id,'write');if(g.response)return g.response;
  const store=recordsFor(g.community),body=await req.json(),records=reduceEvents(await store.readEvents());
  let event;
  try{event=prepareEvent(body,{records,rules:g.community.rules,policy:g.community.strikePolicy,actor:g.user.email,makeId:randomUUID});}
  catch(e){return json({error:e.message},400);}
  await store.appendEvent(event);return json({ok:true},201);
 }catch{return json({error:'Falha ao salvar. Atualize antes de tentar novamente.'},502);}
}
