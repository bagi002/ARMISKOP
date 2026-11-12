// Polje payer saljemo samo kada ulaganje placa konfederacija (REQ-SW-461).
function payerField(payer) {
  return payer === 'confederation' ? 'confederation' : undefined;
}

export { payerField };
