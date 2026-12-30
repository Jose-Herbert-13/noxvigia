import {strikePolicy} from './strikes.mjs';
import {rules} from '../config/community.mjs';
export const demoUser={sub:'demo',name:'Admin demonstração',email:'demo@example.invalid',role:'owner'};
const key='noxvigia-communities-v1';
const examples=[{id:'demo',name:'Comunidade Aurora',platform:'WhatsApp',role:'owner',rules,strikePolicy:{enabled:true,limit:2,action:'automatic'}}];
export function demoCommunities(){try{const v=JSON.parse(localStorage.getItem(key));return Array.isArray(v)?v.map(c=>({...c,strikePolicy:c.strikePolicy?strikePolicy(c.strikePolicy):c.id==='demo'?{enabled:true,limit:2,action:'automatic'}:strikePolicy()})):examples;}catch{return examples;}}
export function saveDemo(c){const all=demoCommunities();localStorage.setItem(key,JSON.stringify([...all.filter(x=>x.id!==c.id),c]));}
export function getDemo(id){return demoCommunities().find(c=>c.id===id);}
export const demoKey=id=>'noxvigia-events-'+id;
