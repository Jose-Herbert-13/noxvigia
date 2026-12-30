import {tenantGuard,json} from '../../../../../lib/http.mjs';
import {newInvite} from '../../../../../lib/tenancy.mjs';
import {appendRegistry} from '../../../../../lib/registry.mjs';
export const dynamic='force-dynamic';
export async function GET(req,{params}){
 try{
  const {id}=await params;const g=await tenantGuard(req,id,'manage');if(g.response)return g.response;
  return json({members:Object.values(g.community.members),invites:[...g.state.invites.values()].filter(i=>i.communityId===id&&i.status==='pending'&&i.expiresAt>Date.now()).map(({hash,email,role,expiresAt})=>({hash,email,role,expiresAt}))});
 }catch{return json({error:'Falha ao carregar equipe.'},502);}
}
export async function POST(req,{params}){
 try{
  const {id}=await params;const g=await tenantGuard(req,id,'manage');if(g.response)return g.response;
  const body=await req.json();
  if(body.type==='invite'){
   let inv;try{inv=newInvite(id,body.email,body.role);}catch(e){return json({error:e.message},400);}
   await appendRegistry(inv.event);return json({token:inv.token},201);
  }
  if(body.type==='remove'){
   const member=g.community.members[body.sub];if(!member||member.role==='owner')return json({error:'Não é possível remover este membro.'},400);
   await appendRegistry({type:'member.remove',communityId:id,sub:body.sub,at:Date.now()});
  }else if(body.type==='cancel'){
   const inv=g.state.invites.get(body.hash);if(!inv||inv.communityId!==id||inv.status!=='pending')return json({error:'Convite não encontrado.'},404);
   await appendRegistry({type:'invite.revoke',communityId:id,hash:body.hash,at:Date.now()});
  }else return json({error:'Operação inválida.'},400);
  return json({ok:true});
 }catch{return json({error:'Falha ao alterar equipe.'},502);}
}
