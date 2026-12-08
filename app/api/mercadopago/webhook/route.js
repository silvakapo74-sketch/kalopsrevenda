import {createHmac,timingSafeEqual} from 'node:crypto';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const noCache={'Cache-Control':'no-store'};
const fail=(error,status)=>Response.json({error},{status,headers:noCache});

// The public endpoint verifies the provider's signature locally. It does not
// forward the notification or use its payload to mark any order as paid.
export function verifyMercadoPago(request,secret,now=Date.now()){
 const url=new URL(request.url),ids=url.searchParams.getAll('data.id');
 const rid=request.headers.get('x-request-id');
 const sig=request.headers.get('x-signature');
 if(!sig)return 'assinatura-ausente';
 if(sig.length>512||url.search.length>1024||ids.length>1||ids.some(id=>!/^\d{1,24}$/.test(id))||(rid&&!/^[A-Za-z0-9-]{1,120}$/.test(rid)))return 'campos-invalidos';
 const parts=sig.split(',').map(x=>x.trim());
 const time=parts.filter(x=>x.startsWith('ts='));
 const raw=parts.filter(x=>x.startsWith('v1='));
 if(time.length!==1||raw.length!==1||!/^(\d{10}|\d{13})$/.test(time[0].slice(3))||!/^[a-f0-9]{64}$/i.test(raw[0].slice(3))||(!rid&&!ids.length))return 'campos-invalidos';
 const ts=time[0].slice(3),milliseconds=Number(ts)*(ts.length===10?1000:1);
 if(Math.abs(now-milliseconds)>600000)return 'assinatura-expirada';
 const manifest=(ids.length?'id:'+ids[0]+';':'')+(rid?'request-id:'+rid+';':'')+'ts:'+ts+';';
 const expected=createHmac('sha256',secret).update(manifest).digest();
 return timingSafeEqual(expected,Buffer.from(raw[0].slice(3),'hex'))?'verificada':'assinatura-nao-confere';
}
export async function POST(request){
 const secret=process.env.MERCADOPAGO_WEBHOOK_SECRET?.trim();
 if(!secret)return fail('Recebimento ainda não configurado.',503);
 const length=Number(request.headers.get('content-length')||0);
 if(!Number.isFinite(length)||length>16384)return fail('Notificação muito longa.',413);
 const result=verifyMercadoPago(request,secret);
 console.info('mp-webhook',result);
 if(result!=='verificada')return fail('Notificação não autenticada.',401);
 return Response.json({accepted:true},{headers:noCache});
}
