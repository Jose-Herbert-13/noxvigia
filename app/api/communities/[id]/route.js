import {tenantGuard,json} from '../../../../lib/http.mjs';
import {publicCommunity,validCommunity,validRules} from '../../../../lib/tenancy.mjs';
import {validateStrikePolicy} from '../../../../lib/strikes.mjs';
import {appendRegistry} from '../../../../lib/registry.mjs';
export const dynamic='force-dynamic';
export async function GET(req,{params}){
 try{const {id}=await params;const g=await tenantGuard(req,id);if(g.response)return g.response;return json({community:publicCommunity(g.community,g.role)});}catch{return json({error:'Falha ao acessar a comunidade.'},502);}
}
export async function PATCH(req,{params}){
 try{
  const {id}=await params;const g=await tenantGuard(req,id,'manage');if(g.response)return g.response;
  const body=await req.json();
  let input,rules,strikePolicy;try{input=validCommunity(body);rules=validRules(body.rules);strikePolicy=validateStrikePolicy(body.strikePolicy??g.community.strikePolicy);}catch(e){return json({error:e.message},400);}
  await appendRegistry({type:'community.update',communityId:id,...input,rules,strikePolicy,actor:g.user.sub,at:Date.now()});
  return json({ok:true});
 }catch{return json({error:'Falha ao salvar configurações.'},502);}
}
