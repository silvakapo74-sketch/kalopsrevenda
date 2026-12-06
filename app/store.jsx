'use client';

import { useEffect, useRef, useState } from 'react';
import catalog from '../public/catalog.json';

const cartKey = 'kalops.atacado.cart.v1';
const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const unitCount = n => n === 1 ? '1 unidade' : n + ' unidades';

function Bag() {
  return <svg aria-hidden="true" width="19" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4.5 7.5h15L21 21H3zM8.5 8V6a3.5 3.5 0 0 1 7 0v2"/></svg>;
}

function readCart() {
  try {
    const data = JSON.parse(sessionStorage.getItem(cartKey) || '{}');
    return Object.fromEntries(catalog.filter(p => Number.isInteger(data[p.id]) && data[p.id] > 0 && data[p.id] <= 9999).map(p => [p.id, data[p.id]]));
  } catch { return {}; }
}

export default function Store() {
  const [category, setCategory] = useState('Todos');
  const [cart, setCart] = useState({});
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('');
  const drawer = useRef(null);
  const totalUnits = Object.values(cart).reduce((sum, qty) => sum + qty, 0);
  const total = catalog.reduce((sum, p) => sum + (cart[p.id] || 0) * p.price, 0);
  const visible = catalog.filter(p => category === 'Todos' || p.category === category);

  useEffect(() => {
    const restore = () => {
      setCart(readCart());
      if (location.hash === '#pedido' && !drawer.current.open) drawer.current.showModal();
    };
    restore();
    setReady(true);
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, []);
  useEffect(() => {
    if (ready) {
      try { sessionStorage.setItem(cartKey, JSON.stringify(cart)); }
      catch { setMessage('Ative o armazenamento do navegador para continuar ao checkout.'); }
    }
  }, [ready, cart]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 2800);
    return () => clearTimeout(timer);
  }, [message]);

  function changeQuantity(product, quantity) {
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 9999) return;
    setCart(previous => {
      const next = { ...previous, [product.id]: quantity };
      if (!quantity) delete next[product.id];
      return next;
    });
  }
  function add(product) {
    const count = cart[product.id] || 0;
    if (count >= 9999) { setMessage('Limite de 9.999 unidades por produto.'); return; }
    changeQuantity(product, count + 1);
    setMessage(product.name + ' no carrinho · ' + unitCount(count + 1));
  }
  function checkout() {
    try { sessionStorage.setItem(cartKey, JSON.stringify(cart)); location.assign('/checkout.html'); }
    catch { setMessage('Ative o armazenamento do navegador para finalizar.'); }
  }

  return <>
    <a className="skip" href="#catalogo">Ir para o catálogo</a>
    <header className="top"><div className="wrap topInner">
      <a className="brand" href="/" aria-label="Kalops Atacado, início"><img src="/assets/kalops-logo.svg" width="118" height="34" alt="Kalops Cosméticos"/><span>Atacado</span></a>
      <nav aria-label="Menu principal"><a href="#catalogo">Catálogo</a><a href="#como-comprar">Como comprar</a></nav>
      <button className="cartButton" disabled={!ready} onClick={() => drawer.current.showModal()}><Bag/> Carrinho <span>{totalUnits}</span></button>
    </div></header>
    <main>
      <section className="wrap overview" aria-labelledby="overview-title">
        <h1 id="overview-title">Kalops Atacado</h1>
        <p>Monte seu pedido de revenda com a linha Kalops para cabelo e barba.</p>
        <div className="overviewCards">
          <div className="orderCard">
            <img className="orderArt" src="/assets/pomada-editorial.jpg" alt="" fetchPriority="high"/>
            <span className="metricLabel"><Bag/> Subtotal do pedido</span>
            <strong className="metricValue">{money(total)}</strong>
            {totalUnits
              ? <button className="metricAction" onClick={() => drawer.current.showModal()}>Ver carrinho</button>
              : <a className="metricAction" href="#catalogo">Escolher produtos</a>}
          </div>
          <div className="unitsCard">
            <span className="metricLabel">Unidades no carrinho</span>
            <strong className="metricValue">{totalUnits.toLocaleString('pt-BR')}</strong>
            <span className="metricNote">A partir de 1 unidade por produto</span>
          </div>
        </div>
      </section>
      <section className="wrap catalog" id="catalogo" aria-labelledby="catalog-title">
        <div className="catalogHead"><div><h2 id="catalog-title">Catálogo de atacado</h2><p>Peça a partir de uma unidade por produto.</p></div>
          <div className="filters" role="group" aria-label="Filtrar por categoria">{['Todos','Cabelo','Barba'].map(c => <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>)}</div>
        </div>
        <div className="grid">{visible.map(p => <article className="card" key={p.id}>
          <div className="photo"><img src={'/assets/' + p.id + '.webp'} alt={p.name + ' Kalops'} loading="lazy"/><span>{p.size}</span></div>
          <div className="cardBody"><span className="type">{p.type}</span><h3>{p.name}</h3><p>{p.description}</p>
            <details><summary>Potencial de revenda</summary><dl><div><dt>Revenda sugerida</dt><dd>{money(p.retail)}</dd></div><div><dt>Ganho bruto por unidade</dt><dd>{money(p.retail - p.price)}</dd></div></dl><small>Antes de frete, impostos e despesas.</small></details>
            <div className="buy"><div><strong>{money(p.price)}</strong><small> / un.</small></div><button disabled={!ready} aria-label={'Adicionar ' + p.name} onClick={() => add(p)}>Adicionar <span aria-hidden="true">+</span></button></div>
          </div>
        </article>)}</div>
      </section>
      <section id="como-comprar" className="how"><div className="wrap howInner"><h2>Como comprar</h2><div><h3>Monte seu pedido</h3><p>Escolha os produtos e ajuste as quantidades no carrinho.</p></div><div><h3>Informe a entrega</h3><p>Use CPF ou CNPJ e confirme o endereço no checkout.</p></div><div><h3>Receba sua proposta</h3><p>Baixe o PDF do pedido e combine frete e pagamento com a Kalops.</p></div></div></section>
    </main>
    <footer className="wrap footer"><span>Kalops Cosméticos</span><a href="/admin">Painel de pedidos</a><a href="https://www.instagram.com/kalopscosmeticos/" rel="noreferrer" target="_blank">@kalopscosmeticos</a></footer>
    <div className="feedback" role="status">{message && <span>{message}</span>}</div>
    <dialog className="drawer" ref={drawer} aria-labelledby="cart-heading" onClose={() => { if (location.hash === '#pedido') history.replaceState(null, '', location.pathname); }} onClick={e => { if (e.target === drawer.current && e.clientX < drawer.current.getBoundingClientRect().left) drawer.current.close(); }}>
      <div className="drawerInner"><header><h2 id="cart-heading">Seu carrinho</h2><button className="iconButton" aria-label="Fechar carrinho" onClick={() => drawer.current.close()}>×</button></header>
      {totalUnits ? <>
        <div className="cartList">{catalog.filter(p => cart[p.id]).map(p => <div className="line" key={p.id}>
          <img src={'/assets/' + p.id + '.webp'} alt=""/><div><h3>{p.name}</h3><small>{money(p.price)} / un.</small>
            <div className="step"><button aria-label={'Diminuir ' + p.name} onClick={() => changeQuantity(p, cart[p.id] - 1)}>−</button><input aria-label={'Quantidade de ' + p.name} type="number" min="1" max="9999" key={cart[p.id]} defaultValue={cart[p.id]} onBlur={e => { const n = Number(e.target.value); if (n >= 1 && n <= 9999 && Number.isInteger(n)) changeQuantity(p, n); else e.target.value = cart[p.id]; }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}/><button aria-label={'Aumentar ' + p.name} disabled={cart[p.id] === 9999} onClick={() => add(p)}>+</button></div>
          </div><div className="lineEnd"><strong>{money(p.price * cart[p.id])}</strong><button onClick={() => changeQuantity(p, 0)}>Remover</button></div>
        </div>)}</div>
        <div className="drawerFoot"><div><span>Subtotal · {unitCount(totalUnits)}</span><strong>{money(total)}</strong></div><p>Frete e pagamento a combinar com a Kalops.</p><button className="darkButton" onClick={checkout}>Continuar para entrega</button></div>
      </> : <div className="cartEmpty"><Bag/><h3>Seu carrinho está vazio</h3><button className="darkButton" onClick={() => { drawer.current.close(); location.hash = 'catalogo'; }}>Escolher produtos</button></div>}
      </div>
    </dialog>
  </>;
}
