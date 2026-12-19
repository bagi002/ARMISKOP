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
  'Unesi osnovne parametre i države. Čim popuniš jednu državu, automatski se otvara naredni red. Država može odmah biti i konfederacija.',
  'Kontinent je tačne veličine zbira svih teritorija. Prevlači države, zamjenjuj im mjesta, zaključaj položaje, izaberi boje i sa kim moraju graniciti.',
  'Svaka država dobija glavni grad i još gradova prema veličini. Broj stanovnika i položaj su automatski, a ti das imena.',
  'Podesi rijeke, jezera, sume i puteve: klizačima ili ručno (crtaj i koriguj rijeke, četkom dodaj ili briši sumu). Detalji su samo izgled.',
  'Provjeri mapu i podatke prije kreiranja. Mapa samo prikazuje teritorije i ne mijenja obračune u igri.'
];

export {
  CREATION_STEP_DESCRIPTIONS,
  createEmptyCreationStateDraft,
  ensureTrailingCreationStateDraft,
  isCreationStateDraftComplete,
  isCreationStateDraftMeaningful,
  resolveCreationStateDraftsForSubmit
};
