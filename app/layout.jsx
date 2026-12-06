import './store.css';

export const metadata = {
  title: 'Kalops | Atacado',
  description: 'Compre a linha profissional Kalops para a sua barbearia, salão ou loja.',
  icons: { icon: '/assets/simbolo.png' }
};

export default function Layout({ children }) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
