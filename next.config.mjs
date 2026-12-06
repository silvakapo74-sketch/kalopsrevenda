export default {
  poweredByHeader: false,
  async headers() {
    return [{ source: '/checkout.html', headers: [{ key: 'Referrer-Policy', value: 'same-origin' }] }];
  }
};
