'use strict';
async function startCheckout() {
  dialog.addEventListener('close', () => { if (!cart.size) location.replace('/'); });
  const returning=new URLSearchParams(location.search).get('pedido');
  if(returning && await loadReceipt(returning))return;
  const response = await fetch('/catalog.json');
  if (!response.ok) throw new Error('Catálogo indisponível');
  for (const product of await response.json()) productsById.set(product.id, product);
  const stored = JSON.parse(sessionStorage.getItem(CART_KEY) || '{}');
  for (const [id, quantity] of Object.entries(stored)) {
    if (getProduct(id) && Number.isInteger(quantity) && quantity > 0 && quantity <= 9999) cart.set(id, quantity);
  }
  if (!cart.size) return openCart();
  document.querySelector('#checkout').click();
}
startCheckout().catch(() => {
  const link = document.createElement('a');
  link.href = '/#pedido';
  link.textContent = 'Não foi possível abrir o checkout. Voltar ao carrinho';
  document.body.append(link);
});
