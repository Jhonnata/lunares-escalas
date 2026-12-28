import {startPortal} from './portal.js';

async function boot(){
  const response=await fetch(new URL('./portal.html',import.meta.url));
  if(!response.ok)throw new Error('Não foi possível carregar a interface.');
  document.getElementById('portal').innerHTML=await response.text();
  startPortal();
}
boot().catch(e=>{document.getElementById('portal').textContent=e.message;});
