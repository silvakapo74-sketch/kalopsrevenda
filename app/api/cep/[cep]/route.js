import {createPostalLookup} from '../../../../lib/postal-address.mjs';
const lookup=createPostalLookup();
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(request,{params}){
 if(request.headers.get('sec-fetch-site')==='cross-site')return Response.json({error:'Abra o checkout para consultar.'},{status:403});
 const {cep}=await params;
 const {status,body}=await lookup(cep);
 return Response.json(body,{status,headers:{'Cache-Control':status===200?'public, max-age=3600':'no-store','X-Content-Type-Options':'nosniff'}});
}
