'use strict';
const dialog=document.querySelector('#delivery'),form=document.querySelector('#delivery-form');
let csrf='',requestKey=crypto.randomUUID(),saving=false,checkoutStep=1,proposalId='';
const field=n=>form.elements[n];
const showError=m=>document.querySelector('#form-error').textContent=m;
let openingSession;
function session(){return openingSession??=(startSession().finally(()=>{openingSession=null}))}
async function startSession(){const r=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});const data=await r.json();if(!r.ok)throw new Error(data.error||'Não foi possível iniciar o cadastro.');csrf=data.csrf}
document.querySelectorAll('.state-select').forEach(select=>{select.add(new Option('Selecione',''));'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ').forEach(uf=>select.add(new Option(uf,uf)))});
const personType=()=>field('personType').value==='person';
function updatePersonType(clear=false){const person=personType();if(clear){field('taxId').value='';field('companyName').value='';field('contactName').value='';field('alias').value='';for(const suffix of ['Zip','Street','Number','Complement','District','City'])field('company'+suffix).value='';field('companyState').value='';document.querySelector('#lookup-status').textContent=''}document.querySelector('#buyer-kind').textContent=person?'Pessoa física · Compra no atacado':'Pessoa jurídica · Compra no atacado';document.querySelector('#tax-id-label').textContent=person?'CPF':'CNPJ';field('taxId').maxLength=person?14:18;field('taxId').placeholder=person?'000.000.000-00':'00.000.000/0000-00';document.querySelector('#lookup').hidden=person;document.querySelector('#manual').hidden=person;document.querySelector('#company-fields').hidden=person?false:clear?true:document.querySelector('#company-fields').hidden;document.querySelector('#buyer-name-label').textContent=person?'Nome completo':'Razão social';field('companyName').autocomplete=person?'name':'organization';document.querySelector('#alias-field').hidden=person;field('alias').disabled=person;document.querySelector('#buyer-zip-label').textContent=person?'CEP do comprador':'CEP da empresa';document.querySelector('#buyer-address-note').textContent=person?'Informe o endereço do comprador.':'Confira os dados da empresa antes de continuar.';document.querySelector('#contact-name-label').textContent=person?'Nome para contato':'Nome do responsável';document.querySelector('#company-address-preview').textContent=person?'Preencha o endereço do comprador.':'Preencha ou consulte o endereço da empresa.';document.querySelector('#address-company-option').textContent=person?'Entregar no endereço informado acima':'Entregar no endereço da empresa';document.querySelector('#shipping-placeholder').textContent=person?'Preencha os dados do comprador para continuar.':'Preencha os dados da empresa para continuar.';addressPreview()}
document.querySelectorAll('[name="personType"]').forEach(radio=>radio.addEventListener('change',()=>updatePersonType(true)));
field('taxId').addEventListener('input',()=>{if(!personType())return;const digits=field('taxId').value.replace(/\D/g,'').slice(0,11);field('taxId').value=digits.length>9?digits.slice(0,3)+'.'+digits.slice(3,6)+'.'+digits.slice(6,9)+'-'+digits.slice(9):digits.length>6?digits.slice(0,3)+'.'+digits.slice(3,6)+'.'+digits.slice(6):digits.length>3?digits.slice(0,3)+'.'+digits.slice(3):digits});
field('companyName').addEventListener('input',()=>{if(personType()&&!field('contactName').value)field('contactName').value=field('companyName').value});
for(const prefix of ['company','shipping'])field(prefix+'Zip').addEventListener('input',e=>{const v=e.target.value.replace(/\D/g,'').slice(0,8);e.target.value=v.length>5?v.slice(0,5)+'-'+v.slice(5):v});
function readAddress(prefix){return{street:field(prefix+'Street').value.trim(),number:field(prefix+'Number').value.trim(),complement:field(prefix+'Complement').value.trim(),district:field(prefix+'District').value.trim(),city:field(prefix+'City').value.trim(),state:field(prefix+'State').value,zip:field(prefix+'Zip').value.trim()}}
function addressPreview(){const a=readAddress('company');document.querySelector('#company-address-preview').textContent=a.street?[`${a.street}, ${a.number||'número não informado'}`,a.complement,`${a.district} · ${a.city}/${a.state}`,`CEP ${a.zip}`].filter(Boolean).join('\n'):personType()?'Preencha o endereço do comprador.':'Preencha ou consulte o endereço da empresa.'}
function showCompany(){document.querySelector('#company-fields').hidden=false}
updatePersonType();
document.querySelector('#manual').addEventListener('click',()=>{showCompany();field('companyName').focus()});
form.addEventListener('input',addressPreview);form.addEventListener('change',()=>{const different=field('sameAddress').value==='no';document.querySelector('#shipping-fields').hidden=!different;for(const suffix of ['Street','Number','District','City','State','Zip','Complement']){field('shipping'+suffix).disabled=!different;field('shipping'+suffix).required=different&&suffix!=='Complement'}addressPreview()});
document.querySelector('#checkout').addEventListener('click',()=>{if(!cart.size)return;form.hidden=false;document.querySelector('#checkout-summary').hidden=false;document.querySelector('#order-success').hidden=true;showError('');closeCart();renderCheckoutSummary();showStep(checkoutStep);dialog.showModal();session().catch(e=>showError(e.message))});
function closeCheckout(){if(!saving){dialog.close();if(cart.size)openCart()}}
document.querySelector('#close').addEventListener('click',closeCheckout);dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();else if(cart.size)queueMicrotask(openCart)});
document.querySelector('#finish').addEventListener('click',closeCheckout);
document.querySelector('#edit-checkout-cart').addEventListener('click',closeCheckout);
document.querySelector('#receipt-proposal').addEventListener('click',async event=>{if(!proposalId)return;const button=event.currentTarget,status=document.querySelector('#proposal-status');button.disabled=true;button.textContent='Preparando PDF…';status.textContent='';try{const response=await fetch(`/api/orders/${encodeURIComponent(proposalId)}/proposal.pdf`);if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(data.error||'Não foi possível gerar a proposta. Tente novamente.')}const blob=await response.blob(),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=`proposta-${document.querySelector('#receipt-number').textContent}.pdf`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);status.textContent='Proposta baixada com os dados e valores confirmados do pedido.'}catch(error){status.textContent=error.message||'Não foi possível baixar a proposta. Tente novamente.'}finally{button.disabled=false;button.textContent='Baixar proposta em PDF'}});
document.querySelector('#lookup').addEventListener('click',async()=>{const button=document.querySelector('#lookup'),status=document.querySelector('#lookup-status'),taxId=field('taxId').value.replace(/[^A-Za-z0-9]/g,'').toUpperCase();if(!/^[A-Z0-9]{12}\d{2}$/.test(taxId)){status.textContent='Informe os 14 caracteres do CNPJ.';return}button.disabled=true;status.textContent='Consultando dados da empresa…';try{if(!csrf)await session();const r=await fetch('/api/company/'+encodeURIComponent(taxId));const data=await r.json();if(!r.ok)throw new Error(data.error);if(field('taxId').value.replace(/[^A-Za-z0-9]/g,'').toUpperCase()!==taxId)return;showCompany();field('companyName').value=data.companyName;field('alias').value=data.alias;for(const [key,value] of Object.entries(data.address)){const suffix=key[0].toUpperCase()+key.slice(1);if(field('company'+suffix))field('company'+suffix).value=value}status.textContent=`Empresa encontrada${data.status?' · '+data.status:''}. Confira o cadastro e o endereço abaixo.`;addressPreview()}catch(e){status.textContent=e.message||'Consulta indisponível. Preencha manualmente.';showCompany()}finally{button.disabled=false}});
form.addEventListener('submit',async e=>{e.preventDefault();if(saving)return;if(checkoutStep<3){document.querySelector(checkoutStep===1?'#to-delivery':'#to-confirmation').click();return}showCompany();if(!validateFirstInvalid())return;if(!cart.size){showError('Adicione pelo menos um produto.');return}showError('');saving=true;const button=document.querySelector('#place-order');button.disabled=true;button.textContent='Salvando pedido…';try{await session();const companyAddress=readAddress('company');const data={requestKey,consent:field('consent').checked,customer:{taxId:field('taxId').value,companyName:field('companyName').value,alias:field('alias').value,contactName:field('contactName').value,phone:field('phone').value,companyAddress},address:field('sameAddress').value==='yes'?companyAddress:readAddress('shipping'),items:[...cart].map(([id,quantity])=>({id,quantity}))};const r=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(data)});const result=await r.json();if(!r.ok)throw new Error(result.error||'Não foi possível salvar o pedido.');proposalId=result.public_id;document.querySelector('#receipt-number').textContent=result.number;document.querySelector('#receipt-total').textContent=money(result.subtotal);document.querySelector('#receipt-whatsapp').href=`https://wa.me/${WHATSAPP}?text=${encodeURIComponent('Olá! Finalizei o pedido '+result.number+' no site e gostaria de combinar frete e pagamento.')}`;form.hidden=true;document.querySelector('#checkout-summary').hidden=true;document.querySelector('#order-success').hidden=false;cart.clear();renderCart();form.reset();updatePersonType();form.dispatchEvent(new Event('change'));requestKey=crypto.randomUUID();checkoutStep=1;dialog.scrollTop=0}catch(err){showError(err.message||'Não foi possível salvar. Confira sua conexão e tente novamente.')}finally{saving=false;button.disabled=false;button.textContent='Finalizar pedido no site'}});

