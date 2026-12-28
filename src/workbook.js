// Browser-side XLSX reader; no Google API, no macros/formulas executed.
const dec=new TextDecoder(), enc=new TextEncoder();
const MAX=20*1024*1024, MAX_UNZIP=150*1024*1024;
const tag=(e,n)=>Array.from(e?.children||[]).filter(c=>c.localName===n);
const one=(e,n)=>tag(e,n)[0];
const desc=(e,n)=>Array.from(e?.getElementsByTagNameNS('*',n)||[]);
const attr=(e,n)=>e?.getAttribute(n)||'';
const text=e=>e?.textContent||'';
const dated=n=>/^\d{1,2}[-/]\d{1,2}$/.test(n.trim());
function xml(s){const d=new DOMParser().parseFromString(s,'application/xml');if(d.getElementsByTagName('parsererror').length)throw Error('XML inválido na planilha.');return d.documentElement;}
async function unzip(bytes){
 const a=new Uint8Array(bytes),v=new DataView(a.buffer,a.byteOffset,a.byteLength);let end=-1;
 if(a.length>MAX||a.length<22)throw Error('Arquivo inválido ou maior que 20 MB.');
 for(let i=a.length-22;i>=Math.max(0,a.length-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===a.length){end=i;break;}
 if(end<0)throw Error('O arquivo recebido não é XLSX válido (pode ser uma página de login).');
 let p=v.getUint32(end+16,true),count=v.getUint16(end+10,true),total=0;const entries=new Map();
 for(let i=0;i<count;i++){
  if(v.getUint32(p,true)!==0x02014b50)throw Error('ZIP inválido.');
  let flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),raw=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),off=v.getUint32(p+42,true),name=dec.decode(a.subarray(p+46,p+46+nl));
  total+=raw;if(total>MAX_UNZIP||flags&1)throw Error('Planilha muito grande ou protegida por senha.');
  if(v.getUint32(off,true)!==0x04034b50)throw Error('ZIP inválido.');
  let start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);if(start+size>a.length)throw Error('ZIP truncado.');
  entries.set(name,{method,raw,bytes:a.subarray(start,start+size)});p+=46+nl+xl+cl;
 }
 return {has:n=>entries.has(n),async get(n){let e=entries.get(n);if(!e)throw Error('Parte do XLSX ausente: '+n);let b;if(e.method===0)b=e.bytes;else if(e.method===8){const stream=new Blob([e.bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));let reader=stream.getReader(),parts=[],size=0;while(true){let {done,value}=await reader.read();if(done)break;size+=value.length;if(size>e.raw||size>MAX_UNZIP){await reader.cancel();throw Error('ZIP excede o tamanho declarado.');}parts.push(value);}b=new Uint8Array(await new Blob(parts).arrayBuffer());}else throw Error('Compactação ZIP não suportada.');if(b.length!==e.raw)throw Error('ZIP truncado.');return dec.decode(b);}};
}
function pathOf(target){let a=[];for(const p of (target.startsWith('/')?target.slice(1):'xl/'+target).split('/')){if(p==='..')a.pop();else if(p&&p!=='.')a.push(p);}return a.join('/');}
export async function readWorkbook(bytes){
 const z=await unzip(bytes),read=async n=>xml(await z.get(n));
 const shared=z.has('xl/sharedStrings.xml')?tag(await read('xl/sharedStrings.xml'),'si').map(si=>desc(si,'t').map(text).join('')):[];
 const rels=new Map(tag(await read('xl/_rels/workbook.xml.rels'),'Relationship').map(r=>[attr(r,'Id'),attr(r,'Target')]));
 const styleModes={};if(z.has('xl/styles.xml')){const st=await read('xl/styles.xml'),fills=tag(one(st,'fills'),'fill');tag(one(st,'cellXfs'),'xf').forEach((xf,i)=>{let pat=one(fills[Number(attr(xf,'fillId')||0)],'patternFill'),rgb=attr(one(pat,'fgColor'),'rgb').slice(-6).toUpperCase();if(attr(pat,'patternType')==='solid'&&['F4B6BD','F6C945'].includes(rgb))styleModes[i]=rgb==='F4B6BD'?'venda':'open bar';});}
 const sheets=Object.create(null),operationColors=Object.create(null);
 for(const sheet of tag(one(await read('xl/workbook.xml'),'sheets'),'sheet')){
  const name=attr(sheet,'name');if(!dated(name)&&!/contratar|lunares|escala|lan[cç]amento/i.test(name))continue;
  const rid=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')||attr(sheet,'r:id');
  const root=await read(pathOf(rels.get(rid)||'')),rows=[];
  for(const row of tag(one(root,'sheetData'),'row')){
   const idx=Number(attr(row,'r')||rows.length+1);if(idx>30000||idx<1)throw Error('Aba muito extensa: '+name);while(rows.length<idx)rows.push([]);let vals=rows[idx-1],modes={};
   for(const c of tag(row,'c')){const m=attr(c,'r').match(/^[A-Z]+/);if(!m)continue;let col=0;for(const ch of m[0])col=col*26+ch.charCodeAt(0)-64;if(col>(dated(name)?80:52))continue;let val=text(one(c,'v')),t=attr(c,'t');if(t==='s'&&val)val=shared[Number(val)]||'';else if(t==='inlineStr')val=desc(c,'t').map(text).join('');else if(t==='e')val='';while(vals.length<col)vals.push('');vals[col-1]=val||'';if(col>=5&&styleModes[Number(attr(c,'s')||0)])modes[col-5]=styleModes[Number(attr(c,'s')||0)];}
   if(dated(name)&&Object.keys(modes).length&&/^(funcionament|opera[cç][aã]o)/i.test(String(vals[0]||'').trim()))(operationColors[name]??={})[idx]=modes;
  }sheets[name]=rows;
 }
 return {sheets,operationColors};
}
export function readCsv(bytes){let s=dec.decode(bytes),rows=[],row=[],cell='',quoted=false;for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(!quoted&&c===','){row.push(cell);cell='';}else if(!quoted&&(c==='\r'||c==='\n')){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell);rows.push(row.slice(0,8));row=[];cell='';}else cell+=c;}if(cell||row.length){row.push(cell);rows.push(row.slice(0,8));}return rows;}
export async function readBytes(bytes,{mode,id,title,csv=false,http={}}){if(bytes.byteLength>MAX)throw Error('Arquivo maior que 20 MB.');const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');return {title,tab:csv?'CSV nominal':'Abas diárias + lista nominal',loadedAt:new Date().toISOString(),audit:{mode,id,sha256:sha,bytes:bytes.byteLength,http},...(csv?{rows:readCsv(bytes)}:await readWorkbook(bytes))};}
export function exportUrl(link){const u=new URL(link);const m=u.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/.*)?$/);if(u.origin!=='https://docs.google.com'||!m)throw Error('Informe um link válido do Google Sheets.');let dest=new URL('https://docs.google.com/spreadsheets/d/'+m[1]+'/export');dest.searchParams.set('format','xlsx');dest.searchParams.set('_lunares',Date.now().toString());if(u.searchParams.has('resourcekey'))dest.searchParams.set('resourcekey',u.searchParams.get('resourcekey'));return {url:dest.href,id:m[1]};}
export async function loadOnline(link){let {url,id}=exportUrl(link),resp;try{const endpoint=new URL('/api/workbook-bytes',location.origin);if(['localhost','127.0.0.1'].includes(location.hostname)){endpoint.searchParams.set('url',link);resp=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(50000)});}else resp=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(50000)});if(!resp.ok)throw Error('HTTP '+resp.status);if(/text\/html/i.test(resp.headers.get('content-type')||''))throw Error('Google retornou HTML, não XLSX.');}catch(e){throw Error('Não foi possível receber o XLSX online ('+e.message+'). No GitHub Pages o Google pode bloquear a leitura pelo navegador (CORS). Baixe o XLSX pelo botão de exportação e selecione a fonte Local, ou use o servidor Node local. Nenhuma fonte alternativa foi consultada.');}let bytes=await resp.arrayBuffer();return readBytes(bytes,{mode:'ONLINE',id,title:'Google Sheets',http:Object.fromEntries(['Date','Age','Last-Modified','ETag'].map(k=>[k,resp.headers.get(k)||'']))});}
