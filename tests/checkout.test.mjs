import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutRequest } from '../lib/checkout-service.mjs';

const base = 'https://atacado.test';
const post = (path, origin) => new Request(base + path, {
  method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: '{}'
});

test('filtra as rotas e exige a origem da loja ao alterar dados', async () => {
  const blocked = () => assert.fail('A requisição deveria parar na loja');
  assert.equal((await checkoutRequest(post('/api/orders', 'https://outra.test'), blocked)).status, 403);
  assert.equal((await checkoutRequest(new Request(base + '/api/admin/orders'), blocked)).status, 404);
});

test('compartilha somente o cookie do checkout e conserva o PDF e o nome do arquivo', async () => {
  const token = 'a'.repeat(72);
  const path = '/api/orders/' + 'b'.repeat(36) + '/proposal.pdf';
  const req = new Request(base + path, { headers: { Cookie: 'outro=1; kalops_checkout=' + token } });
  const result = await checkoutRequest(req, async (url, options) => {
    assert.equal(new URL(url).pathname, path);
    assert.equal(options.headers.get('cookie'), 'kalops_checkout=' + token);
    return new Response('%PDF-1.4', { headers: {
      'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="proposta.pdf"'
    } });
  });
  assert.equal(result.headers.get('content-type'), 'application/pdf');
  assert.ok(result.headers.get('content-disposition').includes('proposta.pdf'));
  assert.equal(await result.text(), '%PDF-1.4');
});

test('conserva o cookie de sessão do pedido e descarta cookies da plataforma', async () => {
  const result = await checkoutRequest(post('/api/session', base), async (url, options) => {
    assert.equal(options.headers.get('origin'), new URL(url).origin);
    const headers = new Headers();
    headers.append('set-cookie', 'plataforma=xyz; Secure');
    headers.append('set-cookie', 'kalops_checkout=abc; HttpOnly; Secure; SameSite=Lax; Path=/');
    return Response.json({ csrf: 'teste' }, { headers });
  });
  assert.equal(result.headers.getSetCookie().length, 1);
  assert.match(result.headers.get('set-cookie'), /^kalops_checkout=.*HttpOnly/);
});

test('proxy da cotação só aceita a loja e encaminha apenas sessão e CSRF', async () => {
  const path='/api/shipping/quotes';
  assert.equal((await checkoutRequest(post(path,'https://fora.test'),()=>assert.fail('Origem externa'))).status,403);
  const payload={zip:'01001000',items:[{id:'leave',quantity:10}]};
  const token='a'.repeat(72);
  const request=new Request(base+path,{method:'POST',body:JSON.stringify(payload),headers:{origin:base,'content-type':'application/json','x-csrf-token':'teste',cookie:'kalops_checkout='+token+'; outra=abc'}});
  const res=await checkoutRequest(request,async(url,options)=>{
    assert.equal(new URL(url).pathname,path);
    assert.equal(options.headers.get('x-csrf-token'),'teste');
    assert.equal(options.headers.get('cookie'),'kalops_checkout='+token);
    assert.deepEqual(await new Response(options.body).json(),payload);
    return Response.json({estimated:true,quotes:[]});
  });
  assert.equal((await res.json()).estimated,true);
});

test('somente a sessão da loja pode abrir o pagamento de um pedido válido',async()=>{
 const id='12345678-1234-1234-1234-123456789abc';
 const endpoint='/api/orders/'+id+'/payment';
 assert.equal((await checkoutRequest(post(endpoint,'https://fora.test'),()=>assert.fail('Origem externa'))).status,403);
 assert.equal((await checkoutRequest(post('/api/orders/nao-e-um-pedido/payment',base),()=>assert.fail('Pedido inválido'))).status,404);
 const r=await checkoutRequest(post(endpoint,base),async(url,options)=>{
  assert.equal(new URL(url).pathname,endpoint);
  assert.equal(options.method,'POST');
  return Response.json({url:'https://sandbox.mercadopago.com.br/checkout/teste'});
 });
 assert.equal(r.status,200);
});
