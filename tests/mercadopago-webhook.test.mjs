import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {POST,verifyMercadoPago} from '../app/api/mercadopago/webhook/route.js';
const path='https://atacado.kalopscosmeticos.com.br/api/mercadopago/webhook';
const secret='secret-only-for-simulation';
const now=1765000000000;
function req(id,rid,key=secret,ms=now,seconds=false){
 const ts=String(seconds?Math.floor(ms/1000):ms);
 const manifest=(id?'id:'+id+';':'')+(rid?'request-id:'+rid+';':'')+'ts:'+ts+';';
 const sig=createHmac('sha256',key).update(manifest).digest('hex');
 return new Request(path+(id?'?data.id='+id:''),{method:'POST',headers:{'x-signature':'ts='+ts+',v1='+sig,...(rid?{'x-request-id':rid}:{})},body:'{}'});
}
test('valida a assinatura no domínio oficial em segundos e milissegundos',()=>{
 assert.equal(verifyMercadoPago(req('123456','solicitacao-1'),secret,now),'verificada');
 assert.equal(verifyMercadoPago(req('123456','solicitacao-1',secret,now,true),secret,now),'verificada');
 assert.equal(verifyMercadoPago(req('','solicitacao-2'),secret,now),'verificada');
});
test('rejeita assinaturas expiradas, forjadas, ausentes ou alteradas',()=>{
 assert.equal(verifyMercadoPago(req('123456','solicitacao-1','outra'),secret,now),'assinatura-nao-confere');
 assert.equal(verifyMercadoPago(req('123456','solicitacao-1',secret,now-600001),secret,now),'assinatura-expirada');
 assert.equal(verifyMercadoPago(new Request(path,{method:'POST'}),secret,now),'assinatura-ausente');
 assert.equal(verifyMercadoPago(new Request(path+'?data.id=1&data.id=2',req('1','solicitacao-1')),secret,now),'campos-invalidos');
});
test('sem segredo o endpoint não confirma nenhum aviso',async()=>{
 delete process.env.MERCADOPAGO_WEBHOOK_SECRET;
 assert.equal((await POST(req('123456','solicitacao-1'))).status,503);
});
