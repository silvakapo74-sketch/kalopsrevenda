import test from 'node:test';
import assert from 'node:assert/strict';
import {createPostalLookup} from '../lib/postal-address.mjs';
const via={cep:'01001-000',logradouro:'Praça da Sé',bairro:'Sé',localidade:'São Paulo',uf:'SP'};
const br={cep:'01001000',street:'Praça da Sé',neighborhood:'Sé',city:'São Paulo',state:'SP'};
const expected={street:'Praça da Sé',district:'Sé',city:'São Paulo',state:'SP'};
test('busca CEP válido e reaproveita consulta em andamento e cache',async()=>{
 let count=0;let lookup=createPostalLookup({transport:async()=>{count++;return Response.json(via)}});
 assert.deepEqual(await Promise.all([lookup('01001000'),lookup('01001000')]),[{status:200,body:expected},{status:200,body:expected}]);
 await lookup('01001000');assert.equal(count,1);
 assert.equal((await lookup('01001')).status,400);assert.equal(count,1);
});
test('usa o fallback quando o primeiro serviço falha ou responde CEP incorreto',async()=>{
 for(const result of [()=>{throw Error('timeout')},()=>Response.json({...via,cep:'01002-000'}),()=>Response.json({}, {status:503})]){
  let lookup=createPostalLookup({transport:async url=>url.includes('viacep')?result():Response.json(br)});
  assert.deepEqual(await lookup('01001000'),{status:200,body:expected});
 }
});
test('distingue CEP inexistente de indisponibilidade e preserva CEP sem rua',async()=>{
 let lookup=createPostalLookup({transport:async url=>url.includes('viacep')?Response.json({erro:'true'}):Response.json({}, {status:404})});
 assert.equal((await lookup('99999999')).status,404);
 lookup=createPostalLookup({transport:async url=>url.includes('viacep')?Response.json({erro:true}):Response.json({}, {status:500})});
 assert.equal((await lookup('99999999')).status,503);
 lookup=createPostalLookup({transport:async()=>Response.json({...via,logradouro:'',bairro:''})});
 assert.deepEqual((await lookup('01001000')).body,{street:'',district:'',city:'São Paulo',state:'SP'});
});
