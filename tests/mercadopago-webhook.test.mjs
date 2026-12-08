import test from 'node:test';
import assert from 'node:assert/strict';
import {POST} from '../app/api/mercadopago/webhook/route.js';
const origin='https://atacado.kalopscosmeticos.com.br/api/mercadopago/webhook';
const headers={'x-signature':'ts=1234567890,v1=test','x-request-id':'test','cookie':'sensitive','authorization':'do-not-forward'};
const payload='{"type":"payment","data":{"id":"123456"}}';
test('public webhook relays only payment headers and does not change the signature inputs',async()=>{
 const query='?data.id=123456&type=payment';
 const r=await POST(new Request(origin+query,{method:'POST',headers,body:payload}), async (url,options)=>{
  assert.equal(url,'https://kalops-atacado.belzinho392.chatgpt.site/api/mercadopago/webhook'+query);
  const h=new Headers(options.headers);
  assert.equal(h.get('x-signature'),headers['x-signature']);assert.equal(h.get('x-request-id'),headers['x-request-id']);
  assert.equal(h.get('cookie'),null);assert.equal(h.get('authorization'),null);
  assert.equal(Buffer.from(options.body).toString(),payload);
  return Response.json({accepted:true});
 });
 assert.equal(r.status,200);
});
test('invalid notifications never reach the orders server',async()=>{
 const blocked=()=>assert.fail('invalid input was forwarded');
 assert.equal((await POST(new Request(origin,{method:'POST',body:payload}),blocked)).status,401);
 assert.equal((await POST(new Request(origin+'?data.id=1&data.id=2',{method:'POST',headers,body:payload}),blocked)).status,401);
 assert.equal((await POST(new Request(origin+'?data.id=1',{method:'POST',headers,body:'a'.repeat(17000)}),blocked)).status,413);
});
