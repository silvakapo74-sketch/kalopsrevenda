import test from 'node:test';
import assert from 'node:assert/strict';
import {GET} from '../app/admin/mercado-pago/route.js';
import {POST} from '../app/api/mercadopago/connect/route.js';
const host='https://atacado.kalopscosmeticos.com.br';
const request=(origin,body)=>new Request(host+'/api/mercadopago/connect',{method:'POST',headers:{origin,'content-type':'application/json',cookie:'private',authorization:'private'},body});
test('setup page never embeds a credential and disallows external content or frames', async()=>{
 const r=GET();assert.equal(r.headers.get('referrer-policy'),'no-referrer');assert.match(r.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 assert.match(await r.text(),/type="password"/);
});
test('secure proxy forwards only bounded same-origin requests and does not forward cookies', async()=>{
 const deny=()=>assert.fail('blocked request forwarded');
 assert.equal((await POST(request('https://other.test','{}'),deny)).status,403);
 assert.equal((await POST(request(host,'a'.repeat(5100)),deny)).status,413);
 const r=await POST(request(host,'{"invite":"test"}'),async(url,options)=>{
  assert.match(url,/^https:\/\/kalops-atacado\.belzinho392\.chatgpt\.site\/api\/mercadopago\/connect$/);
  assert.deepEqual(Object.keys(options.headers),['Content-Type']);
  assert.equal(Buffer.from(options.body).toString(),'{"invite":"test"}');
  return Response.json({configured:true});
 });
 assert.equal(r.status,200);
});
