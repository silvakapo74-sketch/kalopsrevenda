import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {productionPixProbe} from '../lib/pix-production-probe.mjs';
const key='8'.repeat(64),ref='12345678-1234-1234-1234-123456789abc';
const now=Date.now(),env={KALOPS_PIX_PROBE_REF:ref,KALOPS_PIX_PROBE_HASH:createHash('sha256').update(key).digest('hex'),KALOPS_PIX_PROBE_UNTIL:String(now+60000),MERCADOPAGO_PIX_ACCESS_TOKEN:'APP_USR-this-is-a-fake-key-for-offline-testing'};
const req=(host,k=key)=>new Request('https://'+host+'/api/mercadopago/pix-verificacao',{method:'POST',headers:{'X-Kalops-Pix-Probe':k},body:'{"amount":99999}'});
test('validar no domínio oficial emite apenas uma intenção fixa de R$1 com chave de idempotência fixa',async()=>{
 const result=await productionPixProbe(req('atacado.kalopscosmeticos.com.br'),{env,now,transport:async(url,options)=>{
  if(url.endsWith('/users/me'))return Response.json({id:3214954617,site_id:'MLB',email:'owner@example.test'});
  assert.equal(url,'https://api.mercadopago.com/v1/payments');assert.equal(options.headers['X-Idempotency-Key'],ref);
  const body=JSON.parse(options.body);assert.equal(body.transaction_amount,1);assert.equal(body.external_reference,ref);assert.equal(body.payer.email,'owner@example.test');
  return Response.json({external_reference:ref,transaction_amount:1,currency_id:'BRL',status:'pending',live_mode:true,point_of_interaction:{transaction_data:{qr_code:'000201fake',qr_code_base64:'iVBORw0KGgoFAKE'}}},{status:201});
 }});
 const j=await result.json();assert.equal(j.providerStatus,201);assert.equal(j.qr,true);assert.equal(j.copyPaste,true);assert.equal(j.paymentStatus,'pending');
});
test('não usa a credencial em host não autorizado ou sem chave correta',async()=>{
 const dep={env,now,transport:()=>assert.fail('should not call payment provider')};
 assert.equal((await productionPixProbe(req('outra-loja.test'),dep)).status,404);
 assert.equal((await productionPixProbe(req('atacado.kalopscosmeticos.com.br','0'.repeat(64)),dep)).status,404);
});
test('aceita servidor interno apenas quando o Host público continua sendo o Atacado',async()=>{
 const unavailable={env:{...env,MERCADOPAGO_PIX_ACCESS_TOKEN:''},now,transport:()=>assert.fail('no provider request')};
 const make=host=>new Request('http://localhost:10000/api/mercadopago/pix-verificacao',{method:'POST',headers:{Host:host,'X-Kalops-Pix-Probe':key}});
 assert.equal((await productionPixProbe(make('atacado.kalopscosmeticos.com.br'),unavailable)).status,503);
 assert.equal((await productionPixProbe(make('kalops-atacado.onrender.com'),unavailable)).status,404);
});
