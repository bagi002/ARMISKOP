function createEmptyGeneratedMemberDraft() {
  return {
    name: '',
    startingBudgetEur: '',
    territoryKm2: '',
    contributionPercent: ''
  };
}

function isDraftValueFilled(value) {
  return String(value ?? '').trim() !== '';
}

function isGeneratedMemberDraftMeaningful(memberDraft) {
  return (
    isDraftValueFilled(memberDraft.name) ||
    isDraftValueFilled(memberDraft.startingBudgetEur) ||
    isDraftValueFilled(memberDraft.territoryKm2) ||
    isDraftValueFilled(memberDraft.contributionPercent)
  );
}

function isGeneratedMemberDraftComplete(memberDraft) {
  return (
    isDraftValueFilled(memberDraft.name) &&
    isDraftValueFilled(memberDraft.startingBudgetEur) &&
    isDraftValueFilled(memberDraft.territoryKm2) &&
    isDraftValueFilled(memberDraft.contributionPercent)
  );
}

function ensureTrailingGeneratedMemberDraft(memberDrafts) {
  const nextDrafts = memberDrafts.length > 0 ? [...memberDrafts] : [createEmptyGeneratedMemberDraft()];

  while (
    nextDrafts.length > 1 &&
    !isGeneratedMemberDraftMeaningful(nextDrafts[nextDrafts.length - 1]) &&
    !isGeneratedMemberDraftMeaningful(nextDrafts[nextDrafts.length - 2])
  ) {
    nextDrafts.pop();
  }

  const lastDraft = nextDrafts[nextDrafts.length - 1];

  if (isGeneratedMemberDraftComplete(lastDraft)) {
    nextDrafts.push(createEmptyGeneratedMemberDraft());
  }

  return nextDrafts;
}

function filterGeneratedMemberDrafts(memberDrafts) {
  return memberDrafts.filter(isGeneratedMemberDraftMeaningful);
}

function calculateGeneratedMemberTerritoryTotal(memberDrafts) {
  return filterGeneratedMemberDrafts(memberDrafts).reduce((total, memberDraft) => {
    const territory = Number(memberDraft.territoryKm2);
    return Number.isFinite(territory) ? total + territory : total;
  }, 0);
}

export {
  calculateGeneratedMemberTerritoryTotal,
  createEmptyGeneratedMemberDraft,
  ensureTrailingGeneratedMemberDraft,
  filterGeneratedMemberDrafts,
  isGeneratedMemberDraftComplete,
  isGeneratedMemberDraftMeaningful
};
