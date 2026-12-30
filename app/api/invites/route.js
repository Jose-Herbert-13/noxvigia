import {guard,json} from '../../../lib/http.mjs';
import {readRegistry,appendRegistry} from '../../../lib/registry.mjs';
import {acceptInvite} from '../../../lib/tenancy.mjs';
export const dynamic='force-dynamic';
export async function POST(req){
 const g=guard(req,true);if(g.response)return g.response;
 try{
  const body=await req.json(),state=await readRegistry();let event;
  try{event=acceptInvite(state,body.token,g.user);}catch(e){return json({error:e.message},403);}
  await appendRegistry(event);
  return json({id:event.communityId});
 }catch{return json({error:'Falha ao aceitar convite.'},502);}
}
