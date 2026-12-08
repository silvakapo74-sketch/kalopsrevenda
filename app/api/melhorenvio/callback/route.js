// The Atacado domain is the registered OAuth return URL. The orders service
// owns the single-use state cookie and exchanges the code server-to-server.
const callback = 'https://kalops-atacado.belzinho392.chatgpt.site/api/melhorenvio/callback';
const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
export const dynamic = 'force-dynamic';

export function GET(request) {
  const params = new URL(request.url).searchParams;
  const state = params.getAll('state');
  const code = params.getAll('code');
  const error = params.getAll('error');
  const validState = state.length === 1 && /^(?:[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}){2}$/i.test(state[0]);
  const hasCode = code.length === 1 && code[0].length > 0 && code[0].length <= 2048 && error.length === 0;
  const hasError = error.length === 1 && /^[a-z0-9_-]{1,48}$/i.test(error[0]) && code.length === 0;
  if (!validState || !(hasCode || hasError)) {
    return new Response('Retorno do Melhor Envio inválido. Reabra o painel e tente novamente.', { status: 400, headers });
  }
  const url = new URL(callback);
  url.searchParams.set('state', state[0]);
  url.searchParams.set(hasCode ? 'code' : 'error', hasCode ? code[0] : error[0]);
  return new Response(null, { status: 303, headers: { ...headers, Location: url.href } });
}
