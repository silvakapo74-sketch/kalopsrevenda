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
form.addEventListener('submit',async e=>{e.preventDefault();if(saving)return;if(checkoutStep<3){document.querySelector(checkoutStep===1?'#to-delivery':'#to-confirmation').click();return}showCompany();if(!validateFirstInvalid())return;if(!cart.size){showError('Adicione pelo menos um produto.');return}showError('');saving=true;const button=document.querySelector('#place-order');button.disabled=true;button.textContent='Salvando pedido…';try{await session();const companyAddress=readAddress('company');const data={requestKey,consent:field('consent').checked,customer:{taxId:field('taxId').value,companyName:field('companyName').value,alias:field('alias').value,contactName:field('contactName').value,phone:field('phone').value,...(shippingFlow==='pix'&&shippingChoice?{email:field('pixEmail').value.trim()}:{}),companyAddress},address:field('sameAddress').value==='yes'?companyAddress:readAddress('shipping'),items:[...cart].map(([id,quantity])=>({id,quantity}))};if(shippingChoice)data.shippingSelection=shippingChoice;
const r=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(data)});
const result=await r.json();
if(!r.ok){
 if(r.status===409&&shippingChoice){showStep(2);scheduleShipping(true);shippingStatus.textContent='O frete mudou. Confira as novas opções antes de continuar.';return;}
 throw new Error(result.error||'Não foi possível salvar o pedido.');
}
pixBuyer=result.payment_available&&result.payment_method==='pix'?{id:result.public_id,email:field('pixEmail').value.trim(),taxId:data.customer.taxId}:null;
cart.clear();renderCart();form.reset();updatePersonType();form.dispatchEvent(new Event('change'));requestKey=crypto.randomUUID();checkoutStep=1;
showReceipt(result);
if(result.payment_available)await beginPayment();
}catch(err){showError(err.message||'Não foi possível salvar. Confira sua conexão e tente novamente.')}finally{saving=false;button.disabled=false;button.textContent=shippingChoice?'Ir para pagamento':'Finalizar pedido no site'}});


