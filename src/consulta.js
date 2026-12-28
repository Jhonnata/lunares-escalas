import {hasSupabase,loadSharedState,loadQuestions,createQuestion} from './supabase.js';

const $=id=>document.getElementById(id);
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const BARS=['Restaurante','Banheiro','Riozinho','Barco 2','Barco','Corona','Cantinho','Ibiza','Balcão','Lojinha','Tucano','Apoio geral'];
const dayOrder=d=>{const [dd,mm]=String(d).split('/').map(Number);return (mm+(mm<2?12:0))*100+dd};
function defaultDay(list,year){
  const today=new Date();today.setHours(0,0,0,0);
  const next=list.map(d=>{const [dd,mm]=d.split('/').map(Number),y=mm===1?year+1:year;return {d,date:new Date(y,mm-1,dd)}}).sort((a,b)=>a.date-b.date);
  return next.find(x=>x.date>=today)?.d||next.at(-1)?.d||'Todos os dias';
}

let state=null,entries=[],days=[],names=[],selectedDay='',timer=null,questions=[];

function barFrom(text){
  const s=norm(text);
  return BARS.find(b=>s.includes(norm(b)))||'';
}
function hasRange(text){return /\b\d{1,2}(?:\s*[h:]\s*\d{1,2})?\s*(?:as|a|ate|[-–])\s*\d{1,2}(?:\s*[h:]\s*\d{1,2})?\b/.test(norm(text))}
function roleFromCode(code){
  const s=norm(code);
  if(/bar\s*\(?cb/.test(s))return 'BAR(CB)';
  if(/\bcb\b/.test(s))return 'CB';
  if(/\bbar\b/.test(s))return 'BAR';
  if(/\bcoord/.test(s))return 'COORD';
  if(/\bat\b/.test(s))return 'AT';
  if(/\baj\b/.test(s))return 'AJ';
  return '';
}
function clock(minute){if(!Number.isFinite(Number(minute)))return '';const x=((Number(minute)%1440)+1440)%1440;return String(Math.floor(x/60)).padStart(2,'0')+':'+String(x%60).padStart(2,'0')}
function readEntries(s){
  const cfg=s.cfg||{},raw=s.workbook?.rows||[];
  const out=[],dayList=[];
  const addDay=d=>{if(!dayList.includes(d))dayList.push(d)};
  let day='';
  for(const row of raw){
    const a=String(row[0]??'').trim(),n=String(row[3]??'').trim(),f=String(row[5]??'').trim(),g=String(row[6]??'').trim(),h=String(row[7]??'').trim();
    const m=norm(a).match(/^dia\s*(\d{1,2})\/(\d{1,2})/);
    if(m){day=m[1].padStart(2,'0')+'/'+m[2].padStart(2,'0');addDay(day);continue}
    if(!day||/^total/.test(norm(a)))continue;
    if(!n||/^(a definir|vaga|falta contratar|em aberto|a contratar|nome|ajudante|-)$/.test(norm(n))||/vaga sem nome|aguardando contratacao/.test(norm(g)))continue;
    const matchedBars=BARS.filter(b=>norm(f).includes(norm(b))),bar=matchedBars.length===1?matchedBars[0]:'';
    const confirmed=!!bar&&(hasRange(f)||(day==='26/12'&&hasRange(a)));
    out.push({day,name:n,role:h||roleFromCode(a),bar:bar||barFrom(f),time:a||f,location:f,origin:confirmed?'INFO 2 (confirmado)':'Coluna A / INFO 2 (a conferir)',confirmed,note:g,kind:confirmed?'':'prev'});
  }
  const year=Number(cfg.year)||2026;
  for(const x of s.coordinatorEntries||[]){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(x.date||''))continue;
    const [y,mo,da]=x.date.split('-').map(Number);
    if(y+(mo<12?1:0)!==year)continue;
    const d=String(da).padStart(2,'0')+'/'+String(mo).padStart(2,'0');
    addDay(d);
    out.push({day:d,name:x.name,role:'COORD',bar:x.bar||'',time:[x.start,x.end].filter(Boolean).join(' – '),origin:'Cadastro de coordenador',confirmed:true,note:x.note||'',kind:'coord'});
  }
  for(const [k,v] of Object.entries(s.kbRecords||{})){
    if(!v?.person)continue;
    let key;try{key=JSON.parse(k)}catch(e){continue}
    if(!Array.isArray(key)||!/^\d{2}\/\d{2}$/.test(String(key[2]??'')))continue;
    const d=String(key[2]),bar=String(key[3]??''),role=String(key[4]??'Proposta'),start=Number(key[5]),end=Number(key[6]);
    addDay(d);
    let mainStart=start,mainEnd=end;
    if(v.split&&Number.isFinite(Number(v.split.cut))&&Number.isFinite(start)&&Number.isFinite(end)){
      const cut=Number(v.split.cut),supportStart=v.split.side==='end'?cut:start,supportEnd=v.split.side==='end'?end:cut;
      if(v.split.side==='end')mainEnd=cut;else mainStart=cut;
      if(v.split.support)out.push({day:d,name:v.split.support,role,bar:barFrom(bar),time:clock(supportStart)+'–'+clock(supportEnd),origin:'Apoio em divisão de posto (proposta local)',confirmed:false,note:v.comment||'',kind:'prev'});
    }
    const range=clock(mainStart)&&clock(mainEnd)?clock(mainStart)+'–'+clock(mainEnd):'Proposta local';
    out.push({day:d,name:v.person,role,bar:barFrom(bar),time:range,origin:'Proposta / Kanban',confirmed:false,note:v.comment||'',kind:'prev'});
  }
  return {entries:out,days:[...dayList].sort((a,b)=>dayOrder(a)-dayOrder(b)),names:[...new Set(out.map(e=>e.name))].sort((a,b)=>a.localeCompare(b,'pt-BR'))};
}
function renderDays(){
  const box=$('days');
  const all=['Todos os dias',...days];
  box.innerHTML=all.map(d=>`<button type="button" class="chip${d===selectedDay?' active':''}" data-day="${esc(d)}">${esc(d)}</button>`).join('');
  $('daysCard').classList.toggle('hidden',!days.length);
}
function resultCard(e){
  const badge=e.kind==='coord'?'<span class="badge coord">Coordenação</span>':e.confirmed?'<span class="badge">Confirmado</span>':'<span class="badge pending">Previsão / a conferir</span>';
  return `<article class="result${e.kind==='coord'?' coord':!e.confirmed?' pending':''}"><div class="result-top"><strong>${esc(e.name)}</strong>${badge}</div><div class="meta"><span><small>Dia</small>${esc(e.day)}</span><span><small>Bar</small>${esc(e.bar||'—')}</span><span><small>Função</small>${esc(e.role||'—')}</span><span><small>Horário</small>${esc(e.time||'—')}</span><span><small>Local / INFO 2</small>${esc(e.location||'—')}</span></div><p class="note">${esc(e.origin)}${e.note?' · '+esc(e.note):''}</p></article>`;
}
function search(){
  const q=norm($('name').value);
  if(!state){$('status').textContent='A escala compartilhada ainda não foi publicada ou o Supabase está pausado.';if($('name').value.trim()){$('results').innerHTML='<div class="card empty"><b>A escala ainda não está disponível.</b><p class="muted">Você pode enviar uma sinalização para a equipe verificar.</p><button type="button" class="primary" id="askBtn">Enviar sinalização</button></div>';$('askBtn').onclick=()=>openAsk(`Olá, sou ${$('name').value.trim()} e gostaria de confirmar se estou escalado.`)}else $('results').innerHTML='';return}
  if(!q){$('status').textContent='Digite seu nome para consultar.';$('results').innerHTML='';$('askCard').classList.add('hidden');return}
  const found=entries.filter(e=>norm(e.name)===q||norm(e.name).includes(q)).filter(e=>selectedDay==='Todos os dias'||e.day===selectedDay);
  const exact=found.filter(e=>norm(e.name)===q);
  const list=exact.length?exact:found;
  const dayLabel=selectedDay==='Todos os dias'?'em todos os dias':`no dia ${selectedDay}`;
  const footer='<div class="row"><button type="button" class="ghost" id="askBtn" style="max-width:none">Fazer uma pergunta / sinalizar</button></div>';
  if(!list.length){
    $('status').textContent='';
    $('results').innerHTML=`<div class="card empty"><b>Não encontramos "${esc($('name').value.trim())}" ${esc(dayLabel)}.</b><p class="muted">Confira a grafia do nome ou sinalize para a equipe verificar se você está escalado.</p><button type="button" class="primary" id="askBtn">Sinalizar e fazer uma pergunta</button></div>`;
    $('askBtn').onclick=()=>openAsk(`Olá, não encontrei meu nome (${$('name').value.trim()})${selectedDay==='Todos os dias'?'':' na escala de '+selectedDay}. Estou escalado?`);
  }else{
    $('status').textContent=`${list.length} lançamento(s) encontrado(s) ${dayLabel}.`;
    $('results').innerHTML=(selectedDay==='Todos os dias'?[...new Set(list.map(e=>e.day))].sort((a,b)=>dayOrder(a)-dayOrder(b)).map(d=>`<h2 style="margin:14px 0 8px">Dia ${esc(d)}</h2>`+list.filter(e=>e.day===d).map(resultCard).join('')).join(''):list.map(resultCard).join(''))+footer;
    $('askBtn').onclick=()=>openAsk('');
  }
}
function openAsk(prefill){
  $('askCard').classList.remove('hidden');
  $('askMsg').textContent='';
  if(prefill&&!$('question').value.trim())$('question').value=prefill;
  $('askCard').scrollIntoView({behavior:'smooth',block:'start'});
  setTimeout(()=>$('question').focus(),250);
}
function renderQuestions(){
  $('questionsList').innerHTML=questions.length?questions.slice(0,20).map(q=>`<div class="q"><div class="q-head"><b>${esc(q.name)}</b><span class="badge${q.status==='aberta'?' pending':''}">${q.status==='aberta'?'Aberta':'Respondida'}</span></div><p class="muted">${esc(q.day||'Dia não informado')} · ${esc(String(q.created_at||'').slice(0,16).replace('T',' '))}</p><p class="q-msg">${esc(q.message)}</p>${q.answer?`<div class="q-answer"><b>Resposta:</b> ${esc(q.answer)}</div>`:''}</div>`).join(''):'<p class="muted">Nenhuma pergunta registrada.</p>';
}
async function refreshQuestions(){
  try{questions=hasSupabase?await loadQuestions():[];renderQuestions()}
  catch(e){$('questionsList').innerHTML=`<p class="muted warn">Não foi possível carregar as perguntas: ${esc(e.message)}</p>`}
}
async function init(){
  $('name').addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(search,160)});
  $('name').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();search()}});
  $('searchBtn').onclick=search;
  $('clearBtn').onclick=()=>{$('name').value='';$('question').value='';$('askCard').classList.add('hidden');search();$('name').focus()};
  $('days').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;selectedDay=b.dataset.day;renderDays();search()});
  $('sendQuestion').onclick=async()=>{
    const name=$('name').value.trim(),message=$('question').value.trim();
    if(!message){$('askMsg').textContent='Escreva sua pergunta antes de enviar.';return}
    $('sendQuestion').disabled=true;$('askMsg').textContent='Enviando…';
    try{
      await createQuestion({name:name||'Visitante',day:selectedDay==='Todos os dias'?'':selectedDay,message});
      $('question').value='';$('askMsg').textContent='Pergunta enviada! A equipe poderá responder nesta página.';
      await refreshQuestions();
    }catch(e){$('askMsg').textContent='Não foi possível enviar: '+e.message}
    finally{$('sendQuestion').disabled=false}
  };
  refreshQuestions();
  if(!hasSupabase){$('status').textContent='Supabase não configurado.';return}
  $('status').textContent='Carregando escala compartilhada…';
  try{
    const shared=await loadSharedState();state=shared?.state||null;
    if(!state){$('status').textContent='A escala compartilhada ainda não foi publicada.';return}
    ({entries,days,names}=readEntries(state));
    $('nameList').innerHTML=names.map(n=>`<option value="${esc(n)}"></option>`).join('');
    selectedDay=defaultDay(days,Number(state.cfg?.year)||new Date().getFullYear());
    renderDays();search();
  }catch(e){$('status').textContent='Não foi possível carregar a escala: '+e.message}
}
init();