function renderCheckoutSummary(){
 const total=subtotal(),retail=[...cart].reduce((s,[id,q])=>s+(getProduct(id).comparisonRetail??getProduct(id).retail)*q,0),saved=retail-total;
 document.querySelector('#checkout-units').textContent=[...cart.values()].reduce((a,b)=>a+b,0);
 document.querySelector('#checkout-retail').textContent=money(retail);
 document.querySelector('#checkout-subtotal').textContent=money(total);
 document.querySelector('#checkout-savings').textContent=money(saved);
 document.querySelector('#checkout-savings-percent').textContent=retail?((saved/retail)*100).toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'% de economia nos produtos':'';
 document.querySelector('#checkout-items').innerHTML=[...cart].map(([id,q])=>{const p=getProduct(id);return `<div class="checkout-item"><img src="assets/${id}.webp" alt="${p.name}" width="45" height="65"><div><b>${p.name}</b><span>${q} unidades · ${money(p.price)} / un.</span><strong>${money(p.price*q)}</strong></div></div>`}).join('');
}
function showStep(step){
 checkoutStep=step;
 if(step===2) scheduleShipping();
 const names=['identification','shipping','confirmation'];
 names.forEach((name,i)=>{const active=i+1===step,completed=i+1<step,card=document.querySelector('#step-'+name);card.classList.toggle('current',active);card.classList.toggle('locked',i+1>step);document.querySelector('#'+name+'-content').hidden=!active;const placeholder=document.querySelector('#'+name+'-placeholder');if(placeholder)placeholder.hidden=i+1<=step;const summary=document.querySelector('#'+name+'-summary');if(summary)summary.hidden=!completed;const edit=card.querySelector('.step-edit');if(edit)edit.hidden=!completed});
 document.querySelector('#identification-summary').textContent=[field('companyName').value,field('contactName').value,field('phone').value].filter(Boolean).join(' · ');
 const a=field('sameAddress').value==='yes'?readAddress('company'):readAddress('shipping');document.querySelector('#shipping-summary').textContent=a.street?`${a.street}, ${a.number} · ${a.city}/${a.state}`:'';
}
function validateSection(selector){const controls=[...document.querySelector(selector).querySelectorAll('input,select')];for(const control of controls){if(!control.checkValidity()){control.reportValidity();return false}}return true}
document.querySelector('#to-delivery').addEventListener('click',()=>{showCompany();if(!validateSection('#step-identification'))return;addressPreview();showStep(2);document.querySelector('#step-shipping').scrollIntoView({block:'nearest',behavior:'smooth'})});
document.querySelector('#to-confirmation').addEventListener('click',()=>{if(!validateSection('#step-shipping'))return;showStep(3);document.querySelector('#step-confirmation').scrollIntoView({block:'nearest',behavior:'smooth'})});
document.querySelectorAll('[data-step]').forEach(button=>button.addEventListener('click',()=>showStep(Number(button.dataset.step))));
form.addEventListener('invalid',e=>{const section=e.target.closest('.checkout-section');if(section){const ids=['step-identification','step-shipping','step-confirmation'];const step=ids.indexOf(section.id)+1;if(step)showStep(step)}},true);

