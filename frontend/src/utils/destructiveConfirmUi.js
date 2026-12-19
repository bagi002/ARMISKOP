// Sadržaj zajedničke potvrde igre (ConfirmProvider) za nepovratne radnje (REQ-SW-1198): naslov kaže radnju,
// tekst tačnu posljedicu, a dugme isto ime radnje. Izračuni ostaju isti kao ranije.

const CONTRACT_CANCEL_FEE_RATE = 0.1;
const isUndelivered = (batch) => ['pending', 'ready'].includes(batch.status);

// Naknada za otkaz: 10% nepredate vrijednosti (najviše koliko je plaćeno, to ograničava server).
function estimateContractCancelFee(contract) {
  const undelivered = (contract.batches ?? []).filter(isUndelivered);
  return undelivered.reduce((sum, batch) => sum + batch.quantity * batch.unitPrice, 0) * CONTRACT_CANCEL_FEE_RATE;
}

function describeContractCancel(contract) {
  const undelivered = (contract.batches ?? []).filter(isUndelivered);
  const fee = Math.round(estimateContractCancelFee(contract)).toLocaleString('sr-RS');
  const pieces = undelivered.reduce((sum, batch) => sum + batch.quantity, 0).toLocaleString('sr-RS');
  return {
    title: `Otkazati ostatak ugovora #${contract.id}?`,
    message: `Nepredate serije (${undelivered.length}, ukupno ${pieces} kom.) neće biti isporučene. Već predata oprema ostaje vojsci.\n\n`
      + `Firma vraća plaćeno a nepredato, umanjeno za naknadu za otkaz: 10% nepredate vrijednosti, oko ${fee} EUR, `
      + 'a najviše koliko je plaćeno. Otkaz se ne može poništiti.',
    confirmLabel: 'Otkaži ostatak',
    cancelLabel: 'Odustani',
    tone: 'red'
  };
}

function describeStateDelete(state) {
  return {
    title: `Obrisati državu „${state.name}“?`,
    message: 'Država se trajno uklanja iz partije.\n\n'
      + 'Brisanje je dozvoljeno samo ako država nema vojske i nema teritorije; inače ga server odbija i država ostaje.',
    confirmLabel: 'Obriši državu',
    cancelLabel: 'Odustani',
    tone: 'red'
  };
}

export { describeContractCancel, describeStateDelete, estimateContractCancelFee };
