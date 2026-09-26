function normalizeConfederationMemberPayload(memberDraft) {
  return {
    stateId: Number(memberDraft.stateId),
    contributionPercent: Number(memberDraft.contributionPercent)
  };
}

function normalizeGeneratedMemberPayload(memberDraft) {
  return {
    name: memberDraft.name?.trim(),
    startingBudgetEur: Number(memberDraft.startingBudgetEur),
    territoryKm2: Number(memberDraft.territoryKm2),
    contributionPercent: Number(memberDraft.contributionPercent),
    ...(memberDraft.color ? { color: memberDraft.color } : {})
  };
}

function normalizeCreateSimulationStatePayload(stateDraft) {
  const type = stateDraft.type ?? 'standard';
  const normalizedState = {
    name: stateDraft.name?.trim(),
    type,
    startingBudgetEur: Number(stateDraft.startingBudgetEur),
    ...(stateDraft.color ? { color: stateDraft.color } : {})
  };

  if (type === 'confederation') {
    return {
      ...normalizedState,
      memberStates: (stateDraft.memberStates ?? []).map(normalizeGeneratedMemberPayload)
    };
  }

  return {
    ...normalizedState,
    territoryKm2: Number(stateDraft.territoryKm2)
  };
}

function normalizeCreateSimulationPayload(payload) {
  return {
    name: payload.name?.trim(),
    startYear: Number(payload.startYear),
    states: payload.states.map(normalizeCreateSimulationStatePayload),
    ...(payload.map
      ? {
        map: {
          seed: payload.map.seed,
          anchors: payload.map.anchors,
          cityNames: payload.map.cityNames ?? {},
          cityCells: payload.map.cityCells ?? {}
        }
      }
      : {})
  };
}

function normalizeSimulationStatePayload(stateDraft) {
  return {
    name: stateDraft.name?.trim(),
    type: stateDraft.type,
    memberBudgets: (stateDraft.memberBudgets ?? []).map(normalizeConfederationMemberPayload),
    ...(stateDraft.color ? { color: stateDraft.color } : {})
  };
}

function normalizeSimulationStateUpdatePayload(stateDraft) {
  return {
    name: stateDraft.name?.trim(),
    type: stateDraft.type,
    memberBudgets: (stateDraft.memberBudgets ?? []).map(normalizeConfederationMemberPayload),
    conversionMembers: (stateDraft.conversionMembers ?? []).map(normalizeGeneratedMemberPayload),
    ...(stateDraft.conversionMapAnchors ? { conversionMapAnchors: stateDraft.conversionMapAnchors } : {}),
    ...(stateDraft.color ? { color: stateDraft.color } : {})
  };
}

function normalizeArmyPayload(armyDraft) {
  return {
    name: armyDraft.name?.trim(),
    stateId: Number(armyDraft.stateId)
  };
}

function normalizeStateBudgetTransferPayload(transferDraft) {
  return {
    fromStateId: Number(transferDraft.fromStateId),
    toStateId: Number(transferDraft.toStateId),
    mode: transferDraft.mode,
    amount: Number(transferDraft.amount),
    interestPercent: Number(transferDraft.interestPercent),
    installmentCount: Number(transferDraft.installmentCount)
  };
}

function normalizeMarketWeaponPayload(weaponDraft) {
  return {
    name: weaponDraft.name?.trim(),
    category: weaponDraft.category,
    attack: Number(weaponDraft.attack),
    defense: Number(weaponDraft.defense),
    health: Number(weaponDraft.health)
  };
}

export {
  normalizeArmyPayload,
  normalizeCreateSimulationPayload,
  normalizeMarketWeaponPayload,
  normalizeSimulationStatePayload,
  normalizeSimulationStateUpdatePayload,
  normalizeStateBudgetTransferPayload
};
