import test from 'node:test';
import assert from 'node:assert/strict';
import {GET} from '../app/api/olist/callback/route.js';
const host='atacado.kalopscosmeticos.com.br';
const args='?state='+('a'.repeat(64))+'&code=mock-code-01';
test('aceita só domínio oficial e não repassa código na URL',async()=>{
 assert.equal((await GET(new Request('https://example.com/api/olist/callback'+args))).status,404);
 assert.equal((await GET(new Request('https://'+host+'/api/olist/callback?code=mock-code-01'))).status,400);
 const previous=globalThis.fetch;
 try{
  globalThis.fetch=async (url,options)=>{
   assert.equal(url,'https://kalops-atacado.belzinho392.chatgpt.site/api/olist/oauth/complete');
   assert.equal(options.method,'POST');assert.equal(options.headers.Origin,'https://'+host);
   assert.equal(JSON.parse(options.body).code,'mock-code-01');
   return Response.json({connected:true});
  };
  const r=await GET(new Request('http://localhost/api/olist/callback'+args,{headers:{host}}));
  assert.equal(r.status,303);assert.equal(r.headers.get('location'),'https://'+host+'/admin?olist=connected');
 }finally{globalThis.fetch=previous}
});
