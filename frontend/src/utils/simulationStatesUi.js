import {
  calculateGeneratedMemberTerritoryTotal,
  createEmptyGeneratedMemberDraft,
  filterGeneratedMemberDrafts,
  isGeneratedMemberDraftComplete
} from './generatedConfederationMembersUi';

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
    nationalityId: '',
    type: 'standard',
    memberBudgets: [],
    conversionMembers: [createEmptyGeneratedMemberDraft()]
  };
}

function createEditStateDraft(state) {
  return {
    id: state.id,
    color: state.color ?? '',
    name: state.name,
    nationalityId: state.nationalityId ?? '',
    territoryKm2: state.territoryKm2,
    type: state.isConfederation ? 'confederation' : 'standard',
    memberBudgets: state.isConfederation
      ? state.memberStates.map((member) => ({
          stateId: member.id,
          name: member.name,
          contributionPercent: member.contributionPercent
        }))
      : [],
    conversionMembers: [createEmptyGeneratedMemberDraft()]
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

function resolveInitialConversionMembers(initialDraft) {
  if (!Array.isArray(initialDraft.conversionMembers) || initialDraft.conversionMembers.length === 0) {
    return [createEmptyGeneratedMemberDraft()];
  }

  return initialDraft.conversionMembers.map((member) => ({
    name: member.name ?? '',
    startingBudgetEur: String(member.startingBudgetEur ?? ''),
    territoryKm2: String(member.territoryKm2 ?? ''),
    contributionPercent: String(member.contributionPercent ?? ''),
    nationalityId: member.nationalityId ?? ''
  }));
}

function validateGeneratedMembers(memberDrafts) {
  const meaningfulMembers = filterGeneratedMemberDrafts(memberDrafts ?? []);
  const seenNames = new Set();

  if (meaningfulMembers.length === 0) {
    return 'Konfederacija mora imati najmanje jednu novu clanicu.';
  }

  for (const member of meaningfulMembers) {
    if (!isGeneratedMemberDraftComplete(member)) {
      return 'Svaka nova clanica mora imati naziv, budzet, teritoriju i procenat budzeta.';
    }

    const normalizedName = member.name.trim().toLocaleLowerCase('sr');

    if (seenNames.has(normalizedName)) {
      return 'Nazivi novih clanica konfederacije moraju biti jedinstveni.';
    }

    seenNames.add(normalizedName);

    if (Number(member.startingBudgetEur) < 0 || !Number.isFinite(Number(member.startingBudgetEur))) {
      return 'Budzet svake nove clanice mora biti nenegativan broj.';
    }

    if (!Number.isInteger(Number(member.territoryKm2)) || Number(member.territoryKm2) < 0) {
      return 'Teritorija svake nove clanice mora biti nenegativan ceo broj.';
    }

    if (!Number.isFinite(Number(member.contributionPercent)) || Number(member.contributionPercent) < 0 || Number(member.contributionPercent) > 100) {
      return 'Procenat budzeta po novoj clanici mora biti izmedju 0 i 100.';
    }
  }

  return '';
}

function validateStateConversionDraft(draft, editedState) {
  const membersError = validateGeneratedMembers(draft.conversionMembers);

  if (membersError) {
    return membersError;
  }

  if (filterGeneratedMemberDrafts(draft.conversionMembers).some((member) => !member.nationalityId)) {
    return 'Svaka nova clanica mora imati izabranu postojecu nacionalnost.';
  }

  const territoryTotal = calculateGeneratedMemberTerritoryTotal(draft.conversionMembers ?? []);
  const expectedTerritory = Number(editedState?.territoryKm2 ?? 0);

  if (territoryTotal !== expectedTerritory) {
    return `Zbir teritorija clanica mora biti ${expectedTerritory.toLocaleString('sr-RS')} km^2.`;
  }

  return '';
}

function validateStateDraft(draft, options = {}) {
  const { mode = 'create', editedState = null } = options;

  if (!draft.name) {
    return 'Naziv drzave je obavezan.';
  }

  if (mode === 'create' && !draft.nationalityId) {
    return 'Izaberi postojecu nacionalnost nove drzave.';
  }

  const isExistingConfederation = mode === 'edit' && Boolean(editedState?.isConfederation);
  const wantsConversion = mode === 'edit' && !editedState?.isConfederation && draft.type === 'confederation';
  const isConfederation = mode === 'create' ? draft.type === 'confederation' : isExistingConfederation;

  if (wantsConversion) {
    return validateStateConversionDraft(draft, editedState);
  }

  // Postojeca konfederacija: clanstvo i doprinosi se ne ureduju u ovom modalu.
  if (isExistingConfederation) {
    return '';
  }

  if (!isConfederation) {
    return '';
  }

  const seenMembers = new Set();

  for (const member of draft.memberBudgets ?? []) {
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
  resolveInitialConversionMembers,
  resolveInitialMemberBudgets,
  resolveStatesSortableValue,
  validateStateDraft
};
