function parsePositiveInteger(value, fieldLabel) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldLabel} mora biti pozitivan ceo broj.`);
  }

  return parsed;
}

function normalizeStateName(nameValue, fieldLabel = 'Naziv drzave') {
  const normalizedName = nameValue?.trim();

  if (!normalizedName) {
    throw new Error(`${fieldLabel} je obavezan.`);
  }

  return normalizedName;
}

function normalizeStateType(typeValue) {
  if (typeValue === undefined || typeValue === null || typeValue === '') {
    return 'standard';
  }

  if (typeValue !== 'standard' && typeValue !== 'confederation') {
    throw new Error('Tip drzave mora biti "standard" ili "confederation".');
  }

  return typeValue;
}

function resolveBudgetValue(stateDraft) {
  if (stateDraft.startingBudgetEur !== undefined) {
    return stateDraft.startingBudgetEur;
  }

  return stateDraft.startingBudget;
}

function resolveTerritoryValue(stateDraft) {
  if (stateDraft.territoryKm2 !== undefined) {
    return stateDraft.territoryKm2;
  }

  return stateDraft.territories;
}

function normalizeBudgetValue(value, fieldLabel) {
  if (value === undefined || value === null || value === '') {
    throw new Error(`${fieldLabel} je obavezan.`);
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`${fieldLabel} mora biti nenegativan broj.`);
  }

  return parsed;
}

function normalizeTerritoryValue(value, fieldLabel) {
  if (value === undefined || value === null || value === '') {
    throw new Error(`${fieldLabel} je obavezna.`);
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${fieldLabel} mora biti nenegativan ceo broj.`);
  }

  return parsed;
}

function normalizeContributionPercent(value, fieldLabel) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    throw new Error(`${fieldLabel} mora biti izmedju 0 i 100.`);
  }

  return parsed;
}

// optionalSkip: za PATCH postojece konfederacije — null znaci "ne diraj clanstvo" (REQ-SW-532).
// Prazan niz pri optionalSkip takodje ne dira clanstvo (izbjegava slucajno brisanje pri preimenovanju).
function normalizeMemberBudgets(memberBudgets, { optionalSkip = false } = {}) {
  if (memberBudgets === undefined || memberBudgets === null) {
    return optionalSkip ? null : [];
  }

  if (!Array.isArray(memberBudgets)) {
    throw new Error('Clanice konfederacije moraju biti prosledjene kao lista.');
  }

  if (optionalSkip && memberBudgets.length === 0) {
    return null;
  }

  return memberBudgets.map((memberDraft, index) => {
    const rowNumber = index + 1;

    return {
      stateId: parsePositiveInteger(memberDraft.stateId, `ID clanice #${rowNumber}`),
      contributionPercent: normalizeContributionPercent(
        memberDraft.contributionPercent,
        `Procenat doprinosa clanice #${rowNumber}`
      )
    };
  });
}

function normalizeNewConfederationMemberDrafts(memberDrafts, options = {}) {
  const { required = false, labelPrefix = 'Clanica konfederacije' } = options;

  if (memberDrafts === undefined || memberDrafts === null) {
    if (required) {
      throw new Error('Konfederacija mora imati najmanje jednu clanicu.');
    }

    return [];
  }

  if (!Array.isArray(memberDrafts)) {
    throw new Error('Nove clanice konfederacije moraju biti prosledjene kao lista.');
  }

  if (required && memberDrafts.length === 0) {
    throw new Error('Konfederacija mora imati najmanje jednu clanicu.');
  }

  const seenNames = new Set();

  return memberDrafts.map((memberDraft, index) => {
    const rowLabel = `${labelPrefix} #${index + 1}`;
    const name = normalizeStateName(memberDraft.name, `Naziv za ${rowLabel}`);
    const normalizedKey = name.toLocaleLowerCase('sr');

    if (seenNames.has(normalizedKey)) {
      throw new Error('Nazivi novih clanica konfederacije moraju biti jedinstveni.');
    }

    seenNames.add(normalizedKey);

    return {
      name,
      startingBudgetEur: normalizeBudgetValue(resolveBudgetValue(memberDraft), `Pocetni budzet za ${rowLabel}`),
      ...(memberDraft.nationalityId !== undefined ? { nationalityId: memberDraft.nationalityId } : {}),
      territoryKm2: normalizeTerritoryValue(resolveTerritoryValue(memberDraft), `Teritorija za ${rowLabel}`),
      contributionPercent: normalizeContributionPercent(
        memberDraft.contributionPercent,
        `Procenat doprinosa za ${rowLabel}`
      )
    };
  });
}

function normalizeCreateSimulationStateDraft(stateDraft, index) {
  const stateNumber = index + 1;
  const type = normalizeStateType(stateDraft.type);
  const name = normalizeStateName(stateDraft.name, `Naziv drzave #${stateNumber}`);
  const startingBudgetEur = normalizeBudgetValue(resolveBudgetValue(stateDraft), `Pocetni budzet drzave #${stateNumber}`);

  if (type === 'confederation') {
    return {
      name,
      type,
      startingBudgetEur,
      territoryKm2: 0,
      memberStates: normalizeNewConfederationMemberDrafts(stateDraft.memberStates, {
        required: true,
        labelPrefix: `Clanica drzave #${stateNumber}`
      })
    };
  }

  return {
    name,
    type,
    startingBudgetEur,
    territoryKm2: normalizeTerritoryValue(resolveTerritoryValue(stateDraft), `Teritorija drzave #${stateNumber}`),
    memberStates: []
  };
}

export {
  normalizeContributionPercent,
  normalizeCreateSimulationStateDraft,
  normalizeMemberBudgets,
  normalizeNewConfederationMemberDrafts,
  normalizeStateName,
  normalizeStateType,
  parsePositiveInteger
};
