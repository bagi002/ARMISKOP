import {
  createEmptyGeneratedMemberDraft,
  filterGeneratedMemberDrafts,
  isGeneratedMemberDraftComplete,
  isGeneratedMemberDraftMeaningful
} from './generatedConfederationMembersUi';

function createEmptyCreationStateDraft() {
  return {
    name: '',
    type: 'standard',
    startingBudgetEur: '',
    territoryKm2: '',
    memberStates: [createEmptyGeneratedMemberDraft()]
  };
}

function isDraftValueFilled(value) {
  return String(value ?? '').trim() !== '';
}

function isCreationStateDraftMeaningful(stateDraft) {
  return (
    isDraftValueFilled(stateDraft.name) ||
    isDraftValueFilled(stateDraft.startingBudgetEur) ||
    isDraftValueFilled(stateDraft.territoryKm2) ||
    stateDraft.type === 'confederation' ||
    (stateDraft.memberStates ?? []).some(isGeneratedMemberDraftMeaningful)
  );
}

function isCreationStateDraftComplete(stateDraft) {
  const hasBaseFields = isDraftValueFilled(stateDraft.name) && isDraftValueFilled(stateDraft.startingBudgetEur);

  if (stateDraft.type === 'confederation') {
    const memberDrafts = filterGeneratedMemberDrafts(stateDraft.memberStates ?? []);
    return hasBaseFields && memberDrafts.length > 0 && memberDrafts.every(isGeneratedMemberDraftComplete);
  }

  return hasBaseFields && isDraftValueFilled(stateDraft.territoryKm2);
}

function ensureTrailingCreationStateDraft(stateDrafts) {
  const nextDrafts = stateDrafts.length > 0 ? [...stateDrafts] : [createEmptyCreationStateDraft()];

  while (
    nextDrafts.length > 1 &&
    !isCreationStateDraftMeaningful(nextDrafts[nextDrafts.length - 1]) &&
    !isCreationStateDraftMeaningful(nextDrafts[nextDrafts.length - 2])
  ) {
    nextDrafts.pop();
  }

  const lastDraft = nextDrafts[nextDrafts.length - 1];

  if (isCreationStateDraftComplete(lastDraft)) {
    nextDrafts.push(createEmptyCreationStateDraft());
  }

  return nextDrafts;
}

function resolveCreationStateDraftsForSubmit(stateDrafts) {
  return stateDrafts.filter(isCreationStateDraftMeaningful).map((stateDraft) => {
    if (stateDraft.type !== 'confederation') {
      return stateDraft;
    }

    return {
      ...stateDraft,
      memberStates: filterGeneratedMemberDrafts(stateDraft.memberStates ?? [])
    };
  });
}

export {
  createEmptyCreationStateDraft,
  ensureTrailingCreationStateDraft,
  isCreationStateDraftComplete,
  isCreationStateDraftMeaningful,
  resolveCreationStateDraftsForSubmit
};
