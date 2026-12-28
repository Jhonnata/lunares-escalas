import {SUPABASE_URL,SUPABASE_KEY} from './supabase-config.js';
const TABLE='lunares_state',ID='main';
const base=new URL('/rest/v1/'+TABLE,SUPABASE_URL);
const headers={'apikey':SUPABASE_KEY,'Content-Type':'application/json'};
export const hasSupabase=Boolean(SUPABASE_URL&&SUPABASE_KEY);
export async function loadSharedState(){
  if(!hasSupabase)return null;
  const u=new URL(base);
  u.searchParams.set('id','eq.'+ID);
  u.searchParams.set('select','state,updated_at');
  const r=await fetch(u,{headers,cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw new Error('HTTP '+r.status+(r.status===404?' (execute supabase/schema.sql)':''));
  const rows=await r.json();
  return rows[0]||null;
}
export async function saveSharedState(state){
  if(!hasSupabase)return null;
  const r=await fetch(base,{method:'POST',headers:{...headers,Prefer:'resolution=merge-duplicates,return=representation'},body:JSON.stringify({id:ID,state,updated_at:new Date().toISOString()}),signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw new Error('HTTP '+r.status+' '+(await r.text()).slice(0,160));
  const rows=await r.json();
  return rows[0]?.updated_at||new Date().toISOString();
}
export async function loadQuestions(){
  if(!hasSupabase)return [];
  const row=await loadSharedState();
  return Array.isArray(row?.state?.questions)?row.state.questions.slice(-100).reverse():[];
}
export async function createQuestion({name,day,message}){
  if(!hasSupabase)throw new Error('Supabase não configurado.');
  const row=await loadSharedState();
  const question={id:globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random().toString(36).slice(2),created_at:new Date().toISOString(),name:String(name||'Visitante').trim().slice(0,120),day:String(day||'').slice(0,30),message:String(message||'').trim().slice(0,1000),status:'aberta',answer:''};
  const prior=row?.state&&typeof row.state==='object'?row.state:{};
  const state={...prior,questions:[...(Array.isArray(prior.questions)?prior.questions:[]),question].slice(-100)};
  await saveSharedState(state);
  return question;
}
export async function answerQuestion(id,data){
  if(!hasSupabase)throw new Error('Supabase não configurado.');
  const row=await loadSharedState();
  if(!row?.state)throw new Error('A escala compartilhada ainda não foi publicada.');
  const list=Array.isArray(row.state.questions)?row.state.questions:[];
  const index=list.findIndex(q=>String(q.id)===String(id));
  if(index<0)throw new Error('Pergunta não encontrada; atualize a lista.');
  const questions=list.slice();
  questions[index]={...questions[index],status:data.status==='respondida'?'respondida':'aberta',answer:String(data.answer||'').trim().slice(0,2000)};
  await saveSharedState({...row.state,questions});
  return questions[index];
}