function renderCheckoutSummary(){
 document.querySelector('#review-total').textContent=money(subtotal()+(shippingChoice?.price??0));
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
function validateSection(selector){const controls=[...document.querySelector(selector).querySelectorAll('input,select')];for(const control of controls){if(!control.disabled&&!control.checkValidity()){control.reportValidity();return false}}return true}
document.querySelector('#to-delivery').addEventListener('click',()=>{showCompany();if(!validateSection('#step-identification'))return;addressPreview();showStep(2);document.querySelector('#step-shipping').scrollIntoView({block:'nearest',behavior:'smooth'})});
document.querySelector('#to-confirmation').addEventListener('click',()=>{if(!validateSection('#step-shipping'))return;showStep(3);document.querySelector('#step-confirmation').scrollIntoView({block:'nearest',behavior:'smooth'})});
document.querySelectorAll('[data-step]').forEach(button=>button.addEventListener('click',()=>showStep(Number(button.dataset.step))));
form.addEventListener('invalid',e=>{const section=e.target.closest('.checkout-section');if(section){const ids=['step-identification','step-shipping','step-confirmation'];const step=ids.indexOf(section.id)+1;if(step)showStep(step)}},true);

function validateFirstInvalid(){for(const control of form.querySelectorAll('input,select')){if(!control.disabled&&!control.checkValidity()){const section=control.closest('.checkout-section');const step=['step-identification','step-shipping','step-confirmation'].indexOf(section?.id)+1;if(step)showStep(step);control.reportValidity();return false}}return true}
for(const suffix of ['Street','Number','District','City','State','Zip','Complement'])field('shipping'+suffix).disabled=true;

// CEP and cart quantity changes invalidate the selected delivery service.
const shippingStatus=document.querySelector('#shipping-status');
const shippingList=document.querySelector('#shipping-quotes');
const retryShipping=document.querySelector('#retry-shipping');
const reviewButton=document.querySelector('#to-confirmation');
let shippingKey='', shippingTimer, shippingRequest, shippingChoice=null, paying=false, paymentFlow='', receiptPixOrder='';
let shippingFlow='',pixBuyer=null;
function showShippingSummary(best){
 const confirmed=shippingChoice!==null;
 const needsEmail=confirmed&&shippingFlow==='pix';
 document.querySelector('#checkout-pix-details').hidden=!needsEmail;
 field('pixEmail').disabled=!needsEmail;field('pixEmail').required=needsEmail;
 document.querySelector('#summary-shipping').textContent=confirmed?money(best):best==null?'A confirmar':'A partir de '+money(best);
 document.querySelector('#review-label').textContent=confirmed?'Total com frete':'Subtotal dos produtos';
 document.querySelector('#review-total').textContent=money(subtotal()+(confirmed?best:0));
 document.querySelector('#review-shipping').textContent=confirmed?'Frete escolhido: '+money(best):best==null?'Frete a confirmar, não incluído.':'Frete estimado a partir de '+money(best)+'. A equipe confirma o valor final.';
 document.querySelector('#payment-review-title').textContent=confirmed?(shippingFlow==='pix'?'Pagamento via Pix':'Pagamento com Mercado Pago'):'Pagamento com a equipe Kalops';
 document.querySelector('#payment-review-text').textContent=confirmed?(shippingFlow==='pix'?'O frete será conferido antes de gerar o QR Code.':'O frete será conferido antes de abrir o Mercado Pago.'):'A Kalops confirma o frete e as condições de pagamento. Nenhuma cobrança é feita agora.';
 document.querySelector('#place-order').textContent=confirmed?'Ir para pagamento':'Finalizar pedido no site';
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
 shippingChoice=null;shippingFlow='';
 shippingList.replaceChildren();
 shippingList.hidden=true;
 retryShipping.hidden=true;
 showShippingSummary(null);
 shippingStatus.textContent=key?'Consultando valor e prazo…':'Informe o CEP para consultar o Melhor Envio.';
 reviewButton.disabled=!!key;
 if(!key)return;
 const controller=new AbortController();
 shippingRequest=controller;
 shippingTimer=setTimeout(async ()=>{
  try{
   if(!csrf)await session();
   if(controller.signal.aborted)return;
   const response=await fetch('/api/shipping/quotes',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:key,signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});
   if(response.status===403)csrf='';
   if(!response.ok)throw new Error('Cotação indisponível');
   const data=await response.json();
   if(controller.signal.aborted)return;
   if(!Array.isArray(data.quotes)||!data.quotes.length){
    shippingStatus.textContent=data.manual?'Para esse volume, a Kalops confirma o frete com você.':'Sem opções de frete automático para este CEP. A Kalops confirma o valor com você.';
    return;
   }
   const online=data.payment_ready===true;shippingFlow=online&&data.payment_method==='pix'?'pix':'';
   const cheapest=Math.min(...data.quotes.map(quote=>quote.price));
   for(const [i,quote] of data.quotes.entries()){
    const li=document.createElement('li'), card=document.createElement(online?'label':'div');
    card.className='shipping-rate';
    if(online){
     const pick=document.createElement('input');
     pick.type='radio';pick.name='shippingRate';pick.checked=i===0;
     pick.addEventListener('change',()=>{if(pick.checked){shippingChoice={id:quote.id,price:quote.price};showShippingSummary(quote.price)}});
     card.classList.add('shipping-rate-selectable');card.append(pick);
    }
    const details=document.createElement('span'), name=document.createElement('strong'), meta=document.createElement('span');
    details.className='shipping-rate-details';meta.className='shipping-rate-meta';
    name.textContent=[quote.company,quote.service===quote.company?'':quote.service].filter(Boolean).join(' · ')||'Entrega';
    meta.textContent=quote.deliveryDays?quote.deliveryDays+(quote.deliveryDays===1?' dia útil':' dias úteis'):'Prazo a confirmar';
    details.append(name,meta);
    const value=document.createElement('span'), price=document.createElement('strong');
    value.className='shipping-rate-value';price.textContent=money(quote.price);value.append(price);
    if(data.quotes.length>1&&quote.price===cheapest){const tag=document.createElement('small');tag.textContent='Menor preço';value.append(tag);}
    card.append(details,value);li.append(card);shippingList.append(li);
   }
   if(online)shippingChoice={id:data.quotes[0].id,price:data.quotes[0].price};
   shippingList.hidden=false;
   shippingStatus.textContent=online?'Escolha a entrega. O frete entra no total do pedido.':'Valores estimados pelo Melhor Envio. A Kalops confirma o frete final antes do pagamento.';
   showShippingSummary(data.quotes[0].price);
  }catch{
   if(controller.signal.aborted)return;
   shippingStatus.textContent='Não deu para cotar agora. Tente de novo ou continue para a Kalops confirmar o frete.';
   retryShipping.hidden=false;
  }finally{if(!controller.signal.aborted)reviewButton.disabled=false;}
 },300);
}
retryShipping.addEventListener('click',()=>scheduleShipping(true));
form.addEventListener('input',e=>{if(e.target.name==='shippingZip'||e.target.name==='companyZip')scheduleShipping()});
form.addEventListener('change',e=>{if(e.target.name==='sameAddress'||e.target.name==='personType')scheduleShipping()});

