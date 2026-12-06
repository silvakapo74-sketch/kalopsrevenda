import { checkoutRequest } from '../../../lib/checkout-service.mjs';

export const dynamic = 'force-dynamic';
export const GET = request => checkoutRequest(request);
export const POST = request => checkoutRequest(request);
