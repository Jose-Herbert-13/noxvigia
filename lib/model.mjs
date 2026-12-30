import {applyStrikePolicy,memberKey,identityKey} from './strikes.mjs';
import { community, rules } from '../config/community.mjs';
export { rules };
export const statuses = ['Advertência', 'Suspensão', 'Banimento', 'Revogada'];
export const levels = ['Leve', 'Moderada', 'Grave'];
export const normalized = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const formatDate = s => s ? new Date(s + 'T12:00:00').toLocaleDateString('pt-BR') : '—';
export const today = () => new Intl.DateTimeFormat('sv-SE', {
  timeZone: community.timezone
}).format(new Date());
export function effectiveStatus(record, day = today()) {
  return record.status === 'Suspensão' && record.until && record.until < day ? 'Encerrada' : record.status;
}
export function validDate(s) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
}
export function validateRecord(raw, activeRules = rules) {
  if (!raw || typeof raw !== 'object') throw Error('Registro inválido.');
  const record = Object.fromEntries(['name', 'phone', 'rule', 'level', 'status', 'date', 'until', 'notes', 'evidence'].map(k => [k, String(raw[k] ?? '').trim()]));
  if (!record.name || record.name.length > 100 || !/^\d{4,15}$/.test(record.phone)) throw Error('Informe um nome e de 4 a 15 dígitos do telefone.');
  if (!activeRules.some(r => r.id === record.rule) || !levels.includes(record.level) || !statuses.slice(0, 3).includes(record.status) || !validDate(record.date)) throw Error('Confira regra, gravidade, punição e data.');
  if (record.status === 'Suspensão' && (!validDate(record.until) || record.until < record.date)) throw Error('Informe uma data final válida para a suspensão.');
  if (record.status !== 'Suspensão') record.until = '';
  record.ruleTitle = activeRules.find(r => r.id === record.rule).title;
  if (record.notes.length > 2000 || record.evidence.length > 500) throw Error('Texto muito longo.');
  if (record.evidence && !/^https?:\/\/[^\s]+$/i.test(record.evidence)) throw Error('A evidência deve ser um link HTTP ou HTTPS.');
  return record;
}
export function reduceEvents(events) {
  const items=new Map(), index=new Map(), profiles=new Map(), identities=new Map();
  function adjust(record,countDelta,banDelta){
    const key=memberKey(record);if(!key)return;
    const value=index.get(key)||{count:0,banCount:0,banned:false};
    const count=Math.max(0,value.count+countDelta),banCount=Math.max(0,value.banCount+banDelta);
    index.set(key,{count,banCount,banned:banCount>0});
  }
  function addRecord(raw,sanction=false){
    if(!raw?.id||items.has(raw.id))return;
    const identity=identityKey(raw),memberId=profiles.has(raw.memberId)?raw.memberId:identities.get(identity)||raw.id;
    if(!profiles.has(memberId)){
      profiles.set(memberId,{name:raw.name,phone:raw.phone});
      if(identity)identities.set(identity,memberId);
    }
    const profile=profiles.get(memberId);
    const input={...raw,...profile,memberId};
    if(sanction&&index.get(memberKey(input))?.banned)return;
    const record=sanction?{...input,kind:'sanction'}:applyStrikePolicy(input,index);
    items.set(record.id,record);
    if(record.status!=='Revogada')adjust(record,sanction?0:1,record.status==='Banimento'?1:0);
  }
  for(const event of events){
    if(event.type==='create')addRecord(event.record);
    if(event.type==='member-ban')addRecord(event.record,true);
    if(event.type==='member-edit'){
      const profile=profiles.get(event.memberId);
      if(profile){
        const next={name:event.name,phone:event.phone},oldKey=identityKey(profile),newKey=identityKey(next);
        const other=identities.get(newKey);
        if(newKey&&(!other||other===event.memberId)){
          if(identities.get(oldKey)===event.memberId)identities.delete(oldKey);
          identities.set(newKey,event.memberId);
          profiles.set(event.memberId,{...next,memberEditedBy:event.actor,memberEditedAt:event.at});
          for(const [id,r] of items)if(r.memberId===event.memberId)items.set(id,{...r,...profiles.get(event.memberId)});
        }
      }
    }
    const existing=items.get(event.id);
    if(event.type==='record-edit'&&existing&&existing.kind!=='sanction'&&existing.status!=='Revogada'){
      const {rule,ruleTitle,level,date,until,notes,evidence}=event.patch;
      items.set(event.id,{...existing,rule,ruleTitle,level,date,until:existing.status==='Suspensão'?until:'',notes,evidence,editedBy:event.actor,editedAt:event.at});
    }
    if(event.type==='ban'&&existing&&existing.status!=='Revogada'&&existing.status!=='Banimento'&&!index.get(memberKey(existing))?.banned){
      items.set(event.id,{...existing,requestedStatus:existing.requestedStatus||existing.status,status:'Banimento',until:'',banActor:event.actor,banAt:event.at,banReason:event.reason});
      adjust(existing,0,1);
    }
    if(event.type==='lift-ban'&&existing&&existing.status==='Banimento'){
      adjust(existing,0,-1);
      items.set(event.id,{...existing,status:'Banimento revogado',banLiftedBy:event.actor,banLiftedAt:event.at,banLiftReason:event.reason});
    }
    if(event.type==='revoke'&&existing&&existing.status!=='Revogada'){
      adjust(existing,existing.kind==='sanction'?0:-1,existing.status==='Banimento'?-1:0);
      items.set(event.id,{...existing,status:'Revogada',revokedBy:event.actor,revokedAt:event.at,revocationReason:event.reason});
    }
  }
  return [...items.values()].reverse();
}
const seed = [['Lucas M.', '1042', '03', 'Moderada', 'Advertência', -1, null, 'Envio repetitivo de divulgação.'], ['Mariana R.', '7831', '01', 'Grave', 'Banimento', -2, null, 'Reincidência em ofensas.'], ['Rafael S.', '6098', '02', 'Moderada', 'Suspensão', -3, 7, 'Conteúdo fora das regras.'], ['Beatriz A.', '3210', '05', 'Leve', 'Advertência', -5, null, 'Uso inadequado do grupo.'], ['Gabriel N.', '9264', '04', 'Grave', 'Banimento', -7, null, 'Compartilhamento não autorizado de informações.'], ['Camila P.', '5728', '03', 'Leve', 'Advertência', -9, null, 'Divulgação não autorizada.']];
function relativeDay(offset) {
  const d = new Date(today() + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
export const demoEvents = seed.slice().reverse().map((s, i) => {
  const rule = rules.find(r => r.id === s[2]) || rules[i % rules.length];
  return {
    type: 'create',
    record: {
      id: 'DEMO-' + (seed.length - i),
      name: s[0],
      phone: s[1],
      rule: rule.id,
      ruleTitle: rule.title,
      level: s[3],
      status: s[4],
      date: relativeDay(s[5]),
      until: s[6] === null ? '' : relativeDay(s[6]),
      notes: s[7],
      evidence: '',
      actor: 'Admin demo'
    }
  };
});
