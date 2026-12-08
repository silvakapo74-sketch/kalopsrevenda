import {productionPixProbe} from '../../../../lib/pix-production-probe.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function POST(request){return productionPixProbe(request);}
