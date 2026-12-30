import {validateRecord,today} from './model.mjs';
import {identityKey,memberStrikeIndex,strikeState,strikePolicy} from './strikes.mjs';

export function validateMember(input){
 const name=String(input?.name||'').trim(),phone=String(input?.phone||'').trim();
 if(!name||name.length>100||!/^\d{4,15}$/.test(phone))throw Error('Informe nome e de 4 a 15 dígitos do telefone.');
 return {name,phone};
}
const reasonOf=value=>{const reason=String(value||'').trim();if(!reason||reason.length>500)throw Error('Informe um motivo de até 500 caracteres.');return reason;};
export function prepareEvent(body,{records,rules,policy,actor,makeId,now=new Date().toISOString()}){
 const action=body?.type;
 const target=records.find(r=>r.id===body?.id);
 const member=records.find(r=>r.memberId===body?.memberId);
 const meta={actor,at:now};
 if(action==='create'){
  let raw=body.record;
  if(raw?.memberId){
   const m=records.find(r=>r.memberId===raw.memberId);
   if(!m)throw Error('Membro não encontrado.');
   raw={...raw,name:m.name,phone:m.phone};
  }
  const record=validateRecord(raw,rules);
  const existing=raw.memberId?records.find(r=>r.memberId===raw.memberId):records.find(r=>identityKey(r)===identityKey(record));
  return {type:'create',record:{...record,...(existing?{memberId:existing.memberId}:{}),strikePolicy:strikePolicy(policy),id:makeId(),actor,createdAt:now}};
 }
 if(action==='member-edit'){
  if(!member)throw Error('Membro não encontrado.');
  const next=validateMember(body);
  if(records.some(r=>r.memberId!==member.memberId&&identityKey(r)===identityKey(next)))throw Error('Este identificador já pertence a outro membro. Não é possível mesclar históricos automaticamente.');
  return {type:'member-edit',memberId:member.memberId,...next,...meta};
 }
 if(action==='member-ban'){
  if(!member)throw Error('Membro não encontrado.');
  if(strikeState(memberStrikeIndex(records),member,policy).banned)throw Error('Este membro já possui banimento registrado.');
  return {type:'member-ban',record:{id:makeId(),memberId:member.memberId,name:member.name,phone:member.phone,rule:'',ruleTitle:'Banimento administrativo',level:'Grave',status:'Banimento',kind:'sanction',date:today(),until:'',notes:reasonOf(body.reason),evidence:'',actor,createdAt:now}};
 }
 if(!target||target.status==='Revogada')throw Error('Registro não encontrado ou revogado.');
 if(action==='record-edit'){
  if(target.kind==='sanction')throw Error('O histórico de banimento não pode ser alterado.');
  const status=['Advertência','Suspensão','Banimento'].includes(target.status)?target.status:'Advertência';
  // Existing rules retired from settings remain available for historical corrections.
  const activeRules=rules.some(r=>r.id===target.rule)?rules:[...rules,{id:target.rule,title:target.ruleTitle||target.rule}];
  const record=validateRecord({name:target.name,phone:target.phone,status,rule:body.patch?.rule,level:body.patch?.level,date:body.patch?.date,until:body.patch?.until,notes:body.patch?.notes,evidence:body.patch?.evidence},activeRules);
  const {rule,ruleTitle,level,date,until,notes,evidence}=record;
  return {type:'record-edit',id:target.id,patch:{rule,ruleTitle:rule===target.rule?(target.ruleTitle||ruleTitle):ruleTitle,level,date,until,notes,evidence},...meta};
 }
 if(action==='ban'){
  if(target.kind==='sanction')throw Error('Selecione uma infração.');
  const state=strikeState(memberStrikeIndex(records),target,policy);
  if(!state.reached||state.banned)throw Error('O membro não atingiu o limite ou já possui banimento.');
  return {type:'ban',id:target.id,reason:'Limite de '+state.limit+' strikes atingido.',...meta};
 }
 if(action==='lift-ban'){
  if(target.status!=='Banimento')throw Error('Este banimento não está ativo.');
  return {type:'lift-ban',id:target.id,reason:reasonOf(body.reason),...meta};
 }
 if(action==='revoke')return {type:'revoke',id:target.id,reason:reasonOf(body.reason),...meta};
 throw Error('Operação inválida.');
}
