const initialStatesSortConfig = {
  key: 'points',
  direction: 'desc'
};

function resolveStatesSortableValue(state, key) {
  return state[key];
}

function createEmptyStateDraft() {
  return {
    name: '',
    type: 'standard',
    memberBudgets: []
  };
}

function createEditStateDraft(state) {
  return {
    name: state.name,
    type: state.isConfederation ? 'confederation' : 'standard',
    memberBudgets: state.isConfederation
      ? state.memberStates.map((member) => ({
          stateId: member.id,
          contributionPercent: member.contributionPercent
        }))
      : []
  };
}

function createEmptyMemberBudgetDraft() {
  return {
    stateId: '',
    contributionPercent: '0'
  };
}

function resolveInitialMemberBudgets(initialDraft) {
  if (!Array.isArray(initialDraft.memberBudgets) || initialDraft.memberBudgets.length === 0) {
    return [];
  }

  return initialDraft.memberBudgets.map((member) => ({
    stateId: String(member.stateId ?? ''),
    contributionPercent: String(member.contributionPercent ?? '0')
  }));
}

function validateStateDraft(draft, options = {}) {
  const { mode = 'create', editedState = null } = options;

  if (!draft.name) {
    return 'Naziv drzave je obavezan.';
  }

  const isConfederation = mode === 'edit' ? Boolean(editedState?.isConfederation) : draft.type === 'confederation';

  if (!isConfederation) {
    return '';
  }

  const seenMembers = new Set();

  for (const member of draft.memberBudgets) {
    if (!Number.isInteger(member.stateId) || member.stateId <= 0) {
      return 'Svaka clanica mora imati ispravno izabranu drzavu.';
    }

    if (seenMembers.has(member.stateId)) {
      return 'Ista drzava ne moze biti vise puta clanica iste konfederacije.';
    }

    seenMembers.add(member.stateId);

    if (!Number.isFinite(member.contributionPercent) || member.contributionPercent < 0 || member.contributionPercent > 100) {
      return 'Procenat budzeta po clanici mora biti izmedju 0 i 100.';
    }
  }

  return '';
}

export {
  createEditStateDraft,
  createEmptyMemberBudgetDraft,
  createEmptyStateDraft,
  initialStatesSortConfig,
  resolveInitialMemberBudgets,
  resolveStatesSortableValue,
  validateStateDraft
};
