const ordersWebhook='https://kalops-atacado.belzinho392.chatgpt.site/api/mercadopago/webhook';
const max=16384;
const noCache={'Cache-Control':'no-store','Content-Type':'application/json'};
export const dynamic='force-dynamic';

export async function POST(req, transport=fetch){
 if(typeof transport!=='function')transport=fetch; // Next provides route context as the second argument.
 const input=new URL(req.url);
 const sig=req.headers.get('x-signature'), id=req.headers.get('x-request-id');
 if(input.search.length>1024||!sig||!id||sig.length>512||id.length>120||input.searchParams.getAll('data.id').length!==1)return Response.json({error:'Notificação inválida.'},{status:401,headers:noCache});
 const reader=req.body?.getReader();
 const chunks=[];let size=0;
 if(reader){
  try{
   for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return Response.json({error:'Notificação muito longa.'},{status:413,headers:noCache})}chunks.push(value);}
  }catch{return Response.json({error:'Notificação inválida.'},{status:400,headers:noCache});}
 }
 const body=new Uint8Array(size);let offset=0;for(const c of chunks){body.set(c,offset);offset+=c.byteLength}
 try{
  const target=new URL(ordersWebhook);target.search=input.search;
  const r=await transport(target.href,{method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(22000),headers:{'Content-Type':'application/json','X-Signature':sig,'X-Request-Id':id},body});
  return new Response(r.body,{status:r.status,headers:noCache});
 }catch{return Response.json({error:'Não foi possível encaminhar a notificação.'},{status:502,headers:noCache});}
}
