const upstream='https://kalops-atacado.belzinho392.chatgpt.site/api/mercadopago/connect';
const origin='https://atacado.kalopscosmeticos.com.br';
const noCache={'Cache-Control':'no-store'};
const fail=(error,status)=>Response.json({error},{status,headers:noCache});
export async function POST(request,transport=fetch){
 if(typeof transport!=='function')transport=fetch;
 if(request.headers.get('origin')!==origin||request.headers.get('sec-fetch-site')==='cross-site')return fail('Abra a página de conexão da Kalops.',403);
 if(!request.headers.get('content-type')?.startsWith('application/json'))return fail('Formato inválido.',415);
 const reader=request.body?.getReader();if(!reader)return fail('Dados inválidos.',400);
 let size=0,chunks=[];
 try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();return fail('Dados muito longos.',413)}chunks.push(value);}}
 catch{return fail('Dados inválidos.',400);}
 const data=new Uint8Array(size);let i=0;for(const c of chunks){data.set(c,i);i+=c.byteLength;}
 try{
  const r=await transport(upstream,{method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(13000),headers:{'Content-Type':'application/json'},body:data});
  return new Response(r.body,{status:r.status,headers:{...noCache,'Content-Type':'application/json'}});
 }catch{return fail('Não foi possível conectar agora.',503);}
}
