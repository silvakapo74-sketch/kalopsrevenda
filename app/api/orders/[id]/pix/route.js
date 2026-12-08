import {officialPix} from '../../../../../lib/official-pix.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export function POST(request){return officialPix(request);}
