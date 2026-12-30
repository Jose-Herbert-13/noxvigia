'use client';
import {useEffect,useState} from 'react';
import {ShieldCheck} from 'lucide-react';
export default function Invite({token}){
 const [auth,setAuth]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{fetch('/api/auth/me').then(r=>r.json()).then(setAuth).catch(()=>setError('Falha ao carregar.'));},[]);
 async function accept(){setBusy(true);try{const r=await fetch('/api/invites',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});const d=await r.json();if(!r.ok)throw Error(d.error);location.href='/c/'+d.id;}catch(e){setError(e.message);setBusy(false);}}
 return <main className="login"><div className="login-card"><span className="brandmark"><ShieldCheck/></span><h1>Convite privado</h1><p>Entre com a conta Google indicada pelo proprietário para acessar a comunidade.</p>{auth?.mode==='demo'?<p>Convites reais não estão disponíveis no modo local.</p>:auth?.user?<><p>{auth.user.email}</p><button className="btn primary" disabled={busy} onClick={accept}>Aceitar convite</button></>:auth?.configured?<a className="btn primary" href={'/api/auth/login?next='+encodeURIComponent('/convite/'+token)}>Entrar com Google</a>:<p>Carregando ou integração indisponível.</p>}{error&&<p className="error">{error}</p>}<a href="/">Voltar</a></div></main>;
}
