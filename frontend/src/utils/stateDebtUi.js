function resolveSafeMoney(value) {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount) || amount <= 0) {
    return 0;
  }

  return amount;
}

function isActiveCreditTransfer(transfer) {
  return transfer?.mode === 'credit' && transfer?.status === 'active' && resolveSafeMoney(transfer?.remainingAmount) > 0;
}

function resolveStateSortName(stateName) {
  return String(stateName ?? '').trim();
}

function buildStateDebtSummaries(states = [], transfers = []) {
  const summariesByStateId = new Map();

  for (const state of states) {
    const stateId = Number(state?.id);

    if (!Number.isInteger(stateId) || stateId <= 0) {
      continue;
    }

    summariesByStateId.set(stateId, {
      stateId,
      stateName: state?.name ?? `Drzava #${stateId}`,
      totalDebt: 0,
      activeCreditCount: 0,
      creditorsByStateId: new Map()
    });
  }

  for (const transfer of transfers) {
    if (!isActiveCreditTransfer(transfer)) {
      continue;
    }

    const debtorStateId = Number(transfer.toStateId);

    if (!Number.isInteger(debtorStateId) || debtorStateId <= 0) {
      continue;
    }

    if (!summariesByStateId.has(debtorStateId)) {
      summariesByStateId.set(debtorStateId, {
        stateId: debtorStateId,
        stateName: transfer.toStateName ?? `Drzava #${debtorStateId}`,
        totalDebt: 0,
        activeCreditCount: 0,
        creditorsByStateId: new Map()
      });
    }

    const debtSummary = summariesByStateId.get(debtorStateId);
    const remainingAmount = resolveSafeMoney(transfer.remainingAmount);
    const creditorStateId = Number(transfer.fromStateId);
    const creditorMapKey = Number.isInteger(creditorStateId) && creditorStateId > 0 ? creditorStateId : transfer.fromStateName ?? 'unknown';

    debtSummary.totalDebt += remainingAmount;
    debtSummary.activeCreditCount += 1;

    if (!debtSummary.creditorsByStateId.has(creditorMapKey)) {
      debtSummary.creditorsByStateId.set(creditorMapKey, {
        creditorStateId: Number.isInteger(creditorStateId) && creditorStateId > 0 ? creditorStateId : null,
        creditorStateName: transfer.fromStateName ?? 'Nepoznata drzava',
        totalDebt: 0,
        activeCreditCount: 0
      });
    }

    const creditorSummary = debtSummary.creditorsByStateId.get(creditorMapKey);
    creditorSummary.totalDebt += remainingAmount;
    creditorSummary.activeCreditCount += 1;
  }

  return Array.from(summariesByStateId.values())
    .map((debtSummary) => {
      const creditors = Array.from(debtSummary.creditorsByStateId.values()).sort((left, right) => {
        const amountDiff = right.totalDebt - left.totalDebt;

        if (Math.abs(amountDiff) > Number.EPSILON) {
          return amountDiff;
        }

        return resolveStateSortName(left.creditorStateName).localeCompare(resolveStateSortName(right.creditorStateName), 'sr', {
          sensitivity: 'base'
        });
      });

      return {
        stateId: debtSummary.stateId,
        stateName: debtSummary.stateName,
        totalDebt: debtSummary.totalDebt,
        activeCreditCount: debtSummary.activeCreditCount,
        creditorCount: creditors.length,
        topCreditorName: creditors[0]?.creditorStateName ?? null,
        creditors
      };
    })
    .sort((left, right) => {
      const amountDiff = right.totalDebt - left.totalDebt;

      if (Math.abs(amountDiff) > Number.EPSILON) {
        return amountDiff;
      }

      return resolveStateSortName(left.stateName).localeCompare(resolveStateSortName(right.stateName), 'sr', {
        sensitivity: 'base'
      });
    });
}

function findStateDebtSummaryByStateId(summaries, stateId) {
  const normalizedStateId = Number(stateId);

  if (!Number.isInteger(normalizedStateId) || normalizedStateId <= 0 || !Array.isArray(summaries)) {
    return null;
  }

  return summaries.find((summary) => Number(summary.stateId) === normalizedStateId) ?? null;
}

export { buildStateDebtSummaries, findStateDebtSummaryByStateId };
