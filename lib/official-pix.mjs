import {checkoutRequest} from './checkout-service.mjs';
const canonical='https://atacado.kalopscosmeticos.com.br';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const noCache={'Cache-Control':'no-store'};
const error=(text,status)=>Response.json({error:text},{status,headers:noCache});
function verifyTaxId(tax){
 if(/^\d{11}$/.test(tax)){
  if(/^(.)\1+$/.test(tax))return false;
  const d=(n)=>{let sum=0;for(let i=0;i<n;i++)sum+=Number(tax[i])*(n+1-i);const r=(sum*10)%11;return r===10?0:r;};
  return d(9)===Number(tax[9])&&d(10)===Number(tax[10]);
 }
 if(!/^[A-Z0-9]{12}\d{2}$/.test(tax)||/^(.)\1+$/.test(tax))return false;
 const d=(n)=>{let sum=0,weight=2;for(let i=n-1;i>=0;i--){sum+=(tax.charCodeAt(i)-48)*weight;weight=weight===9?2:weight+1;}const r=sum%11;return r<2?0:11-r;};
 return d(12)===Number(tax[12])&&d(13)===Number(tax[13]);
}
async function readPayload(request,max=4096){
 const reader=request.body?.getReader();if(!reader)throw new Error('invalid');
 const chunks=[];let size=0;
 for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new Error('length');}chunks.push(value);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function officialPix(request,{config=process.env,reserve=checkoutRequest,transport=fetch}={}){
 const token=config.MERCADOPAGO_PIX_ACCESS_TOKEN?.trim();
 if(config.KALOPS_OFFICIAL_PIX!=='on'||!token||!/^APP_USR-[A-Za-z0-9-]{25,170}$/.test(token))return error('Pix ainda não está disponível.',503);
 if(request.headers.get('origin')!==canonical||request.headers.get('sec-fetch-site')==='cross-site')return error('Reabra o checkout da Kalops.',403);
 if(!request.headers.get('content-type')?.startsWith('application/json'))return error('Formato inválido.',415);
 const u=new URL(request.url),order=u.pathname.split('/').at(-2);
 if(!uuid.test(order??''))return error('Pedido inválido.',404);
 let args;try{args=await readPayload(request)}catch{return error('Confira os dados do Pix.',400);}
 const email=typeof args?.email==='string'?args.email.trim().toLowerCase():'',tax=typeof args?.taxId==='string'?args.taxId.toUpperCase().replace(/[.\/\-\s]/g,''):'';
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>160||!verifyTaxId(tax))return error('Confira o e-mail e o CPF ou CNPJ do pagador.',400);
 // Only the existing checkout session and an empty payload go to orders.
 // Pix-specific data and credentials go directly to Mercado Pago.
 u.pathname='/api/orders/'+order+'/pix-reservation';u.search='';
 const reserveHeaders=new Headers({'Origin':canonical,'Content-Type':'application/json'});
 for(const key of ['host','cookie','x-csrf-token'])if(request.headers.has(key))reserveHeaders.set(key,request.headers.get(key));
 const held=await reserve(new Request(u,{method:'POST',headers:reserveHeaders,body:'{}'}));
 if(!held.ok)return held;
 const {reference,amount,expiresAt,number,collector}=await held.json();
 if(reference!==order||!Number.isSafeInteger(amount)||amount<100||!Number.isSafeInteger(expiresAt)||expiresAt<=Date.now()||expiresAt>Date.now()+3600000||!/^KAL-\d+$/.test(number??'')||!/^\d{1,20}$/.test(collector??''))return error('O total do pedido não pôde ser confirmado.',409);
 const timeout=AbortSignal.timeout(16000),expiration=new Date(expiresAt).toISOString();
 let provider,data;
 try{
  provider=await transport('https://api.mercadopago.com/v1/payments',{method:'POST',redirect:'error',signal:timeout,headers:{Accept:'application/json','Content-Type':'application/json',Authorization:'Bearer '+token,'X-Idempotency-Key':reference},
   body:JSON.stringify({transaction_amount:amount/100,description:'Pedido Kalops Atacado '+number,external_reference:reference,payment_method_id:'pix',date_of_expiration:expiration,notification_url:canonical+'/api/mercadopago/webhook?source_news=webhooks',payer:{email,identification:{type:tax.length===11?'CPF':'CNPJ',number:tax}}})});
  data=await provider.json();
 }catch{return error('Não foi possível gerar o Pix agora. Tente novamente com os mesmos dados.',502);}
 if(!provider.ok)return error('O provedor não gerou o Pix. Confira os dados ou fale com a Kalops.',502);
 if(data.external_reference!==reference||data.live_mode!==true||data.currency_id!=='BRL'||data.payment_method_id!=='pix'||String(data.collector_id)!==String(collector)||typeof data.transaction_amount!=='number'||Math.abs(data.transaction_amount*100-amount)>.00001)return error('Os dados do Pix não conferem com o pedido.',502);
 if(data.status==='approved')return Response.json({method:'pix',confirmed:true},{headers:noCache});
 const transaction=data.point_of_interaction?.transaction_data,code=transaction?.qr_code,image=transaction?.qr_code_base64;
 if(!['pending','in_process'].includes(data.status)||typeof code!=='string'||!/^000201[ -~]{20,1500}$/.test(code)||typeof image!=='string'||image.length>250000||!/^iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$/.test(image))return error('O Pix recebido não está pronto para pagamento.',502);
 return Response.json({method:'pix',code,image,amount,expiresAt:expiration},{headers:noCache});
}
