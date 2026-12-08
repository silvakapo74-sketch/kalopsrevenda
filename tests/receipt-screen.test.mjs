import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const checkout=fs.readFileSync(new URL('../public/checkout.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../public/checkout.html',import.meta.url),'utf8');
const fn=checkout.slice(checkout.indexOf('function showReceipt(result)'),checkout.indexOf('async function beginPayment()'));
function show(status,payment_available,payment_method,pixBuyer=null){
 const els=new Map();
 const node=id=>{
  if(!els.has(id)){
   assert.ok(html.includes('id="'+id.slice(1)+'"'),id);
   const classes=new Set();
   els.set(id,{hidden:true,focus(){},classList:{contains:n=>classes.has(n),toggle:(n,on)=>on?classes.add(n):classes.delete(n)}});
  }
  return els.get(id);
 };
 const context={pixBuyer,watchPixStatus(){},field:()=>({value:''}),paymentFlow:'',receiptPixOrder:'',document:{querySelector:node},location:{pathname:'/checkout.html',search:''},history:{replaceState(){}},form:{},dialog:{open:true},money:n=>String(n),result:{public_id:'d',number:'KAL-000001',subtotal:1900,shipping:1000,status,payment_available,payment_method},WHATSAPP:'0'};
 vm.runInNewContext(fn+'\nshowReceipt(result)',context);
 return node;
}
test('pagamento confirmado abre tela de obrigado e não mostra botão de pagar',()=>{
 const node=show('payment_approved',true);
 assert.equal(node('#receipt-title').textContent,'Obrigado pelo pagamento!');
 assert.match(node('#receipt-description').textContent,/embalar/);
 assert.equal(node('#receipt-next').hidden,false);
 assert.equal(node('#receipt-payment').hidden,true);
 assert.equal(node('#receipt-total').textContent,'2900');
});
test('pendente não agradece pagamento nem informa que está embalando',()=>{
 const node=show('awaiting_payment',true);
 assert.equal(node('#receipt-title').textContent,'Aguardando pagamento');
 assert.equal(node('#receipt-next').hidden,true);
 assert.equal(node('#receipt-payment').hidden,false);
});
test('pedido manual também não recebe confirmação de pagamento',()=>{
 const node=show('received',false);
 assert.equal(node('#receipt-title').textContent,'Pedido recebido!');
 assert.equal(node('#receipt-badge').hidden,true);
 assert.equal(node('#receipt-payment').hidden,true);
});

test('pedido elegível a Pix propõe gerar o código dentro da loja',()=>{
 const node=show('awaiting_payment',true,'pix');
 assert.equal(node('#receipt-pix-input').hidden,false);
 assert.equal(node('#receipt-pix').hidden,true);
 assert.equal(node('#receipt-payment').textContent,'Gerar Pix');
});

test('Pix iniciado no checkout não pede os dados novamente na tela do pedido',()=>{
 const node=show('awaiting_payment',true,'pix',{id:'d'});
 assert.equal(node('#receipt-pix-input').hidden,true);
 assert.equal(node('#receipt-payment').hidden,false);
});

test('geração usa dados do próprio pedido e pode tentar de novo sem redigitar',async()=>{
 const begin=checkout.slice(checkout.indexOf('async function beginPayment()'),checkout.indexOf('function displayPix(data)'));
 const nodes=new Map();
 let body,calls=0;
 const context={paymentFlow:'pix',paying:false,proposalId:'d',pixBuyer:{id:'d',email:'teste@example.com',taxId:'123.456.789-09'},csrf:'csrf',session:async()=>{},displayPix(){},document:{querySelector(id){if(!nodes.has(id))nodes.set(id,{value:''});return nodes.get(id)}},fetch:async(url,options)=>{
  assert.equal(url,'/api/orders/d/pix');
  body=JSON.parse(options.body);
  calls++;
  return {ok:calls===2,json:async()=>calls===1?{error:'Tente outra vez.'}:{method:'pix'}};
 }};
 await vm.runInNewContext(begin+'\nbeginPayment()',context);
 assert.equal(context.pixBuyer.id,'d');
 await vm.runInNewContext(begin+'\nbeginPayment()',context);
 assert.deepEqual(body,{email:'teste@example.com',taxId:'123.456.789-09'});
 assert.equal(context.pixBuyer,null);
});

test('atualização consulta o pedido e exibe a confirmação sem clique',async()=>{
 const code=checkout.slice(checkout.indexOf("let watchId="),checkout.indexOf("document.querySelector('#refresh-payment').addEventListener"));
 let displayed,timer,cleared=false;
 const context={proposalId:'d',dialog:{open:true},document:{hidden:false,querySelector(){return {}}},AbortSignal,setTimeout(fn,ms){assert.equal(ms,8000);timer=fn;return 1},clearTimeout(){cleared=true},showReceipt(r){displayed=r;context.watchPixStatus('')},fetch:async(url)=>{
  assert.equal(url,'/api/orders/d');return {ok:true,json:async()=>({public_id:'d',status:'payment_approved'})};
 }};
 vm.runInNewContext(code+"\nwatchPixStatus('d')",context);
 await timer();
 assert.equal(displayed.status,'payment_approved');
 assert.equal(cleared,true);
});
