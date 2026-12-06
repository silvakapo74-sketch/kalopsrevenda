export default {
  poweredByHeader: false,
  async redirects() {
    return [{
      source: '/admin',
      destination: 'https://kalops-atacado.belzinho392.chatgpt.site/admin',
      permanent: false
    }];
  },
  async headers() {
    return [{ source: '/checkout.html', headers: [{ key: 'Referrer-Policy', value: 'same-origin' }] }];
  }
};
