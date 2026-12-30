import {NextResponse} from 'next/server';
import {shared,configured,session,appUrl} from './server.mjs';
import {readRegistry} from './registry.mjs';
import {access} from './tenancy.mjs';
export const json=(body,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
export function guard(req,write=false){
 if(!shared||!configured())return {response:json({error:'Integração não configurada.'},503)};
 const user=session(req);
 if(!user)return {response:json({error:'Entre com Google.'},401)};
 if(write&&req.headers.get('origin')!==appUrl())return {response:json({error:'Acesso negado.'},403)};
 return {user};
}
export async function tenantGuard(req,id,action='read'){
 const result=guard(req,req.method!=='GET');if(result.response)return result;
 const state=await readRegistry(),ctx=access(state,id,result.user,action);
 if(!ctx)return {response:json({error:'Comunidade não encontrada ou acesso negado.'},404)};
 return {...result,...ctx,state};
}
