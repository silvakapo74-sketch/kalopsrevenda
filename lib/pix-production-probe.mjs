import {createHash,timingSafeEqual} from 'node:crypto';
const noCache={'Cache-Control':'no-store'};
const fail=(message,status)=>Response.json({error:message},{status,headers:noCache});
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const provider='https://api.mercadopago.com';
export async function productionPixProbe(request,{env=process.env,transport=fetch,now=Date.now()}={}){
 const key=request.headers.get('x-kalops-pix-probe')||'',hash=env.KALOPS_PIX_PROBE_HASH||'';
 const num=Number(env.KALOPS_PIX_PROBE_UNTIL);
 const ref=env.KALOPS_PIX_PROBE_REF||'';
 // The framework may build Request.url from its internal listener. Render supplies the public Host.
 const requestHost=request.headers.get('host')?.trim().toLowerCase();
 const atCanonicalHost=requestHost?requestHost==='atacado.kalopscosmeticos.com.br':new URL(request.url).hostname==='atacado.kalopscosmeticos.com.br';
 if(!atCanonicalHost||
  !/^[a-f0-9]{64}$/.test(key)||!/^[a-f0-9]{64}$/.test(hash)||!Number.isSafeInteger(num)||num<=now||!uuid.test(ref)||
  !timingSafeEqual(createHash('sha256').update(key).digest(),Buffer.from(hash,'hex')))return fail('Verificação indisponível.',404);
 const token=env.MERCADOPAGO_PIX_ACCESS_TOKEN?.trim();
 if(!token||!/^APP_USR-[A-Za-z0-9-]{25,170}$/.test(token))return fail('A credencial de produção não está configurada.',503);
 const auth={Authorization:'Bearer '+token,Accept:'application/json'};
 try{
  const ar=await transport(provider+'/users/me',{headers:auth,signal:AbortSignal.timeout(9000),redirect:'error'});
  if(!ar.ok)return fail('Não confirmei a conta vendedora.',422);
  const owner=await ar.json();
  if(owner.site_id!=='MLB'||String(owner.id)!=='3214954617'||typeof owner.email!=='string'||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(owner.email))return fail('A credencial não corresponde à conta Kalops esperada.',422);
  const payer={email:owner.email};
  const ident=owner.identification;
  if(ident&&['CPF','CNPJ'].includes(ident.type)&&/^\d{11,14}$/.test(String(ident.number).replace(/\D/g,'')))payer.identification={type:ident.type,number:String(ident.number).replace(/\D/g,'')};
  const r=await transport(provider+'/v1/payments',{method:'POST',headers:{...auth,'Content-Type':'application/json','X-Idempotency-Key':ref},signal:AbortSignal.timeout(18000),redirect:'error',
    body:JSON.stringify({transaction_amount:1,payment_method_id:'pix',description:'Kalops Atacado - verificação Pix R$ 1 (não pagar)',external_reference:ref,date_of_expiration:new Date(num+3600000).toISOString(),payer})});
  const data=await r.json();
  const norm=x=>typeof x==='string'&&/^[A-Za-z0-9_. -]{1,75}$/.test(x)?x:null;
  if(!r.ok)return Response.json({providerStatus:r.status,providerError:norm(data.error),providerCodes:Array.isArray(data.cause)?data.cause.map(x=>norm(String(x?.code))).filter(Boolean).slice(0,8):[],generated:false},{headers:noCache});
  const qr=data.point_of_interaction?.transaction_data;
  return Response.json({providerStatus:r.status,requestMatches:data.external_reference===ref,amount:data.transaction_amount,currency:data.currency_id,paymentStatus:data.status,live:data.live_mode===true,qr:typeof qr?.qr_code_base64==='string'&&qr.qr_code_base64.startsWith('iVBORw0KGgo'),copyPaste:typeof qr?.qr_code==='string'&&qr.qr_code.startsWith('000201')},{headers:noCache});
 } catch {return fail('O provedor não respondeu à verificação.',502);}
}
