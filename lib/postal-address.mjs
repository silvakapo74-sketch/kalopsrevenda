const valid=/^\d{8}$/;
const uf=/^(?:AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/;
const trim=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
const providers=[
 {url:cep=>'https://viacep.com.br/ws/'+cep+'/json/',keys:['logradouro','bairro','localidade','uf'],status:(r,d)=>r.ok&&[true,'true'].includes(d?.erro)?'missing':null},
 {url:cep=>'https://brasilapi.com.br/api/cep/v2/'+cep,keys:['street','neighborhood','city','state'],status:r=>r.status===404?'missing':null}
];
const answer=(status,body)=>({status,body});
const unavailable=()=>answer(503,{error:'Consulta de CEP temporariamente indisponível. Tente novamente ou preencha o endereço manualmente.'});
export function createPostalLookup({transport=fetch,time=Date.now}={}){
 const cache=new Map(),inFlight=new Map();
 function save(cep,result){
  if(result.status===503)return;
  if(cache.size>=512)cache.delete(cache.keys().next().value);
  cache.set(cep,{result,until:time()+(result.status===404?300000:86400000)});
 }
 async function find(cep){
  let missing=0;
  for(const p of providers){
   try{
    const response=await transport(p.url(cep),{signal:AbortSignal.timeout(3300),redirect:'error',cache:'no-store',headers:{Accept:'application/json'}});
    const data=response.ok?await response.json():null;
    if(p.status(response,data)==='missing'){missing++;continue;}
    if(!response.ok||typeof data?.cep!=='string'||data.cep.replace('-','')!==cep)continue;
    const [street,district,city,state]=p.keys.map((key,i)=>trim(data[key],[160,100,100,2][i]));
    if(!city||!uf.test(state))continue;
    return answer(200,{street,district,city,state});
   }catch{ /* A slow or invalid provider must not prevent fallback. */ }
  }
  return missing===providers.length?answer(404,{error:'CEP não encontrado. Confira os 8 números ou preencha o endereço manualmente.'}):unavailable();
 }
 return async cep=>{
  if(typeof cep!=='string'||!valid.test(cep))return answer(400,{error:'Informe um CEP com 8 números.'});
  const hit=cache.get(cep);if(hit?.until>time())return hit.result;
  if(inFlight.has(cep))return inFlight.get(cep);
  if(inFlight.size>=24)return unavailable();
  const result=find(cep).then(r=>{save(cep,r);return r}).finally(()=>inFlight.delete(cep));
  inFlight.set(cep,result);
  return result;
 };
}