function showReceipt(result){
 proposalId=result.public_id;
 const priced=Number.isInteger(result.shipping), paid=result.status==='payment_approved';
 const receipt=document.querySelector('#order-success'),title=document.querySelector('#receipt-title');
 const wasHidden=receipt.hidden,wasPaid=receipt.classList.contains('receipt-paid');
 paymentFlow=result.payment_method==='pix'?'pix':'hosted';
 if(pixBuyer?.id!==result.public_id)pixBuyer=null;
 if(paid){pixBuyer=null;document.querySelector('#receipt-pix-tax').value='';document.querySelector('#receipt-pix-email').value='';}
 const showOnline=!paid&&result.payment_available;
 const hasPix=showOnline&&paymentFlow==='pix'&&receiptPixOrder===result.public_id;
 document.querySelector('#receipt-pix').hidden=!hasPix;
 document.querySelector('#receipt-pix-input').hidden=!showOnline||paymentFlow!=='pix'||hasPix||!!pixBuyer;
 receipt.classList.toggle('receipt-paid',paid);
 title.textContent=paid?'Obrigado pelo pagamento!':result.payment_available?'Aguardando pagamento':'Pedido recebido!';
 document.querySelector('#receipt-mark').textContent=paid?'✓':result.payment_available?'…':'✓';
 document.querySelector('#receipt-badge').hidden=!paid;
 document.querySelector('#receipt-next').hidden=!paid;
 document.querySelector('#receipt-number').textContent=result.number;
 document.querySelector('#receipt-label').textContent=priced?'Total com frete':'Subtotal dos produtos';
 document.querySelector('#receipt-total').textContent=money(result.subtotal+(priced?result.shipping:0));
 document.querySelector('#receipt-shipping').textContent=priced?'Frete: '+money(result.shipping):'Frete a confirmar.';
 document.querySelector('#receipt-description').textContent=paid?'Recebemos seu pagamento. Agora vamos preparar e embalar seu pedido.':result.payment_available?'Assim que o Mercado Pago confirmar, esta tela vai mostrar os próximos passos.':'Pedido salvo. A equipe Kalops confirma os próximos passos.';
 document.querySelector('#receipt-payment').hidden=!showOnline||hasPix;
 document.querySelector('#receipt-payment').textContent=paymentFlow==='pix'?'Gerar Pix':'Pagar com Mercado Pago';
 document.querySelector('#refresh-payment').hidden=paid||!result.payment_available;
 document.querySelector('#receipt-whatsapp').href='https://wa.me/'+WHATSAPP+'?text='+encodeURIComponent('Olá! Gostaria de falar sobre o pedido '+result.number+'.');
 const path='/checkout.html?pedido='+encodeURIComponent(proposalId);
 if(location.pathname+location.search!==path)history.replaceState(null,'',path);
 form.hidden=true;document.querySelector('#checkout-summary').hidden=true;receipt.hidden=false;
 if(!dialog.open)dialog.showModal();
 watchPixStatus(showOnline&&paymentFlow==='pix'?proposalId:'');
 if(wasHidden||wasPaid!==paid){dialog.scrollTop=0;title.focus({preventScroll:true});}
}
async function beginPayment(){
 if(paying||!proposalId)return;
 const e=document.querySelector('#receipt-pix-email');
 const pix=paymentFlow==='pix';
 const saved=pix&&pixBuyer?.id===proposalId?pixBuyer:null;
 const email=saved?saved.email:e.value.trim();
 const documentValue=saved?saved.taxId:document.querySelector('#receipt-pix-tax').value.trim();
 if(pix&&(!email||(!saved&&!e.checkValidity()))){document.querySelector('#payment-status').textContent='Informe um e-mail válido para gerar o Pix.';e.focus();return;}
 if(pix&&!/^(?:\d{11}|[A-Z0-9]{12}\d{2})$/i.test(documentValue.replace(/[.\/-]/g,''))){document.querySelector('#payment-status').textContent='Informe o CPF ou CNPJ do pagador.';document.querySelector('#receipt-pix-tax').focus();return;}
 paying=true;
 const status=document.querySelector('#payment-status'),btn=document.querySelector('#receipt-payment');
 btn.disabled=true;status.textContent=pix?'Gerando Pix…':'Abrindo Mercado Pago…';
 try{
  await session();
  const r=await fetch('/api/orders/'+encodeURIComponent(proposalId)+(pix?'/pix':'/payment'),{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(pix?{email,taxId:documentValue}:{} )});
  const data=await r.json();
  if(!r.ok)throw new Error(data.error||'Não foi possível iniciar o pagamento.');
  if(pix){
   if(data.method!=='pix')throw new Error('O Pix não está disponível para este pedido.');
   if(data.confirmed){await loadReceipt(proposalId);return;}
   displayPix(data);pixBuyer=null;status.textContent='Aguardando a confirmação do Pix.';return;
  }
  const next=new URL(data.url);
  if(next.protocol!=='https:'||!/(^|\.)mercadopago\.com(\.br)?$/.test(next.hostname)||next.username||next.password)throw new Error('O link recebido não é do Mercado Pago.');
  location.assign(next.href);
 }catch(e){status.textContent=e.message||'Tente abrir o Mercado Pago novamente.';}
 finally{btn.disabled=false;paying=false;}
}
function displayPix(data){
 const date=new Date(data.expiresAt);
 if(!/^000201[ -~]{20,1500}$/.test(data.code||'')||typeof data.image!=='string'||data.image.length>250000||!/^iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(data.image)||!Number.isFinite(date.valueOf())||date.valueOf()<=Date.now())throw new Error('O Pix retornado está indisponível ou expirado.');
 document.querySelector('#receipt-pix-image').src='data:image/png;base64,'+data.image;
 document.querySelector('#receipt-pix-code').value=data.code;
 document.querySelector('#receipt-pix-expiry').textContent='Válido até '+date.toLocaleString('pt-BR')+'.';
 document.querySelector('#receipt-pix-copy-status').textContent='';
 document.querySelector('#receipt-pix').hidden=false;
 document.querySelector('#receipt-pix-input').hidden=true;
 document.querySelector('#receipt-payment').hidden=true;
 receiptPixOrder=proposalId;
 watchPixStatus(proposalId);
}
document.querySelector('#receipt-pix-copy').addEventListener('click',async()=>{
 const code=document.querySelector('#receipt-pix-code'),status=document.querySelector('#receipt-pix-copy-status');
 if(!code.value)return;
 try{await navigator.clipboard.writeText(code.value);status.textContent='Código Pix copiado.';}
 catch{code.focus();code.select();status.textContent='Código selecionado. Copie pelo menu do seu aparelho.';}
});
async function loadReceipt(id){
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id||''))return false;
 const r=await fetch('/api/orders/'+encodeURIComponent(id));
 if(!r.ok)return false;
 showReceipt(await r.json());document.querySelector('#payment-status').textContent='';return true;
}
document.querySelector('#receipt-payment').addEventListener('click',beginPayment);
let watchId='',watchStarted=0,watchTimer,refreshing=null,lastStatusCheck=0;
function watchPixStatus(id){
 if(watchId===id)return;
 clearTimeout(watchTimer);watchId=id;watchStarted=Date.now();lastStatusCheck=0;
 if(id)schedulePixStatus();
}
function schedulePixStatus(){
 clearTimeout(watchTimer);
 const elapsed=Date.now()-watchStarted;
 if(!watchId||elapsed>=30*60*1000)return;
 watchTimer=setTimeout(async()=>{
  const id=watchId;
  if(id&&dialog.open&&!document.hidden)await refreshPaymentStatus(true);
  if(watchId===id)schedulePixStatus();
 },elapsed<90000?8000:25000);
}
async function refreshPaymentStatus(automatic){
 const id=proposalId;if(!id)return false;
 if(automatic&&(!watchId||Date.now()-watchStarted>=30*60*1000||Date.now()-lastStatusCheck<4000))return false;
 if(refreshing?.id===id)return refreshing.promise;
 lastStatusCheck=Date.now();
 const promise=(async()=>{
  try{
   const r=await fetch('/api/orders/'+encodeURIComponent(id),{cache:'no-store',signal:AbortSignal.timeout(24000)});
   if(!r.ok)throw new Error('Status indisponível');
   const result=await r.json();
   if(proposalId!==id||!dialog.open||result.public_id!==id)return false;
   showReceipt(result);
   const status=document.querySelector('#payment-status');
   if(result.status==='payment_approved')status.textContent='';
   else if(!automatic&&receiptPixOrder===id)status.textContent='Aguardando a confirmação do Pix.';
   return true;
  }catch{
   if(!automatic&&proposalId===id)document.querySelector('#payment-status').textContent='Não foi possível atualizar o pedido agora.';
   return false;
  }
 })();
 refreshing={id,promise};
 try{return await promise}finally{if(refreshing?.promise===promise)refreshing=null;}
}
document.querySelector('#refresh-payment').addEventListener('click',()=>refreshPaymentStatus(false));
dialog.addEventListener('close',()=>watchPixStatus(''));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&dialog.open&&watchId===proposalId)void refreshPaymentStatus(true);});
