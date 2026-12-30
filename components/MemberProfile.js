'use client';
import {useState} from 'react';
import {X,UserRound,Plus,Pencil,UserX,ShieldCheck,ChevronRight} from 'lucide-react';
import {formatDate,effectiveStatus} from '../lib/model.mjs';

export default function MemberProfile({member,history,state,policy,canWrite,onClose,onAction,onNew,onRecord}){
 const [mode,setMode]=useState(''),[name,setName]=useState(member.name),[phone,setPhone]=useState(member.phone),[reason,setReason]=useState(''),[target,setTarget]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const bans=history.filter(r=>r.status==='Banimento');
 function start(next,record){setMode(next);setTarget(record?.id);setError('');setReason('');setName(member.name);setPhone(member.phone);}
 async function submit(e){
  e.preventDefault();setBusy(true);setError('');
  try{
   if(mode==='edit')await onAction({type:'member-edit',memberId:member.memberId,name,phone},'Dados do membro atualizados.');
   if(mode==='ban')await onAction({type:'member-ban',memberId:member.memberId,reason},'Banimento administrativo registrado.');
   if(mode==='lift')await onAction({type:'lift-ban',id:target,reason},'Banimento revogado, strikes preservados.');
   setMode('');
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
  <section className="modal member-profile" role="dialog" aria-modal="true" aria-label="Ficha do membro">
   <header><div><h2>Ficha do membro</h2><p>Identificação, strikes e histórico de moderação.</p></div><button className="icon-btn" aria-label="Fechar" disabled={busy} onClick={onClose}><X/></button></header>
   <div className="form-body">
    <div className="detail-person"><div className="avatar"><UserRound size={25}/></div><div><h3>{member.name}</h3><p>Telefone: {member.phone}</p>{member.memberEditedBy&&<p>Identificação atualizada por {member.memberEditedBy}</p>}</div><span className={'pill '+(state.banned?'ban':state.reached?'warn':'neutral')}>{state.banned?'Banido':state.reached?'No limite':'Sem banimento'}</span></div>
    <div className="member-summary"><div><small>Infrações registradas</small><strong>{history.filter(r=>r.kind!=='sanction').length}</strong></div><div><small>Strikes atuais</small><strong>{state.count}{policy.enabled?'/'+policy.limit:''}</strong></div><div><small>Banimentos ativos</small><strong>{bans.length}</strong></div></div>
    {canWrite&&<div className="member-actions">
     <button className="btn primary" onClick={()=>onNew(member)} disabled={busy}><Plus size={17}/> Nova infração</button>
     <button className="btn secondary" onClick={()=>start('edit')} disabled={busy}><Pencil size={16}/> Editar membro</button>
     {!state.banned&&<button className="btn danger" onClick={()=>start('ban')} disabled={busy}><UserX size={17}/> Banir membro</button>}
    </div>}
    {state.banned&&<div className="member-ban-list"><h3>Banimentos ativos</h3>{bans.map(r=><div className="ban-row" key={r.id}><div><b>{r.banReason||r.notes||r.ruleTitle||'Banimento registrado'}</b><small>{formatDate(r.date)}</small></div>{canWrite&&<button className="btn secondary" onClick={()=>start('lift',r)} disabled={busy}><ShieldCheck size={15}/> Revogar</button>}</div>)}</div>}
    {mode&&<form className="member-action-form" onSubmit={submit}>
     <h3>{mode==='edit'?'Editar identificação':mode==='ban'?'Registrar banimento administrativo':'Revogar banimento'}</h3>
     {mode==='edit'?<div className="form-grid"><label>Nome ou apelido<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label><label>Telefone<input required inputMode="numeric" maxLength={15} value={phone} onChange={e=>setPhone(e.target.value.replace(/\D/g,''))}/></label></div>:<label>Motivo<textarea required maxLength={500} rows={3} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Descreva o motivo da decisão."/></label>}
     {mode==='edit'?<p className="setting-note">A identificação será atualizada em todo o histórico, sem perder strikes ou punições.</p>:<p className="setting-note">{mode==='ban'?'O banimento será registrado sem criar uma infração ou strike adicional. Remova o membro no grupo externo manualmente.':'O banimento ficará encerrado; as infrações e strikes permanecem no histórico.'}</p>}
     <div className="member-actions"><button type="button" className="btn secondary" onClick={()=>setMode('')} disabled={busy}>Cancelar</button><button className={mode==='ban'?'btn danger':'btn primary'} disabled={busy}>{busy?'Salvando…':mode==='edit'?'Salvar dados':mode==='ban'?'Confirmar banimento':'Confirmar revogação'}</button></div>
    </form>}
    {error&&<p className="error">{error}</p>}
    <h3 className="member-history-title">Histórico completo</h3>
    <div className="member-history">{history.map(r=><button key={r.id} className="history-entry" onClick={()=>onRecord(r.id)}><span><b>{r.ruleTitle||'Infração'}</b><small>{formatDate(r.date)} · {r.kind==='sanction'?'Ação administrativa':r.level}</small></span><span className={'pill '+(r.status==='Banimento'?'ban':r.status==='Advertência'?'warn':r.status==='Suspensão'?'suspend':'neutral')}>{effectiveStatus(r)}</span><ChevronRight size={16}/></button>)}</div>
   </div>
   <div className="modal-footer"><button className="btn secondary" disabled={busy} onClick={onClose}>Fechar</button></div>
  </section>
 </div>;
}
