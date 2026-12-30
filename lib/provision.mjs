import {serviceAccount} from './server.mjs';
import {newCommunity,validCommunity} from './tenancy.mjs';
import {appendRegistry,readRegistry} from './registry.mjs';
// User token is retained only in this callback. The sheet remains owned by the user.
export async function provision(input,user,token,id,deps={}){
 input=validCommunity(input);
 const read=deps.read||readRegistry, append=deps.append||appendRegistry, requestFetch=deps.fetcher||fetch, account=deps.account||serviceAccount;
 const existing=(await read()).communities.get(id);
 if(existing){
  if(existing.owner.sub!==user.sub)throw Error('Identificador inválido.');
  return existing;
 }
 async function request(url,method,body){
  const response=await requestFetch(url,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
  if(!response.ok)throw Error('Google recusou a criação ou o compartilhamento da planilha.');
  return response.json();
 }
 const sheet=await request('https://sheets.googleapis.com/v4/spreadsheets','POST',{properties:{title:'Noxvigia — '+input.name},sheets:[{properties:{title:'Eventos'}}]});
 await request('https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(sheet.spreadsheetId)+'/permissions?sendNotificationEmail=false','POST',{type:'user',role:'writer',emailAddress:account().email});
 const c=newCommunity(input,user,sheet.spreadsheetId,id);
 await append({type:'community.create',community:c});
 return c;
}
