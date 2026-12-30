// Each non-revoked infraction counts as one strike, independent of severity.
// Policy is a snapshot on new events; historical decisions are not recalculated by settings edits.
export const defaultStrikePolicy = Object.freeze({enabled:false,limit:2,action:'automatic'});

export function validateStrikePolicy(input=defaultStrikePolicy){
  if(!input || typeof input.enabled!=='boolean' || !Number.isInteger(input.limit) || input.limit<1 || input.limit>50 || !['manual','automatic'].includes(input.action)){
    throw new Error('Informe um limite inteiro de 1 a 50 strikes e uma ação válida.');
  }
  return {enabled:input.enabled,limit:input.limit,action:input.action};
}
export function strikePolicy(value){
  try{return validateStrikePolicy(value??defaultStrikePolicy);}catch{return {...defaultStrikePolicy};}
}

export function identityKey(member){
  const phone=String(member?.phone||'').replace(/\D/g,'');
  const name=String(member?.name||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
  if(phone.length>=8&&phone.length<=15)return 'phone:'+phone;
  if(phone.length>=4&&phone.length<=7&&name)return 'partial:'+phone+':'+name;
  return null;
}
export function memberKey(member){
  return member?.memberId?'member:'+member.memberId:identityKey(member);
}
export function resolveMember(records,member){
  if(member?.memberId)return member;
  const key=identityKey(member);
  return records.find(r=>key&&identityKey(r)===key)||member;
}
export function memberStrikeIndex(records){
  const index=new Map();
  for(const record of records){
    const key=memberKey(record);
    if(!key||record.status==='Revogada')continue;
    const value=index.get(key)||{count:0,banned:false};
    if(record.kind!=='sanction')value.count++;
    if(record.status==='Banimento')value.banned=true;
    index.set(key,value);
  }
  return index;
}
export function strikeCount(records,member){
  return memberStrikeIndex(records).get(memberKey(resolveMember(records,member)))?.count||0;
}
export function strikeState(index,member,policy){
  const p=strikePolicy(policy),value=index.get(memberKey(member))||{count:0,banned:false};
  return {...value,limit:p.limit,reached:p.enabled&&value.count>=p.limit};
}
export function previewStrike(records,member,policy){
  const p=strikePolicy(policy);
  const index=records instanceof Map?records:memberStrikeIndex(records);
  const current=index.get(memberKey(records instanceof Map?member:resolveMember(records,member)))||{count:0,banned:false};
  const previous=current.count,count=previous+1,alreadyBanned=current.banned;
  return {previous,count,limit:p.limit,alreadyBanned,reached:p.enabled&&count>=p.limit,automatic:p.enabled&&p.action==='automatic'&&count>=p.limit&&!alreadyBanned};
}
export function applyStrikePolicy(record,priorRecords){
  // Never trust a caller's derived metadata; this projection is recomputed in append order.
  const policy=strikePolicy(record.strikePolicy);
  if(!policy.enabled)return {...record};
  const {count,limit,reached,automatic}=previewStrike(priorRecords,record,policy);
  return {
    ...record,
    strikeCountAtRegistration:count,
    strikeLimitAtRegistration:limit,
    strikeLimitReached:reached,
    requestedStatus:record.status,
    automaticBan:automatic&&record.status!=='Banimento',
    ...(automatic?{status:'Banimento',until:''}:{})
  };
}
