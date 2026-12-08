'use strict';
// Look up only the postal code through the first-party checkout endpoint.
for(const prefix of ['company','shipping']){
 const zip=field(prefix+'Zip'),status=document.querySelector('#'+prefix+'-cep-status');
 let timer,controller,sequence=0,lastCompleted='',autofilled={};
 function digits(){return zip.value.replace(/\D/g,'')}
 function message(text,kind=''){status.textContent=text;status.dataset.state=kind;zip.setAttribute('aria-busy',kind==='loading'?'true':'false')}
 async function lookup(){
  const code=digits();if(code.length!==8||zip.disabled||code===lastCompleted)return;
  const ticket=++sequence;controller?.abort();controller=new AbortController();
  const before=Object.fromEntries(['Street','District','City','State'].map(k=>[k,field(prefix+k).value]));
  message('Buscando endereço…','loading');
  try{
   if(ticket!==sequence||code!==digits()||zip.disabled)return;
   const r=await fetch('/api/cep/'+code,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});const data=await r.json();
   if(ticket!==sequence||code!==digits()||zip.disabled)return;
   if(!r.ok)throw new Error(data.error||'Consulta indisponível. Preencha manualmente.');
   for(const [suffix,key] of [['Street','street'],['District','district'],['City','city'],['State','state']]){
    const target=field(prefix+suffix);if(target.value===before[suffix]){target.value=data[key]||'';autofilled[suffix]=target.value;target.dispatchEvent(new Event('input',{bubbles:true}))}
   }
   lastCompleted=code;addressPreview();
   message(data.street?'Endereço preenchido. Confira os dados e informe o número.':'Cidade e estado encontrados. Complete rua, bairro e número.','success');
  }catch(e){if(ticket!==sequence||code!==digits()||e.name==='AbortError')return;message(e.name==='TimeoutError'?'A consulta demorou. Confira o CEP e tente novamente.':e.message||'Consulta indisponível. Preencha o endereço manualmente.','error')}
  finally{if(ticket===sequence)zip.setAttribute('aria-busy','false')}
 }
 zip.addEventListener('input',()=>{
  clearTimeout(timer);++sequence;controller?.abort();
  if(lastCompleted&&digits()!==lastCompleted){for(const [suffix,value] of Object.entries(autofilled)){if(field(prefix+suffix).value===value)field(prefix+suffix).value=''}lastCompleted='';autofilled={};addressPreview()}
  const code=digits();if(code.length===8)timer=setTimeout(lookup,350);else message('Digite os 8 números do CEP.');
 });
 zip.addEventListener('blur',()=>{clearTimeout(timer);lookup()});
 form.addEventListener('reset',()=>{clearTimeout(timer);++sequence;controller?.abort();lastCompleted='';autofilled={};message('Digite o CEP para preencher o endereço automaticamente.')});
}
