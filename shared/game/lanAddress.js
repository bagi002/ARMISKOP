// Browser daje IPv6 ime u uglastim zagradama, a Node IPv4 vezu može prikazati mapiranu u IPv6.
function isLoopbackHost(value) {
  const host = String(value ?? '').toLowerCase().replace(/^\[|\]$/g, '').replace(/^::ffff:/, '');
  return host === 'localhost' || host === '::1' || /^127(?:\.\d{1,3}){3}$/.test(host);
}

export { isLoopbackHost };
