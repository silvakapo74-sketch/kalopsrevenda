'use strict';
(() => {
 const invite=location.hash.slice(1);
 history.replaceState(null,'',location.pathname);
 const form=document.querySelector('#setup'),result=document.querySelector('#result');
 if(!/^\d{1,15}:[a-f0-9]{64}$/.test(invite)||Number(invite.split(':',1)[0])<Date.now()){
  result.textContent='Abra o link privado de conexão enviado para você. Se tiver expirado, peça um novo.';
  return;
 }
 form.hidden=false;
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  const button=form.querySelector('button');
  if(button.disabled)return;
  button.disabled=true;result.textContent='Verificando as credenciais…';
  try{
   const data=JSON.stringify({invite,...Object.fromEntries(new FormData(form))});
   form.reset();
   const r=await fetch('/api/mercadopago/connect',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:data,signal:AbortSignal.timeout(15000)});
   const reply=await r.json();
   if(!r.ok)throw new Error(reply.error||'Não foi possível conectar agora.');
   result.textContent='Credenciais conectadas. A cobrança ainda não foi ativada.';form.hidden=true;
  }catch(err){result.textContent=err.message||'Não foi possível conectar agora.';}
  finally{button.disabled=false;}
 });
})();
