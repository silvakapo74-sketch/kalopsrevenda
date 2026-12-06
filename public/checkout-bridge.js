'use strict';
const CART_KEY = 'kalops.atacado.cart.v1';
const WHATSAPP = '5511950308469';
const cart = new Map();
const productsById = new Map();
const getProduct = id => productsById.get(id);
const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const subtotal = () => [...cart].reduce((sum, [id, q]) => sum + getProduct(id).price * q, 0);
function openCart() { location.replace('/#pedido'); }
function closeCart() {}
function renderCart() {
  sessionStorage.setItem(CART_KEY, JSON.stringify(Object.fromEntries(cart)));
}
