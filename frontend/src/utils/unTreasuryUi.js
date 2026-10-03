// Prikaz priliva u UN trezor (REQ-SW-208): oznaka vrste i zbir po vrsti.
const UN_TRANSFER_TYPES = Object.freeze([
  { key: 'manual', label: 'Rucni transferi' },
  { key: 'tax', label: 'Takse' },
  { key: 'fine', label: 'Kazne' }
]);

function normalizeTransferType(transferType) {
  return transferType === 'tax' || transferType === 'fine' ? transferType : 'manual';
}

function resolveTransferTypeLabel(transferType) {
  const type = normalizeTransferType(transferType);
  if (type === 'tax') return 'Taksa po rezoluciji';
  if (type === 'fine') return 'Novcana kazna';
  return 'Rucni transfer';
}

function summarizeInflowsByType(transfers) {
  const totals = { manual: 0, tax: 0, fine: 0 };
  (transfers ?? []).forEach((transfer) => {
    totals[normalizeTransferType(transfer.transferType)] += Number(transfer.amount ?? 0);
  });
  return UN_TRANSFER_TYPES.map((type) => ({ ...type, total: totals[type.key] }));
}

export { normalizeTransferType, resolveTransferTypeLabel, summarizeInflowsByType };
