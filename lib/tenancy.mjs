import { randomUUID, randomBytes, createHash } from 'node:crypto';
import {strikePolicy} from './strikes.mjs';
import { rules as defaultRules } from '../config/community.mjs';
export const roles = ['owner','admin','viewer'];
export const permission = (role, action) => action==='manage' ? role==='owner' : action==='write' ? ['owner','admin'].includes(role) : roles.includes(role);
export const emailKey = value => String(value||'').trim().toLowerCase();
export const digest = token => createHash('sha256').update(token).digest('hex');
export const validToken = token => typeof token==='string' && /^[A-Za-z0-9_-]{43}$/.test(token);
export function validCommunity(input){
  const name=String(input?.name||'').trim(), platform=String(input?.platform||'WhatsApp').trim();
  if(!name||name.length>80||!platform||platform.length>40)throw Error('Informe um nome e uma plataforma válidos.');
  return {name,platform};
}
export function validRules(input){
  if(!Array.isArray(input)||!input.length||input.length>30)throw Error('Adicione de 1 a 30 regras.');
  const ids=new Set();
  return input.map(r=>{
    const id=String(r.id||'').trim(), title=String(r.title||'').trim(), desc=String(r.desc||'').trim();
    if(!/^[A-Za-z0-9_-]{1,40}$/.test(id)||ids.has(id)||!title||title.length>120||desc.length>500)throw Error('Regra inválida ou repetida.');
    ids.add(id);return {id,title,desc};
  });
}
export function reduceRegistry(events){
 const communities=new Map(), invites=new Map();
 for(const e of events){
  if(e.type==='community.create'&&!communities.has(e.community.id)){
   const c=e.community;
   const members=Object.create(null);members[c.owner.sub]={...c.owner,role:'owner'};
   communities.set(c.id,{...c,strikePolicy:strikePolicy(c.strikePolicy),members});
  }
  const c=communities.get(e.communityId);
  if(!c)continue;
  if(e.type==='community.update'){c.name=e.name;c.platform=e.platform;c.rules=e.rules;if(e.strikePolicy!==undefined)c.strikePolicy=strikePolicy(e.strikePolicy);}
  if(e.type==='invite.create')invites.set(e.hash,{...e,status:'pending'});
  if(e.type==='invite.revoke' && invites.get(e.hash)?.communityId===c.id && invites.get(e.hash).status==='pending')invites.get(e.hash).status='revoked';
  if(e.type==='invite.accept'){
   const invite=invites.get(e.hash);
   if(!invite||invite.status!=='pending'||invite.communityId!==c.id||invite.email!==emailKey(e.user.email)||e.at>invite.expiresAt)continue;
   invite.status='used';
   if(!c.members[e.user.sub])c.members[e.user.sub]={...e.user,role:invite.role};
  }
  if(e.type==='member.remove' && c.members[e.sub] && c.members[e.sub].role!=='owner'){
   const email=emailKey(c.members[e.sub].email);delete c.members[e.sub];
   for(const inv of invites.values())if(inv.communityId===c.id&&inv.email===email&&inv.status==='pending')inv.status='revoked';
  }
 }
 return {communities,invites};
}
export function newCommunity(input,user,sheetId,id=randomUUID()){
 return {id,...validCommunity(input),sheetId,owner:{sub:user.sub,email:emailKey(user.email),name:user.name},rules:defaultRules.map(r=>({...r})),strikePolicy:strikePolicy(),createdAt:new Date().toISOString()};
}
export function newInvite(communityId,email,role,now=Date.now()){
 email=emailKey(email);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!['admin','viewer'].includes(role))throw Error('Informe o e-mail e a permissão.');
 const token=randomBytes(32).toString('base64url');
 return {token,event:{type:'invite.create',communityId,hash:digest(token),email,role,expiresAt:now+48*3600000,at:now}};
}
export function access(state,id,user,action='read'){
 const c=state.communities.get(id), member=c?.members[user?.sub];
 if(!member||!permission(member.role,action))return null;
 return {community:c,role:member.role};
}
export function publicCommunity(c,role){
 return {id:c.id,name:c.name,platform:c.platform,rules:c.rules,strikePolicy:strikePolicy(c.strikePolicy),role,createdAt:c.createdAt};
}
export function acceptInvite(state,token,user,now=Date.now()){
 if(!validToken(token))throw Error('Convite inválido ou expirado.');
 const invite=state.invites.get(digest(token));
 if(!invite||invite.status!=='pending'||invite.expiresAt<now||emailKey(user.email)!==invite.email)throw Error('Convite inválido, expirado ou destinado a outra conta.');
 return {type:'invite.accept',communityId:invite.communityId,hash:invite.hash,user:{sub:user.sub,email:emailKey(user.email),name:user.name},at:now};
}
