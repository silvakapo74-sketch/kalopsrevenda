const host='atacado.kalopscosmeticos.com.br';
const orders='https://kalops-atacado.belzinho392.chatgpt.site/api/olist/oauth/complete';
const base={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Type':'text/plain; charset=utf-8'};
export const dynamic='force-dynamic';
export const runtime='nodejs';
const done=(s,t)=>new Response(t,{status:s,headers:base});
export async function GET(request){
 const url=new URL(request.url);
 if((request.headers.get('host')||url.host)!==host)return done(404,'Recurso indisponível.');
 const states=url.searchParams.getAll('state'),codes=url.searchParams.getAll('code');
 if(url.searchParams.has('error'))return done(400,'A autorização da Olist não foi concluída. Volte ao painel do Atacado.');
 if(states.length!==1||codes.length!==1||!/^[a-f\d]{64}$/.test(states[0])||!/^[A-Za-z0-9._~-]{8,2000}$/.test(codes[0]))return done(400,'Retorno da Olist inválido. Volte ao painel do Atacado.');
 try{
  const res=await fetch(orders,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://'+host},body:JSON.stringify({state:states[0],code:codes[0]}),signal:AbortSignal.timeout(22000),redirect:'error',cache:'no-store'});
  if(!res.ok){
   if(res.status===422)return done(422,'O CNPJ autorizado não corresponde ao emissor do Atacado.');
   return done(502,'Não foi possível validar a conta Olist. Volte ao painel do Atacado e tente novamente.');
  }
  if((await res.json()).connected!==true)return done(502,'A conexão não foi confirmada. Volte ao painel do Atacado.');
  return new Response(null,{status:303,headers:{...base,Location:'https://'+host+'/admin?olist=connected'}});
 }catch{return done(502,'Não foi possível concluir a autorização. Volte ao painel do Atacado.');}
}
