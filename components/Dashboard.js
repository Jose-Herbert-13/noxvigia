'use client';

import { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, LayoutDashboard, ClipboardList, UserX, Clock, TriangleAlert, BookOpen, Search, Plus, ChevronRight, Menu, X, ArrowUpRight, Users, CheckCircle2, RefreshCw, LogOut, Filter, Eye, Settings2 } from 'lucide-react';
import {getDemo,demoKey} from '../lib/demo.mjs';
import Team from './Team';
import MemberProfile from './MemberProfile';
import MemberList from './MemberList';
import RecordEditor from './RecordEditor';
import {prepareEvent} from '../lib/actions.mjs';
import {strikePolicy,memberKey,memberStrikeIndex,strikeState,previewStrike} from '../lib/strikes.mjs';
import Settings from './Settings';
import { rules as defaultRules, levels, statuses, normalized, formatDate, today, effectiveStatus, validateRecord, reduceEvents, demoEvents } from '../lib/model.mjs';
const baseLinks = [['Visão geral', LayoutDashboard, 'all'], ['Infrações', ClipboardList, 'all'], ['Membros', Users, 'members'], ['Advertências', TriangleAlert, 'Advertência'], ['Suspensões', Clock, 'Suspensão'], ['Banimentos', UserX, 'Banimento'], ['Regras', BookOpen, 'rules']];
const blank = () => ({
  name: '',
  phone: '',
  rule: '',
  level: 'Moderada',
  status: 'Advertência',
  date: today(),
  until: '',
  notes: '',
  evidence: ''
});
const initials = s => s.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase();
const statusClass = s => ({
  'Advertência': 'warn',
  'Suspensão': 'suspend',
  'Banimento': 'ban',
  'Revogada': 'neutral',
  'Banimento revogado':'neutral',
  'Encerrada': 'neutral'
})[s] || 'neutral';
export default function Dashboard({id}) {
  const [auth, setAuth] = useState(null),
    [community,setCommunity] = useState(null),
    [events, setEvents] = useState([]),
    [remote, setRemote] = useState([]),
    [section, setSection] = useState('Visão geral'),
    [search, setSearch] = useState(''),
    [severity, setSeverity] = useState('Todas'),
    [status, setStatus] = useState('Todas'),
    [form, setForm] = useState(null),
    [detail, setDetail] = useState(null),
    [memberId,setMemberId]=useState(null),
    [recordEdit,setRecordEdit]=useState(false),
    [revoke, setRevoke] = useState(false),
    [reason, setReason] = useState(''),
    [error, setError] = useState(''),
    [toast, setToast] = useState(''),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false);
  const demo = auth?.mode === 'demo';
  const role=community?.role, canWrite=role==='owner'||role==='admin';
  const rules=community?.rules||defaultRules;
  const policy=strikePolicy(community?.strikePolicy);
  const strikeLinks=policy.enabled?[...baseLinks,['Limite de strikes',TriangleAlert,'strike-review']]:baseLinks;
  const links=role==='owner'?[...strikeLinks,['Equipe',Users,'team'],['Configurações',Settings2,'settings']]:strikeLinks;
  const recordsUrl='/api/communities/'+encodeURIComponent(id)+'/records';
  const records = useMemo(() => demo ? reduceEvents(events) : remote, [demo, events, remote]);
  const memberIndex=useMemo(()=>memberStrikeIndex(records),[records]);
  const stateOf=r=>strikeState(memberIndex,r,policy);
  const pending=policy.enabled?[...memberIndex.values()].filter(v=>v.count>=policy.limit&&!v.banned).length:0;
  const draftStrike=form&&policy.enabled&&memberKey(form)?previewStrike(records,form,policy):null;
  async function refresh() {
    const [meta,res]=await Promise.all([
      fetch('/api/communities/'+encodeURIComponent(id),{cache:'no-store'}),
      fetch(recordsUrl,{cache:'no-store'})
    ]);
    const [data,recordData]=await Promise.all([meta.json(),res.json()]);
    if(!meta.ok||!res.ok){
      if([401,403,404].includes(meta.status)||[401,403,404].includes(res.status)){setCommunity(null);setRemote([]);}
      throw Error(data.error||recordData.error||'Falha ao atualizar.');
    }
    setCommunity(data.community);
    setRemote(recordData.records);
  }
  useEffect(() => {
    fetch('/api/auth/me').then(r=>r.json()).then(async a=>{
      setAuth(a);
      if(a.mode==='demo'){
        const c=getDemo(id);if(!c)throw Error('Comunidade não encontrada neste navegador.');
        setCommunity(c);
        try{const stored=localStorage.getItem(demoKey(id));setEvents(stored?JSON.parse(stored):id==='demo'?demoEvents:[]);}catch{setEvents(id==='demo'?demoEvents:[]);}
      }else if(a.user){
        await refresh();
      }
    }).catch(e=>setError(e.message));
  },[id]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(()=>{if(!policy.enabled&&section==='Limite de strikes')setSection('Visão geral');},[policy.enabled,section]);
  const active = links.find(l => l[0] === section)?.[2] || 'all';
  const filtered = records.filter(r => {
    const actual = effectiveStatus(r);
    return (active === 'all' || active === actual || (active==='strike-review' && r.kind!=='sanction' && actual!=='Revogada' && stateOf(r).reached && !stateOf(r).banned)) && (status === 'Todas' || status === actual) && (severity === 'Todas' || severity === r.level) && normalized(r.name + ' ' + r.phone + ' ' + r.notes + ' ' + (r.ruleTitle || rules.find(x => x.id === r.rule)?.title)).includes(normalized(search));
  });
  const counts = {
    total: records.length,
    warning: records.filter(r => effectiveStatus(r) === 'Advertência').length,
    suspended: records.filter(r => effectiveStatus(r) === 'Suspensão').length,
    banned: records.filter(r => effectiveStatus(r) === 'Banimento').length
  };
  function navigate(s) {
    setSection(s);
    setSearch('');
    setStatus('Todas');
    setSeverity('Todas');
    setMenu(false);
  }
  async function send(event) {
    if (demo) {
      const prepared=prepareEvent(event,{records,rules,policy,actor:'Admin demo',makeId:()=>crypto.randomUUID()});
      const next=[...events,prepared];
      localStorage.setItem(demoKey(id),JSON.stringify(next));
      setEvents(next);
    } else {
      const r = await fetch(recordsUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(event)
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      await refresh();
    }
  }
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await send({
        type: 'create',
        record: {...validateRecord(form,rules),...(form.memberId?{memberId:form.memberId}:{})}
      });
      setForm(null);
      setToast(draftStrike?.automatic?'Infração registrada. Banimento previsto pela política de strikes.':'Infração registrada com sucesso.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function cancelPenalty(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await send({
        type: 'revoke',
        id: detail,
        reason: reason.trim()
      });
      setRevoke(false);
      setReason('');
      setDetail(null);
      setToast('Punição revogada. O histórico foi preservado.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const selected = records.find(r => r.id === detail);
  const member=records.find(r=>r.memberId===memberId);
  const memberHistory=member?records.filter(r=>r.memberId===memberId):[];
  function openMember(id){setMemberId(id);setDetail(null);setRecordEdit(false);setRevoke(false);setReason('');setError('');}
  function openRecord(id){setMemberId(null);setDetail(id);setRecordEdit(false);setRevoke(false);setReason('');setError('');}
  function newForMember(m){setMemberId(null);setForm({...blank(),memberId:m.memberId,name:m.name,phone:m.phone});setError('');}
  async function memberAction(event,message){await send(event);setToast(message);}

  const selectedStrike=selected?stateOf(selected):null;
  async function banAtLimit(){
    if(!selected||!selectedStrike?.reached||selectedStrike.banned||busy)return;
    if(!window.confirm('Registrar banimento para este membro sem adicionar um novo strike?'))return;
    setBusy(true);setError('');
    try{await send({type:'ban',id:selected.id});setToast('Banimento registrado.');}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  const change = (k, v) => setForm(f => ({
    ...f,
    [k]: v
  }));
  if (!auth) return <main className="login"><ShieldCheck size={48} /><h1>Noxvigia</h1><p>{error || 'Carregando painel…'}</p></main>;
  if (!demo && !auth.user) return <main className="login"><div className="login-card"><span className="brandmark"><ShieldCheck /></span><h1>Bem-vindo ao Noxvigia</h1><p>Painel privado de administração da comunidade.</p>{!auth.configured ? <p className="error">Configuração incompleta. Confira as variáveis de ambiente do servidor e o guia de instalação.</p> : <a className="btn primary" href="/api/auth/login">Entrar com Google <ArrowUpRight size={17} /></a>}{typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('auth') && <p className="error">Acesso não autorizado ou autenticação cancelada.</p>}</div></main>;
  if(!community)return <main className="login"><div className="login-card"><ShieldCheck size={40}/><h1>Comunidade privada</h1><p>{error||'Carregando…'}</p><a href="/">Voltar às comunidades</a></div></main>;
  return <div className="shell">
  {menu && <div className="mobile-scrim" onClick={() => setMenu(false)} />}
  <aside className={'sidebar ' + (menu ? 'open' : '')}>
    <a className="brand" href="/"><span className="brandmark"><ShieldCheck size={25} /></span><span><strong>noxvigia<span>.</span></strong><small>Gestão de comunidade</small></span></a>
    <div className="community"><div className="community-icon"><Users size={18} /></div><div><b>{community.name}</b><small>{community.platform}</small></div></div>
    <p className="nav-label">GERENCIAMENTO</p>
    <nav>{links.map(([s, Icon]) => <button key={s} className={section === s ? 'nav active' : 'nav'} onClick={() => navigate(s)}><Icon size={18} /><span>{s}</span>{s === 'Banimentos' && <span className="nav-count">{counts.banned}</span>}{s==='Limite de strikes'&&pending>0&&<span className="nav-count">{pending}</span>}</button>)}</nav>
    <div className="side-bottom"><div className="privacy"><ShieldCheck size={18} /><div><b>Área privada</b><small>Somente pessoas autorizadas</small></div></div><div className="user"><div className="avatar admin">{initials(auth.user?.name || 'Admin Demo')}</div><div><b>{auth.user?.name || 'Administrador'}</b><small>{demo ? 'Modo demonstração' : ({owner:'Proprietário',admin:'Administrador',viewer:'Consultor'})[role]}</small></div>{!demo && <button title="Sair" className="icon-btn" onClick={async () => {
            await fetch('/api/auth/logout', {
              method: 'POST'
            });
            location.reload();
          }}><LogOut size={18} /></button>}</div></div>
  </aside>
  <main className="main">
   <header className="topbar"><button className="icon-btn mobile-menu" onClick={() => setMenu(true)} aria-label="Abrir menu"><Menu size={23} /></button><div className="breadcrumbs">Comunidade <ChevronRight size={14} /> <b>{section}</b></div><span className="mode"><span />{demo ? 'Demonstração local' : 'Google Planilhas'}</span></header>
   <div className="content">
   <div className="page-head"><div><h1>{section === 'Visão geral' ? 'Visão geral' : section}</h1><p>{section === 'Equipe' ? 'Gerencie quem pode acessar esta comunidade.' : section === 'Configurações' ? 'Personalize o espaço e as regras.' : section === 'Membros' ? 'Consulte e gerencie a ficha individual de cada membro.' : section === 'Regras' ? 'Consulte as normas utilizadas nos registros.' : 'Acompanhe os registros e mantenha sua comunidade organizada.'}</p></div>{canWrite && !['Regras','Equipe','Configurações'].includes(section) && <button className="btn primary" onClick={() => {
            setError('');
            setForm(blank());
          }}><Plus size={19} /> Nova infração</button>}</div>
   {demo && <div className="demo-banner"><span><ShieldCheck size={17} /> <b>Modo demonstração:</b> dados fictícios salvos apenas neste navegador.</span></div>}
   {error && !form && !detail && <div className="error">{error}</div>}
   {section === 'Visão geral' && <><div className="stats">{[['Total de registros', counts.total, ClipboardList, 'all', 'Histórico completo', 'Infrações'], ['Advertências', counts.warning, TriangleAlert, 'warn', 'Registros ativos', 'Advertências'], ['Suspensões ativas', counts.suspended, Clock, 'suspend', 'Acesso temporário', 'Suspensões'], ['Banimentos', counts.banned, UserX, 'ban', 'Medidas registradas', 'Banimentos']].map(([label, n, Icon, c, caption, nav]) => <button className="stat" key={label} onClick={() => navigate(nav)}><div className="stat-top"><span className={'stat-icon ' + c}><Icon size={20} /></span><ArrowUpRight size={16} className="arrow" /></div><span className="stat-label">{label}</span><strong>{n}</strong><small>{caption}</small></button>)}</div></>}
   {policy.enabled&&section==='Visão geral'&&<div className={'strike-overview '+(pending?'attention':'')}><TriangleAlert size={19}/><div><strong>{pending?pending+' membro(s) aguardando revisão':'Política de strikes ativa'}</strong><small>{pending?'Atingiram '+policy.limit+' strikes e ainda não têm banimento registrado.':'Cada infração vale 1 strike · limite de '+policy.limit+'.'}</small></div><button className="btn secondary" onClick={()=>navigate('Limite de strikes')}>Ver pendências</button></div>}
   {section==='Membros'?<MemberList records={records} stateOf={stateOf} policy={policy} onOpen={openMember}/>:section==='Equipe' ? <Team id={id} demo={demo}/> : section==='Configurações' ? <Settings community={community} demo={demo} onSaved={c=>{setCommunity(c);setToast('Configurações salvas.')}}/> : section === 'Regras' ? <div className="rules-grid">{rules.map(r => <article key={r.id} className="rule-card"><span>{r.id.length<=4 ? "REGRA "+r.id : "REGRA PERSONALIZADA"}</span><h3>{r.title}</h3><p>{r.desc}</p></article>)}</div> : <section className="table-card"><div className="table-head"><div><h2>{section === 'Visão geral' ? 'Registros recentes' : section}</h2><p>Consulte o histórico de ações da moderação.</p></div><button className="icon-btn refresh" title="Atualizar" onClick={async () => {
              if (!demo) try {
                await refresh();
                setToast('Registros atualizados.');
              } catch (e) {
                setError(e.message);
              } else setToast('Registros locais atualizados.');
            }}><RefreshCw size={18} /></button></div>
   <div className="toolbar"><div className="search"><Search size={18} /><input placeholder="Pesquisar membro, telefone ou regra..." value={search} onChange={e => setSearch(e.target.value)} />{search && <button className="icon-btn" onClick={() => setSearch('')} aria-label="Limpar pesquisa"><X size={15} /></button>}</div><div className="filters"><Filter size={16} /><select aria-label="Gravidade" value={severity} onChange={e => setSeverity(e.target.value)}><option value="Todas">Gravidade</option>{levels.map(x => <option key={x}>{x}</option>)}</select>{active === 'all' && <select aria-label="Situação" value={status} onChange={e => setStatus(e.target.value)}><option value="Todas">Situação</option>{[...statuses, 'Encerrada','Banimento revogado'].map(x => <option key={x}>{x}</option>)}</select>}</div></div>
   <div className="table-scroll"><table><thead><tr><th>Membro</th><th>Infração</th><th>Gravidade</th><th>Situação</th>{policy.enabled&&<th>Strikes</th>}<th>Data</th><th><span className="sr-only">Ações</span></th></tr></thead><tbody>{filtered.map(r => <tr key={r.id} onClick={() => {
                  openRecord(r.id);
                }}><td><button className="member member-trigger" onClick={e=>{e.stopPropagation();openMember(r.memberId)}} aria-label={'Abrir ficha de '+r.name}><span className="avatar">{initials(r.name)}</span><span><b>{r.name}</b><small>Final {r.phone.slice(-4)}</small></span></button></td><td><b className="rule-title">{r.ruleTitle || rules.find(x => x.id === r.rule)?.title || 'Regra ' + r.rule}</b>{r.rule&&r.rule.length<=4&&<small className="rule-id">Regra {r.rule}</small>}</td><td><span className={'level ' + normalized(r.level)}><i />{r.level}</span></td><td><span className={'pill ' + statusClass(effectiveStatus(r))}>{effectiveStatus(r)}</span></td>{policy.enabled&&<td><span className={'strike-chip '+(stateOf(r).reached?'reached':'')}>{stateOf(r).count}/{policy.limit}</span></td>}<td className="date">{formatDate(r.date)}</td><td><button className="icon-btn" title="Ver detalhes" aria-label={'Ver detalhes de ' + r.name}><Eye size={18} /></button></td></tr>)}</tbody></table>{!filtered.length && <div className="empty"><Search size={32} /><h3>Nenhum registro encontrado</h3><p>{active==='strike-review'?'Nenhum membro no limite sem banimento registrado.':'Tente ajustar os filtros.'}</p></div>}</div><div className="table-footer">{filtered.length} de {records.length} registros <span>{demo ? 'Armazenamento local' : 'Armazenamento compartilhado'}</span></div></section>}
   <footer>Noxvigia · Gestão de comunidade</footer></div>
  </main>
  {form && <div className="overlay" onMouseDown={e => {
      if (e.target === e.currentTarget && !busy) setForm(null);
    }}><section className="modal"><header><div><h2>Nova infração</h2><p>Registre a ocorrência e a medida aplicada.</p></div><button className="icon-btn" aria-label="Fechar" onClick={() => setForm(null)} disabled={busy}><X /></button></header><form onSubmit={save}><div className="form-body"><div className="form-grid"><label>Nome ou apelido<input required maxLength={100} value={form.name} readOnly={!!form.memberId} onChange={e => change('name', e.target.value)} placeholder="Nome do membro" /></label><label>Telefone (ou final)<input required maxLength={15} inputMode="numeric" value={form.phone} readOnly={!!form.memberId} onChange={e => change('phone', e.target.value.replace(/\D/g, ''))} placeholder="Ex.: 1234" /></label>{draftStrike&&<div className={'strike-preview full '+(draftStrike.reached?'attention':'')}><TriangleAlert size={19}/><div><strong>{draftStrike.previous} → {draftStrike.count} de {draftStrike.limit} strikes</strong><p>{draftStrike.automatic?'Ao registrar, a política prevê banimento administrativo.':draftStrike.alreadyBanned?'Este membro já possui banimento registrado.':draftStrike.reached?'Limite atingido. A moderação deverá revisar o banimento.':'Esta infração adicionará 1 strike ao histórico.'}</p></div></div>}{policy.enabled&&<p className="full setting-note">Use o mesmo telefone em todos os registros. Se usar apenas o final, mantenha também o nome ou apelido idêntico.</p>}<label className="full">Regra violada<select required value={form.rule} onChange={e => change('rule', e.target.value)}><option value="">Selecione a regra</option>{rules.map(r => <option key={r.id} value={r.id}>{r.id.length<=4?r.id+" — ":""}{r.title}</option>)}</select></label><label>Gravidade<select value={form.level} onChange={e => change('level', e.target.value)}>{levels.map(x => <option key={x}>{x}</option>)}</select></label><label>Medida aplicada<select value={form.status} onChange={e => change('status', e.target.value)}>{statuses.slice(0, 3).map(x => <option key={x}>{x}</option>)}</select></label><label>Data da infração<input type="date" required value={form.date} onChange={e => change('date', e.target.value)} /></label>{form.status === 'Suspensão' && <label>Suspensão até<input type="date" required min={form.date} value={form.until} onChange={e => change('until', e.target.value)} /></label>}<label className="full">Observações<textarea rows={3} value={form.notes} maxLength={2000} onChange={e => change('notes', e.target.value)} placeholder="Descreva objetivamente a ocorrência" /></label><label className="full">Link de evidência (opcional)<input type="url" value={form.evidence} maxLength={500} onChange={e => change('evidence', e.target.value)} placeholder="https://..." /></label></div>{error && <p className="error">{error}</p>}</div><div className="modal-footer"><button type="button" className="btn secondary" onClick={() => setForm(null)} disabled={busy}>Cancelar</button><button className="btn primary" disabled={busy}>{busy ? 'Salvando…' : draftStrike?.automatic?'Registrar com previsão de banimento':'Registrar infração'}</button></div></form></section></div>}
  {member&&<MemberProfile key={member.memberId} member={member} history={memberHistory} state={stateOf(member)} policy={policy} canWrite={canWrite} onClose={()=>setMemberId(null)} onAction={memberAction} onNew={newForMember} onRecord={openRecord}/>}
  {selected&&recordEdit&&<RecordEditor record={selected} rules={rules} onSave={memberAction} onClose={()=>setRecordEdit(false)}/>}
  {selected && !recordEdit && <div className="overlay" onMouseDown={e => {
      if (e.target === e.currentTarget && !busy) setDetail(null);
    }}><section className="modal detail"><header><div><h2>{selected.kind==='sanction'?'Detalhes do banimento':'Detalhes da infração'}</h2><p>Histórico e informações do registro.</p></div><button className="icon-btn" aria-label="Fechar" onClick={() => setDetail(null)}><X /></button></header><div className="form-body"><div className="detail-person"><div className="avatar">{initials(selected.name)}</div><div><h3><button className="member-name-link" onClick={()=>openMember(selected.memberId)}>{selected.name}</button></h3><p>Telefone: {selected.phone}</p></div><span className={'pill ' + statusClass(effectiveStatus(selected))}>{effectiveStatus(selected)}</span></div>{policy.enabled&&<div className={'strike-preview '+(selectedStrike.reached?'attention':'')}><TriangleAlert size={19}/><div><strong>{selectedStrike.count}/{policy.limit} strikes atuais</strong><p>{selectedStrike.banned?'Banimento registrado.':selectedStrike.reached?'Limite de strikes atingido.':'Abaixo do limite configurado.'}</p></div></div>}<dl>{selected.strikeCountAtRegistration&&<><dt>Na data do registro</dt><dd>{selected.strikeCountAtRegistration}/{selected.strikeLimitAtRegistration} strikes{selected.automaticBan?' · banimento pela política':''}</dd></>}{selected.banReason&&<><dt>Banimento</dt><dd>{selected.banReason} · {selected.banActor}</dd></>}<dt>Regra</dt><dd>{selected.ruleTitle || rules.find(r => r.id === selected.rule)?.title || 'Regra ' + selected.rule}</dd><dt>Gravidade</dt><dd>{selected.level}</dd><dt>Data</dt><dd>{formatDate(selected.date)}</dd>{selected.until && <><dt>Suspensão até</dt><dd>{formatDate(selected.until)}</dd></>}<dt>Responsável</dt><dd>{selected.actor}</dd><dt>Observações</dt><dd>{selected.notes || 'Sem observações.'}</dd>{selected.evidence && <><dt>Evidência</dt><dd><a href={selected.evidence} target="_blank" rel="noreferrer">Abrir evidência</a></dd></>}{selected.editedBy&&<><dt>Última correção</dt><dd>{selected.editedBy}</dd></>}{selected.banLiftReason&&<><dt>Banimento revogado</dt><dd>{selected.banLiftReason} · {selected.banLiftedBy}</dd></>}{selected.revocationReason && <><dt>Revogação</dt><dd>{selected.revocationReason} · {selected.revokedBy}</dd></>}</dl><h3>Histórico do membro</h3><div className="history">{records.filter(r => r.id !== selected.id && memberKey(r)===memberKey(selected)).map(r => <button key={r.id} onClick={() => {
              setDetail(r.id);
              setRevoke(false);
              setReason('');
            }}>{formatDate(r.date)} <span>{r.status}</span><ChevronRight size={15} /></button>)}{!records.some(r => r.id !== selected.id && memberKey(r)===memberKey(selected)) && <p>Não há outros registros desse identificador.</p>}</div>{revoke && <form onSubmit={cancelPenalty}><label>Motivo da revogação<textarea required maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></label><button className="btn primary" disabled={busy || !reason.trim()}>Confirmar revogação</button></form>}{error && <p className="error">{error}</p>}</div><div className="modal-footer">{canWrite&&selected.kind!=='sanction'&&selected.status!=='Revogada'&&selectedStrike?.reached&&!selectedStrike.banned&&!revoke&&<button className="btn danger" disabled={busy} onClick={banAtLimit}>Registrar banimento</button>}{canWrite&&selected.kind!=='sanction'&&selected.status!=='Revogada'&&!revoke&&<button className="btn secondary" onClick={()=>setRecordEdit(true)}>Editar infração</button>}{canWrite&&selected.kind!=='sanction'&&selected.status!=='Revogada'&&!revoke&&<button className="btn danger" onClick={()=>setRevoke(true)}>Revogar infração</button>}{selected.kind==='sanction'&&selected.status==='Banimento'&&canWrite&&<button className="btn secondary" onClick={()=>openMember(selected.memberId)}>Gerenciar banimento</button>}<button className="btn secondary" onClick={() => setDetail(null)}>Fechar</button></div></section></div>}
  {toast && <div className="toast"><CheckCircle2 size={20} />{toast}</div>}
 </div>;
}
