'use strict';

const byId = id => document.getElementById(id);
const filters = byId('filters');
const editor = byId('update-form');
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const clock = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
const cash = cents => currency.format(cents / 100);
const date = iso => clock.format(new Date(iso));
const number = order => 'KAL-' + String(order.id).padStart(6, '0');
const set = (id, text) => { byId(id).textContent = text ?? ''; };
const orderPath = id => '/api/admin/orders/' + encodeURIComponent(id);
const weights = { leave: .10, stone: .08, oil: .03, ice: .12, orion: .25, mattecream: .08 };
const query = { search: '', status: '', page: 1 };
let selected = null;
let listVersion = 0;
let detailVersion = 0;
let connected = false;
let saving = false;
let downloading = false;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function showError(error) {
  byId('global-error').hidden = !error;
  set('global-error', error?.message);
}
async function request(path, options = {}) {
  const response = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers }, cache: 'no-store' });
  if (!response.ok) {
    const reason = await response.json().catch(() => ({}));
    const error = new Error(reason.error || 'Não foi possível concluir. Tente novamente.');
    error.status = response.status;
    throw error;
  }
  return response;
}
async function json(path, options) { return (await request(path, options)).json(); }
function options(select, values, value, all = false) {
  select.replaceChildren();
  const choices = Object.entries(values);
  if (all) choices.unshift(['', 'Todas as situações']);
  for (const [key, label] of choices) {
    const option = element('option', label);
    option.value = key;
    select.append(option);
  }
  select.value = value;
}
function orderRow(order, statuses) {
  const row = element('tr');
  const link = element('a', number(order), 'order-link');
  link.href = '#pedido=' + order.public_id;
  link.dataset.order = order.public_id;
  const client = element('div', order.company_name);
  if (order.contact_name !== order.company_name) client.append(element('small', order.contact_name));
  const amount = element('div');
  amount.append(element('strong', cash(order.subtotal + (order.shipping || 0))), element('small', order.shipping == null ? 'Frete a combinar' : 'Frete incluído'));
  for (const value of [link, client, date(order.created_at), element('span', statuses[order.status] || order.status, 'badge'), amount]) {
    const cell = element('td'); cell.append(value); row.append(cell);
  }
  return row;
}
async function loadList() {
  const version = ++listVersion;
  byId('refresh').disabled = true;
  try {
    const result = await json('/api/admin/orders?' + new URLSearchParams(query));
    if (version !== listVersion || byId('list-view').hidden) return;
    const counts = Object.fromEntries(result.counts.map(row => [row.status, row.count]));
    set('received', counts.received || 0); set('awaiting', counts.awaiting_payment || 0); set('transit', counts.in_transit || 0);
    const statusSelect = filters.elements.status;
    if (statusSelect.options.length === 1) options(statusSelect, result.statuses, query.status, true);
    set('total-count', result.total + (result.total === 1 ? ' pedido' : ' pedidos'));
    byId('rows').replaceChildren(...result.orders.map(o => orderRow(o, result.statuses)));
    byId('empty').hidden = !!result.orders.length;
    set('empty', query.search || query.status ? 'Nenhum pedido encontrado com esses filtros.' : 'Os pedidos finalizados na loja aparecerão aqui.');
    set('page-info', result.pages ? 'Página ' + query.page + ' de ' + result.pages : '');
    byId('previous').disabled = query.page <= 1;
    byId('next').disabled = query.page >= result.pages;
    showError(null);
  } catch (error) {
    if (version === listVersion) { showError(error); byId('empty').hidden = true; }
  } finally { if (version === listVersion) byId('refresh').disabled = false; }
}