function validateFirstInvalid(){for(const control of form.querySelectorAll('input,select')){if(!control.disabled&&!control.checkValidity()){const section=control.closest('.checkout-section');const step=['step-identification','step-shipping','step-confirmation'].indexOf(section?.id)+1;if(step)showStep(step);control.reportValidity();return false}}return true}
for(const suffix of ['Street','Number','District','City','State','Zip','Complement'])field('shipping'+suffix).disabled=true;

// Works from the selected delivery address and this cart. Quotes never change the amount of the order.
const shippingStatus=document.querySelector('#shipping-status');
const shippingList=document.querySelector('#shipping-quotes');
const retryShipping=document.querySelector('#retry-shipping');
let shippingKey='', shippingTimer, shippingRequest;
function showShippingSummary(best){
 document.querySelector('#summary-shipping').textContent=best==null?'A confirmar':'A partir de '+money(best);
 document.querySelector('#review-shipping').textContent=best==null?'Frete a confirmar, não incluído.':'Frete estimado a partir de '+money(best)+'. A equipe confirma o valor final.';
}
function scheduleShipping(force=false){
 if(!dialog.open && !cart.size)return;
 const zip=field(field('sameAddress').value==='no'?'shippingZip':'companyZip').value.replace(/\D/g,'');
 const items=[...cart].map(([id,quantity])=>({id,quantity}));
 const key=/^\d{8}$/.test(zip)&&items.length?JSON.stringify({zip,items}):'';
 if(!force&&shippingKey===key)return;
 shippingKey=key;
 clearTimeout(shippingTimer);
 shippingRequest?.abort();
 shippingList.replaceChildren();
 shippingList.hidden=true;
 retryShipping.hidden=true;
 showShippingSummary(null);
 shippingStatus.textContent=key?'Consultando valor e prazo…':'Informe o CEP para consultar o Melhor Envio.';
 if(!key)return;
 const controller=new AbortController();
 shippingRequest=controller;
 shippingTimer=setTimeout(async ()=>{
  try{
   if(!csrf)await session();
   if(controller.signal.aborted)return;
   const response=await fetch('/api/shipping/quotes',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:key,signal:controller.signal});
   if(response.status===403)csrf='';
   if(!response.ok)throw new Error('Cotação indisponível');
   const data=await response.json();
   if(controller.signal.aborted)return;
   if(!Array.isArray(data.quotes)||!data.quotes.length){
    shippingStatus.textContent=data.manual?'Para esse volume, a Kalops confirma o frete com você.':'Sem opções de frete automático para este CEP. A Kalops confirma o valor com você.';
    return;
   }
   for(const quote of data.quotes){
    const li=document.createElement('li');
    li.textContent=[quote.company,quote.service,money(quote.price),quote.deliveryDays?quote.deliveryDays+' dias úteis':''].filter(Boolean).join(' · ');
    shippingList.append(li);
   }
   shippingList.hidden=false;
   shippingStatus.textContent='Valores estimados pelo Melhor Envio. A Kalops confirma o frete final antes do pagamento.';
   showShippingSummary(data.quotes[0].price);
  }catch{
   if(controller.signal.aborted)return;
   shippingStatus.textContent='Não deu para cotar agora. Tente de novo ou continue para a Kalops confirmar o frete.';
   retryShipping.hidden=false;
  }
 },300);
}
retryShipping.addEventListener('click',()=>scheduleShipping(true));
form.addEventListener('input',e=>{if(e.target.name==='shippingZip'||e.target.name==='companyZip')scheduleShipping()});
form.addEventListener('change',e=>{if(e.target.name==='sameAddress'||e.target.name==='personType')scheduleShipping()});
