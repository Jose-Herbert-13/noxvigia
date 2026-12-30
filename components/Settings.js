'use client';
import {useState} from 'react';
import {TriangleAlert} from 'lucide-react';
import {saveDemo} from '../lib/demo.mjs';
import {strikePolicy,validateStrikePolicy} from '../lib/strikes.mjs';

export default function Settings({community,demo,onSaved}){
 const [data,setData]=useState(()=>({...community,strikePolicy:strikePolicy(community.strikePolicy)}));
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const change=(k,v)=>setData(d=>({...d,[k]:v}));
 const setPolicy=(key,value)=>setData(d=>({...d,strikePolicy:{...d.strikePolicy,[key]:value}}));
 async function save(e){
  e.preventDefault();setBusy(true);setError('');
  try{
   const saved={...data,strikePolicy:validateStrikePolicy({...data.strikePolicy,limit:Number(data.strikePolicy.limit)})};
   if(demo)saveDemo(saved);
   else{
    const r=await fetch('/api/communities/'+data.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(saved)});
    if(!r.ok)throw Error((await r.json()).error);
   }
   setData(saved);onSaved(saved);
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 function edit(i,k,v){change('rules',data.rules.map((r,j)=>j===i?{...r,[k]:v}:r));}
 const policy=data.strikePolicy;
 return <form className="settings-form" onSubmit={save}>
  <section className="rule-card">
   <h2>Informações da comunidade</h2>
   <div className="form-grid">
    <label>Nome<input required maxLength={80} value={data.name} onChange={e=>change('name',e.target.value)}/></label>
    <label>Plataforma<input required maxLength={40} value={data.platform} onChange={e=>change('platform',e.target.value)}/></label>
   </div>
  </section>
  <section className="rule-card strike-settings">
   <div className="strike-heading"><span className="stat-icon warn"><TriangleAlert size={21}/></span><div><h2>Política de strikes</h2><p>Defina quantas infrações acumuladas levam ao banimento.</p></div></div>
   <label className="setting-toggle">
    <input type="checkbox" checked={policy.enabled} onChange={e=>setPolicy('enabled',e.target.checked)}/>
    <span><strong>Ativar sistema de strikes</strong><small>Cada infração não revogada vale 1 strike.</small></span>
   </label>
   {policy.enabled&&<>
    <div className="form-grid policy-fields">
     <label>Strikes para banimento<input type="number" required min={1} max={50} step={1} value={policy.limit} onChange={e=>setPolicy('limit',e.target.value)}/></label>
     <label>Ao atingir o limite<select value={policy.action} onChange={e=>setPolicy('action',e.target.value)}><option value="automatic">Registrar banimento automaticamente</option><option value="manual">Sinalizar para revisão</option></select></label>
    </div>
    <div className="strike-example"><div><span>INFRAÇÕES</span><strong>{policy.limit||'—'} strikes</strong></div><span aria-hidden="true">→</span><div><span>RESULTADO</span><strong>{policy.action==='automatic'?'Banimento registrado':'Revisão necessária'}</strong></div></div>
    <p className="setting-note">Revogar uma infração remove seu strike da contagem. Alterações na política não modificam punições anteriores. O sistema não expulsa membros do WhatsApp.</p>
   </>}
  </section>
  <section className="rule-card">
   <h2>Regras da comunidade</h2>
   {data.rules.map((r,i)=><div className="rule-editor" key={r.id}>
     <label>Título<input required maxLength={120} value={r.title} onChange={e=>edit(i,'title',e.target.value)}/></label>
     <label>Descrição<input maxLength={500} value={r.desc} onChange={e=>edit(i,'desc',e.target.value)}/></label>
     <button type="button" className="btn danger" disabled={data.rules.length===1} onClick={()=>change('rules',data.rules.filter(x=>x.id!==r.id))}>Remover</button>
   </div>)}
   <button type="button" className="btn secondary add-rule" disabled={data.rules.length>=30} onClick={()=>change('rules',[...data.rules,{id:crypto.randomUUID(),title:'',desc:''}])}>Adicionar regra</button>
  </section>
  <div className="modal-footer settings-save"><button className="btn primary" disabled={busy}>{busy?'Salvando…':'Salvar configurações'}</button></div>
  {error&&<p className="error">{error}</p>}
 </form>;
}
