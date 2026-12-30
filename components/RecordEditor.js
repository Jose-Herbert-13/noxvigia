'use client';
import {useState} from 'react';
import {X} from 'lucide-react';
import {levels} from '../lib/model.mjs';
export default function RecordEditor({record,rules,onSave,onClose}){
 const [form,setForm]=useState({rule:record.rule,level:record.level,date:record.date,until:record.until||'',notes:record.notes||'',evidence:record.evidence||''}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const options=rules.some(r=>r.id===record.rule)?rules:[...rules,{id:record.rule,title:record.ruleTitle||record.rule}];
 const set=(k,v)=>setForm(f=>({...f,[k]:v}));
 async function save(e){e.preventDefault();setBusy(true);setError('');try{await onSave({type:'record-edit',id:record.id,patch:form},'Infração corrigida.');onClose();}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <div className="overlay"><section className="modal" role="dialog" aria-modal="true" aria-label="Editar infração"><header><div><h2>Editar infração</h2><p>{record.name} · correção do registro existente</p></div><button className="icon-btn" onClick={onClose} disabled={busy} aria-label="Fechar"><X/></button></header><form onSubmit={save}><div className="form-body form-grid">
 <label className="full">Regra<select value={form.rule} onChange={e=>set('rule',e.target.value)}>{options.map(r=><option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
 <label>Gravidade<select value={form.level} onChange={e=>set('level',e.target.value)}>{levels.map(x=><option key={x}>{x}</option>)}</select></label>
 <label>Data<input required type="date" value={form.date} onChange={e=>set('date',e.target.value)}/></label>
 {record.status==='Suspensão'&&<label>Suspensão até<input required type="date" min={form.date} value={form.until} onChange={e=>set('until',e.target.value)}/></label>}
 <label className="full">Observações<textarea maxLength={2000} rows={4} value={form.notes} onChange={e=>set('notes',e.target.value)}/></label>
 <label className="full">Link de evidência<input type="url" maxLength={500} value={form.evidence} onChange={e=>set('evidence',e.target.value)}/></label>
 <p className="setting-note full">A correção mantém a punição, os strikes e o histórico de auditoria. Para encerrar punições, use as ações de revogação.</p>
 {error&&<p className="error full">{error}</p>}
 </div><div className="modal-footer"><button type="button" className="btn secondary" disabled={busy} onClick={onClose}>Cancelar</button><button className="btn primary" disabled={busy}>{busy?'Salvando…':'Salvar correção'}</button></div></form></section></div>;
}
