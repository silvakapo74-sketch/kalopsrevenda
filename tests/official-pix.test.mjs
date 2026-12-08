import test from 'node:test';
import assert from 'node:assert/strict';
import {officialPix} from '../lib/official-pix.mjs';
const base='https://atacado.kalopscosmeticos.com.br';
const id='12345678-1234-1234-1234-123456789abc';
const expiration=Date.now()+30*60*1000;
const p={email:'buyer@example.test',taxId:'52998224725',amount:0.01};
const config={KALOPS_OFFICIAL_PIX:'on',MERCADOPAGO_PIX_ACCESS_TOKEN:'APP_USR-this-is-a-fake-key-for-offline-testing'};
const request=(origin=base,body=p)=>new Request(base+'/api/orders/'+id+'/pix',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-CSRF-Token':'private-session','Cookie':'kalops_checkout='+ 'a'.repeat(72)},body:JSON.stringify(body)});
const guard=()=>assert.fail('unexpected outbound call');
test('Pix fica desligado sem a chave e recusa outra origem ou documento inválido',async()=>{
 assert.equal((await officialPix(request(),{config:{},reserve:guard,transport:guard})).status,503);
 assert.equal((await officialPix(request('https://fora.test'),{config,reserve:guard,transport:guard})).status,403);
 assert.equal((await officialPix(request(base,{...p,taxId:'00000000000'}),{config,reserve:guard,transport:guard})).status,400);
});
test('contato e documento vão só ao provedor; cobra total reservado e devolve QR sem redirecionar',async()=>{
 const resp=await officialPix(request(),{config,reserve:async req=>{
  assert.equal(new URL(req.url).pathname,'/api/orders/'+id+'/pix-reservation');
  assert.equal(await req.text(),'{}');assert.equal(req.headers.get('x-csrf-token'),'private-session');
  return Response.json({reference:id,number:'KAL-000007',amount:4750,collector:'123',expiresAt:expiration});
 },transport:async (url,options)=>{
  assert.equal(url,'https://api.mercadopago.com/v1/payments');assert.equal(options.headers['X-Idempotency-Key'],id);
  const pay=JSON.parse(options.body);assert.deepEqual(pay.payer,{email:p.email,identification:{type:'CPF',number:p.taxId}});assert.equal(pay.transaction_amount,47.5);
  assert.match(pay.notification_url,/^https:\/\/atacado\.kalopscosmeticos\.com\.br/);
  return Response.json({external_reference:id,live_mode:true,currency_id:'BRL',status:'pending',payment_method_id:'pix',collector_id:123,transaction_amount:47.5,point_of_interaction:{transaction_data:{qr_code:'000201test code without real funds',qr_code_base64:'iVBORw0KGgoFAKE=='}}},{status:201});
 }});
 assert.equal(resp.status,200);
 const body=await resp.json();assert.equal(body.method,'pix');assert.equal(body.amount,4750);assert.match(body.code,/^000201/);assert.ok(!Object.hasOwn(body,'url'));
});
