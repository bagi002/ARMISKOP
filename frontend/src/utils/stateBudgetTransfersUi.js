function createEmptyStateBudgetTransferDraft(states = []) {
  const fromStateId = states[0]?.id ?? '';
  const toStateId = states[1]?.id ?? '';

  return {
    fromStateId,
    toStateId,
    mode: 'grant',
    amount: '',
    interestPercent: '0',
    installmentCount: '3'
  };
}

function validateStateBudgetTransferDraft(draft) {
  const fromStateId = Number(draft.fromStateId);
  const toStateId = Number(draft.toStateId);

  if (!Number.isInteger(fromStateId) || fromStateId <= 0) {
    return 'Izaberi državu pošiljaoca.';
  }

  if (!Number.isInteger(toStateId) || toStateId <= 0) {
    return 'Izaberi državu primaoca.';
  }

  if (fromStateId === toStateId) {
    return 'Država pošiljalac i primalac ne mogu biti isti.';
  }

  const amount = Number(draft.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    return 'Iznos transfera mora biti pozitivan broj.';
  }

  if (draft.mode !== 'grant' && draft.mode !== 'credit') {
    return 'Režim transfera mora biti grant ili credit.';
  }

  if (draft.mode === 'credit') {
    const interestPercent = Number(draft.interestPercent);
    const installmentCount = Number(draft.installmentCount);

    if (!Number.isFinite(interestPercent) || interestPercent < 0 || interestPercent > 1000) {
      return 'Kamata mora biti broj između 0 i 1000.';
    }

    if (!Number.isInteger(installmentCount) || installmentCount < 1 || installmentCount > 240) {
      return 'Broj rata mora biti cio broj između 1 i 240.';
    }
  }

  return '';
}

export { createEmptyStateBudgetTransferDraft, validateStateBudgetTransferDraft };
