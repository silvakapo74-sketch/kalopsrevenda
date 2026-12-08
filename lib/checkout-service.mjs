const service = 'https://kalops-atacado.belzinho392.chatgpt.site';
const id = '[a-f0-9-]{36}';
const reads = new RegExp('^/api/(?:company/[0-9A-Z]{14}|cep/[0-9]{8}|orders/' + id + '(?:/proposal\\.pdf)?)$');
const pay = new RegExp('^/api/orders/' + id + '/(?:payment|pix-reservation)$','i');
const writes = new Set(['/api/session', '/api/orders', '/api/shipping/quotes']);
const fail = (message, status) => Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });

export async function checkoutRequest(request, transport = fetch) {
  const { pathname, origin } = new URL(request.url);
  const post = request.method === 'POST';
  if (!(post ? writes.has(pathname) || pay.test(pathname) : request.method === 'GET' && reads.test(pathname))) {
    return fail('Recurso indisponível.', 404);
  }
  // Next can use its internal listener's origin when running behind a reverse proxy.
  const host = request.headers.get('host') || new URL(origin).host;
  const caller = request.headers.get('origin');
  const sameOrigin = caller === 'https://' + host || (new URL(origin).protocol === 'http:' && caller === 'http://' + host);
  if (post && (!sameOrigin || request.headers.get('sec-fetch-site') === 'cross-site')) {
    return fail('Reabra o checkout para continuar.', 403);
  }
  const headers = new Headers();
  const session = (request.headers.get('cookie') || '').split(';').map(value => value.trim())
    .find(value => /^kalops_checkout=[a-f0-9-]{72}$/i.test(value));
  if (session) headers.set('Cookie', session);
  if (post) {
    if (!request.headers.get('content-type')?.startsWith('application/json')) return fail('Formato inválido.', 415);
    headers.set('Origin', service);
    headers.set('Content-Type', 'application/json');
    const csrf = request.headers.get('x-csrf-token');
    if (csrf) headers.set('X-CSRF-Token', csrf);
  }
  try {
    const upstream = await transport(service + pathname, {
      method: request.method, headers, body: post ? request.body : undefined, duplex: 'half',
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(25000)
    });
    const output = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    for (const name of ['content-type', 'content-disposition', 'retry-after']) {
      if (upstream.headers.has(name)) output.set(name, upstream.headers.get(name));
    }
    for (const cookie of upstream.headers.getSetCookie()) {
      if (cookie.startsWith('kalops_checkout=')) output.append('Set-Cookie', cookie);
    }
    return new Response(upstream.body, { status: upstream.status, headers: output });
  } catch {
    return fail('O serviço de pedidos está indisponível. Tente novamente.', 503);
  }
}
