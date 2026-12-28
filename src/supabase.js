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