function productRow(item) {
  const row = element('li', null, 'product');
  if (Object.hasOwn(weights, item.product_id)) {
    const img = element('img', null, 'thumb');
    img.alt = item.name; img.src = '/assets/admin/' + item.product_id + '.webp';
    img.addEventListener('error', () => img.hidden = true, { once: true });
    row.append(img);
  }
  const info = element('div');
  info.append(element('h3', item.name), element('small', item.description || item.product_id),
    element('span', item.quantity + ' un. × ' + cash(item.unit_price)));
  row.append(info, element('strong', cash(item.quantity * item.unit_price)));
  return row;
}
function address(a) {
  return [a.street + ', ' + a.number, a.complement, a.district + ' · ' + a.city + '/' + a.state, 'CEP ' + a.zip].filter(Boolean).join('\n');
}
function shippingCents() {
  const raw = editor.elements.shipping.value.trim().replace(',', '.');
  if (raw === '') return null;
  return /^\d{1,6}(\.\d{1,2})?$/.test(raw) ? Math.round(Number(raw) * 100) : NaN;
}
function proposalState() {
  const price = selected?.shipping;
  byId('download-proposal').disabled = downloading || saving || price == null || price !== shippingCents();
  set('proposal-status', price == null ? 'Informe e salve o frete para liberar o PDF.' : price !== shippingCents() ? 'Salve o novo valor do frete para atualizar o PDF.' : '');
}
function displayOrder(order) {
  selected = order;
  set('detail-title', 'Pedido ' + number(order)); set('detail-date', 'Recebido em ' + date(order.created_at)); set('detail-status', order.statuses[order.status]);
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  set('units', units + (units === 1 ? ' unidade' : ' unidades'));
  byId('items').replaceChildren(...order.items.map(productRow));
  set('subtotal', cash(order.subtotal)); set('shipping-total', order.shipping == null ? 'A combinar' : cash(order.shipping));
  set('total', cash(order.subtotal + (order.shipping || 0)));
  set('company', order.company_name); set('alias', order.alias); set('contact', order.contact_name);
  set('document', (String(order.tax_id).length === 11 ? 'CPF ' : 'CNPJ ') + order.tax_id);
  const email = byId('email'); email.hidden = !order.email; email.textContent = order.email || ''; email.href = 'mailto:' + encodeURIComponent(order.email || '');
  const phone = String(order.phone || '').replace(/\D/g, '');
  byId('whatsapp').hidden = !phone; byId('whatsapp').href = 'https://wa.me/' + (phone.length <= 11 ? '55' : '') + phone;
  set('whatsapp', 'WhatsApp · ' + order.phone); set('address', address(order.address)); set('registered', address(order.company_address));
  byId('events').replaceChildren(...order.events.map(event => {
    const li = element('li'); li.append(element('strong', order.statuses[event.status] || event.status), element('p', event.description), element('small', date(event.created_at) + ' · ' + event.actor)); return li;
  }));
  options(editor.elements.status, order.statuses, order.status);
  editor.elements.shipping.value = order.shipping == null ? '' : (order.shipping / 100).toFixed(2).replace('.', ',');
  for (const key of ['carrier', 'tracking', 'notes']) editor.elements[key].value = order[key] || '';
  const weight = .2 + order.items.reduce((sum, item) => sum + (weights[item.product_id] || 0) * item.quantity, 0);
  set('quote-weight', 'Caixa 20 × 20 × 20 cm · ' + weight.toLocaleString('pt-BR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' kg estimados.');
  byId('quote-freight').disabled = !connected;
  byId('quotes').replaceChildren(); set('quote-status', connected ? '' : 'Conecte o Melhor Envio nas integrações da lista de pedidos.');
  byId('reload-order').hidden = true; set('save-message', ''); proposalState();
  byId('list-view').hidden = true; byId('detail-view').hidden = false;
}
async function navigate() {
  const version = ++detailVersion;
  ++listVersion; selected = null; showError(null);
  byId('detail-view').hidden = true; byId('list-view').hidden = false;
  const match = /^#pedido=([\da-f-]{36})$/i.exec(location.hash);
  if (!match) { await loadList(); return; }
  try {
    const order = await json(orderPath(match[1]));
    if (version === detailVersion) { displayOrder(order); window.scrollTo(0, 0); byId('detail-title').focus(); }
  } catch (error) { if (version === detailVersion) { await loadList(); showError(error); } }
}

async function integration() {
  try {
    const me = await json('/api/admin/melhorenvio/status');
    connected = !!me.connected;
    set('me-status', !me.configured ? 'Credenciais pendentes. Endereço de retorno para configurar o aplicativo: ' + me.callbackUri :
      connected ? 'Conta conectada · ' + me.environment : 'Autorize a conta da Kalops para consultar cotações.');
    const result = new URLSearchParams(location.search);
    if (result.get('melhorenvio') === 'error') set('me-status', 'Falha na autorização (' + (result.get('reason') || 'motivo desconhecido') + '). Confira as credenciais e o endereço de retorno: ' + me.callbackUri);
    byId('me-connect').hidden = !me.configured; set('me-connect', connected ? 'Reconectar conta' : 'Conectar conta');
    if (selected) { byId('quote-freight').disabled = !connected; if (connected) set('quote-status', ''); }
  } catch (error) { set('me-status', error.message); }
}

byId('quote-freight').onclick = async () => {
  if (!connected || !selected) return;
  const order = selected;
  byId('quote-freight').disabled = true; byId('quotes').replaceChildren(); set('quote-status', 'Consultando transportadoras…');
  try {
    const result = await json(orderPath(order.public_id) + '/shipping-quote', { method: 'POST', body: '{}' });
    if (selected !== order) return;
    for (const quote of result.quotes) {
      const service = quote.company + ' · ' + quote.service;
      const days = quote.deliveryDays ? ' · ' + quote.deliveryDays + ' dia(s) úteis' : '';
      const option = element('button', service + ' · ' + cash(quote.price) + days, 'quote-choice'); option.type = 'button';
      option.onclick = () => {
        editor.elements.shipping.value = (quote.price / 100).toFixed(2).replace('.', ','); editor.elements.carrier.value = service;
        set('quote-status', 'Frete selecionado. Salve as alterações do pedido.'); proposalState();
      };
      byId('quotes').append(option);
    }
    set('quote-status', result.quotes.length ? 'Escolha uma opção de frete.' : 'Nenhuma cotação disponível para este endereço.');
  } catch (error) { if (selected === order) set('quote-status', error.message); }
  finally { if (selected === order) byId('quote-freight').disabled = !connected; }
};

editor.onsubmit = async event => {
  event.preventDefault();
  if (!selected || saving) return;
  const order = selected, shipping = shippingCents();
  if (Number.isNaN(shipping)) { set('save-message', 'Use um valor de frete como 25,00.'); return; }
  const fields = editor.elements, button = editor.querySelector('[type=submit]');
  const data = { version: order.version, shipping };
  for (const key of ['status', 'carrier', 'tracking', 'notes']) data[key] = fields[key].value;
  saving = true; button.disabled = true; proposalState(); set('save-message', 'Salvando alterações…');
  try {
    const updated = await json(orderPath(order.public_id), { method: 'PATCH', body: JSON.stringify(data) });
    if (selected === order) { displayOrder(updated); set('save-message', 'Alterações salvas.'); }
  } catch (error) {
    if (selected === order) { set('save-message', error.message); byId('reload-order').hidden = error.status !== 409; }
  } finally { saving = false; button.disabled = false; proposalState(); }
};
byId('reload-order').onclick = navigate;
editor.elements.shipping.oninput = proposalState;
byId('download-proposal').onclick = async () => {
  if (!selected || byId('download-proposal').disabled) return;
  const order = selected;
  downloading = true; proposalState(); set('proposal-status', 'Preparando PDF…');
  let message;
  try {
    const response = await request(orderPath(order.public_id) + '/proposal.pdf', { headers: { Accept: 'application/pdf' } });
    const url = URL.createObjectURL(await response.blob());
    const link = element('a'); link.href = url; link.download = 'proposta-' + number(order) + '.pdf'; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500); message = 'Proposta baixada.';
  } catch (error) { message = error.message; }
  finally { downloading = false; proposalState(); if (selected === order) set('proposal-status', message); }
};
filters.onsubmit = event => {
  event.preventDefault(); Object.assign(query, { search: filters.elements.search.value.trim(), status: filters.elements.status.value, page: 1 }); loadList();
};
filters.elements.status.onchange = () => filters.requestSubmit();
byId('clear').onclick = () => { filters.reset(); Object.assign(query, { search: '', status: '', page: 1 }); loadList(); };
byId('previous').onclick = () => { if (query.page > 1) { query.page--; loadList(); } };
byId('next').onclick = () => { query.page++; loadList(); };
byId('refresh').onclick = loadList;
byId('back').onclick = event => { event.preventDefault(); history.replaceState(null, '', location.pathname); navigate(); };
byId('rows').onclick = event => {
  const link = event.target.closest('[data-order]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault(); history.pushState(null, '', link.hash); navigate();
};
window.addEventListener('popstate', navigate);
async function initialize() {
  try {
    const me = await json('/api/admin/me'); set('account', me.email);
    await Promise.all([navigate(), integration()]);
    setInterval(() => { if (!document.hidden && !location.hash && !byId('refresh').disabled) loadList(); }, 45000);
  } catch (error) { showError(error); }
}
initialize();
