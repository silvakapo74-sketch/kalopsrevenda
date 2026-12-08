import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../app/api/melhorenvio/callback/route.js';
const source='https://atacado.kalopscosmeticos.com.br/api/melhorenvio/callback';
const state='12345678-1234-1234-1234-123456789abc'.repeat(2);
test('o domínio oficial encaminha somente o retorno OAuth esperado',()=>{
 const r=GET(new Request(source+'?state='+state+'&code=ficticio&return_to=https://nao-usar.test'));
 assert.equal(r.status,303);
 const result=new URL(r.headers.get('location'));
 assert.equal(result.origin,'https://kalops-atacado.belzinho392.chatgpt.site');
 assert.equal(result.pathname,'/api/melhorenvio/callback');
 assert.deepEqual([...result.searchParams],[['state',state],['code','ficticio']]);
 assert.equal(r.headers.get('referrer-policy'),'no-referrer');
 assert.equal(r.headers.get('cache-control'),'no-store');
});
test('recusa estado ausente, inválido ou duplicado e aceita a recusa do provedor',()=>{
 for (const q of ['?code=x','?state=x&code=x','?state='+state+'&state=x&code=x','?state='+state+'&code=x&error=access_denied'])
  assert.equal(GET(new Request(source+q)).status,400);
 assert.equal(new URL(GET(new Request(source+'?state='+state+'&error=access_denied')).headers.get('location')).searchParams.get('error'),'access_denied');
});
