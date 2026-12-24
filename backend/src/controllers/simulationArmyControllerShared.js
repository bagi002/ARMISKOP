const notFoundMessages = new Set([
  'Simulacija nije pronađena.',
  'Vojska nije pronađena u ovoj simulaciji.',
  'Ciljna vojska nije pronađena u ovoj simulaciji.',
  'Država ove vojske nije pronađena u simulaciji.',
  'Grupa nije pronađena u izabranoj vojsci.',
  'Stack naoružanja nije pronađen u izabranoj vojsci.',
  'Traženo naoružanje sa marketa nije pronađeno.'
]);

function resolveStatusCode(message) {
  if (message.includes('ne može biti obrisana dok ima naoružanje') || message.includes('već postoji u simulaciji')
    || message.includes('preko formacijske tablice') || message.includes('nivoa ispod sebe')) {
    return 409;
  }

  return notFoundMessages.has(message) ? 404 : 400;
}

export { resolveStatusCode };
