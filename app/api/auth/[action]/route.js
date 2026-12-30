import {NextResponse} from 'next/server';
import {createHash,randomUUID} from 'node:crypto';
import {shared,configured,appUrl,sign,verify,session,cookieOptions,nonce} from '../../../../lib/server.mjs';
import {validCommunity} from '../../../../lib/tenancy.mjs';
import {provision} from '../../../../lib/provision.mjs';
export const dynamic='force-dynamic';
const oauthCookie='noxvigia_oauth',sessionCookie='noxvigia_session';
const safeReturn=value=>/^\/convite\/[A-Za-z0-9_-]{43}$/.test(value||'')?value:'/';
export async function GET(req,{params}){
 const {action}=await params, query=req.nextUrl.searchParams;
 if(action==='me')return NextResponse.json({mode:shared?'sheets':'demo',configured:!shared||configured(),user:shared?session(req):null},{headers:{'Cache-Control':'no-store'}});
 if(!shared||!configured())return NextResponse.json({error:'Integração não configurada.'},{status:503});
 if(action==='login'||action==='connect'){
  const current=session(req);
  let draft=null;
  if(action==='connect'){
   if(!current)return NextResponse.redirect(appUrl()+'/api/auth/login');
   try{draft={...validCommunity({name:query.get('name'),platform:query.get('platform')}),id:randomUUID(),sub:current.sub};}catch{return NextResponse.redirect(appUrl()+'/?auth=invalid');}
  }
  const state=nonce(),codeVerifier=nonce(),codeChallenge=createHash('sha256').update(codeVerifier).digest('base64url');
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search=new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID,redirect_uri:appUrl()+'/api/auth/callback',response_type:'code',scope:'openid email profile'+(draft?' https://www.googleapis.com/auth/drive.file':''),state,code_challenge:codeChallenge,code_challenge_method:'S256',prompt:draft?'consent':'select_account',...(current?{login_hint:current.email}:{})}).toString();
  const res=NextResponse.redirect(url);res.cookies.set(oauthCookie,sign({kind:'oauth',state,codeVerifier,draft,returnTo:safeReturn(query.get('next')),exp:Date.now()+600000}),{...cookieOptions(),maxAge:600});return res;
 }
 if(action==='callback'){
  const fail=(code='denied')=>{const r=NextResponse.redirect(appUrl()+'/?auth='+code);r.cookies.set(oauthCookie,'',{...cookieOptions(),maxAge:0});return r;};
  try{
   const state=verify(req.cookies.get(oauthCookie)?.value||''),code=query.get('code');
   if(!state||state.kind!=='oauth'||state.state!==query.get('state')||!state.codeVerifier||!code)return fail();
   const tokenRes=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({code,client_id:process.env.GOOGLE_CLIENT_ID,client_secret:process.env.GOOGLE_CLIENT_SECRET,redirect_uri:appUrl()+'/api/auth/callback',grant_type:'authorization_code',code_verifier:state.codeVerifier}),cache:'no-store'});
   if(!tokenRes.ok)return fail();const token=await tokenRes.json();
   const userRes=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+token.access_token},cache:'no-store'});
   if(!userRes.ok)return fail();const profile=await userRes.json();
   if(profile.email_verified!==true||typeof profile.sub!=='string'||typeof profile.email!=='string')return fail();
   const user={sub:profile.sub,email:profile.email.toLowerCase(),name:profile.name||profile.email};
   let target=safeReturn(state.returnTo);
   if(state.draft){
    if(session(req)?.sub!==state.draft.sub||user.sub!==state.draft.sub)return fail('account');
    try{const c=await provision(state.draft,user,token.access_token,state.draft.id);target='/c/'+c.id;}catch{return fail('provision');}
   }
   const res=NextResponse.redirect(appUrl()+target);res.cookies.set(sessionCookie,sign({kind:'session',...user,exp:Date.now()+8*3600000}),{...cookieOptions(),maxAge:28800});res.cookies.set(oauthCookie,'',{...cookieOptions(),maxAge:0});return res;
  }catch{return fail();}
 }
 return NextResponse.json({error:'Não encontrado'},{status:404});
}
export async function POST(req,{params}){
 const {action}=await params;
 if(action!=='logout'||!configured()||req.headers.get('origin')!==appUrl())return NextResponse.json({error:'Operação inválida'},{status:403});
 const res=NextResponse.json({ok:true});res.cookies.set(sessionCookie,'',{...cookieOptions(),maxAge:0});return res;
}
