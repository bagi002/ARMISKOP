const notFoundMessages = new Set([
  'Simulacija nije pronadjena.',
  'Vojska nije pronadjena u ovoj simulaciji.',
  'Ciljna vojska nije pronadjena u ovoj simulaciji.',
  'Drzava ove vojske nije pronadjena u simulaciji.',
  'Grupa nije pronadjena u izabranoj vojsci.',
  'Stack naoruzanja nije pronadjen u izabranoj vojsci.',
  'Trazeno naoruzanje sa marketa nije pronadjeno.'
]);

function resolveStatusCode(message) {
  if (message.includes('ne moze biti obrisana dok ima naoruzanje') || message.includes('vec postoji u simulaciji')
    || message.includes('preko formacijske tablice') || message.includes('nivoa ispod sebe')) {
    return 409;
  }

  return notFoundMessages.has(message) ? 404 : 400;
}

export { resolveStatusCode };
