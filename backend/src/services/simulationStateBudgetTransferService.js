import { createSimulationStateBudgetTransfer } from '../repositories/simulationStateBudgetTransferRepository.js';

function parsePositiveInteger(value, label) {
  const parsedValue = Number(value);

  if (!Number.isInteger(parsedValue) || parsedValue <= 0) {
    throw new Error(`${label} mora biti pozitivan cijeli broj.`);
  }

  return parsedValue;
}

function parsePositiveNumber(value, label) {
  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue) || parsedValue <= 0) {
    throw new Error(`${label} mora biti pozitivan broj.`);
  }

  return parsedValue;
}

function normalizeTransferMode(modeValue) {
  if (modeValue !== 'grant' && modeValue !== 'credit') {
    throw new Error('Režim transfera mora biti "grant" ili "credit".');
  }

  return modeValue;
}

function normalizeTransferPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci transfera su neispravni.');
  }

  const mode = normalizeTransferMode(payload.mode);
  const amount = parsePositiveNumber(payload.amount, 'Iznos transfera');
  const fromStateId = parsePositiveInteger(payload.fromStateId, 'Država pošiljalac');
  const toStateId = parsePositiveInteger(payload.toStateId, 'Država primalac');

  if (mode === 'grant') {
    return {
      mode,
      amount,
      fromStateId,
      toStateId,
      interestPercent: 0,
      installmentCount: 0
    };
  }

  const interestPercent = Number(payload.interestPercent);

  if (!Number.isFinite(interestPercent) || interestPercent < 0 || interestPercent > 1000) {
    throw new Error('Kamata mora biti broj između 0 i 1000.');
  }

  const installmentCount = Number(payload.installmentCount);

  if (!Number.isInteger(installmentCount) || installmentCount < 1 || installmentCount > 240) {
    throw new Error('Broj rata mora biti cijeli broj između 1 i 240.');
  }

  return {
    mode,
    amount,
    fromStateId,
    toStateId,
    interestPercent,
    installmentCount
  };
}

async function createSimulationStateBudgetTransferRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const normalizedPayload = normalizeTransferPayload(payload);

  return createSimulationStateBudgetTransfer(simulationId, normalizedPayload);
}

export { createSimulationStateBudgetTransferRecord, normalizeTransferPayload };
