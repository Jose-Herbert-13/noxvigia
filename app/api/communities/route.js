import {guard,json} from '../../../lib/http.mjs';
import {readRegistry} from '../../../lib/registry.mjs';
import {publicCommunity} from '../../../lib/tenancy.mjs';
export const dynamic='force-dynamic';
export async function GET(req){
 const g=guard(req);if(g.response)return g.response;
 try{
  const state=await readRegistry();
  return json({communities:[...state.communities.values()].filter(c=>c.members[g.user.sub]).map(c=>publicCommunity(c,c.members[g.user.sub].role))});
 }catch{return json({error:'Não foi possível carregar o cadastro central.'},502);}
}
