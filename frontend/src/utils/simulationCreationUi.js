import {
  createEmptyGeneratedMemberDraft,
  filterGeneratedMemberDrafts,
  isGeneratedMemberDraftComplete,
  isGeneratedMemberDraftMeaningful
} from './generatedConfederationMembersUi.js';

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

const CREATION_STEP_DESCRIPTIONS = [
  'Unesi osnovne parametre i drzave. Cim popunis jednu drzavu, automatski se otvara naredni red. Drzava moze odmah biti i konfederacija.',
  'Kontinent je tacne velicine zbira svih teritorija. Prevlaci drzave, zamenjuj im mesta, zakljucaj polozaje, izaberi boje i sa kim moraju graniciti.',
  'Svaka drzava dobija glavni grad i jos gradova prema velicini. Broj stanovnika i polozaj su automatski, a ti das imena.',
  'Podesi rijeke, jezera, sume i puteve: klizacima ili rucno (crtaj i koriguj rijeke, cetkom dodaj ili brisi sumu). Detalji su samo izgled.',
  'Proveri mapu i podatke pre kreiranja. Mapa samo prikazuje teritorije i ne menja obracune u igri.'
];

export {
  CREATION_STEP_DESCRIPTIONS,
  createEmptyCreationStateDraft,
  ensureTrailingCreationStateDraft,
  isCreationStateDraftComplete,
  isCreationStateDraftMeaningful,
  resolveCreationStateDraftsForSubmit
};
