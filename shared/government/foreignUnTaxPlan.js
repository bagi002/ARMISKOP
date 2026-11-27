// Predlog UN takse (REQ-SW-717): bez vazece takse UN nema prihod, pa ni pomoc, mirovne misije ni MMF.
// AI ministar spoljnih poslova predlaze globalnu taksu koju i sam prihvata (acceptUnTaxPercent),
// samo kada nema vazece ni takse na glasanju i kada trezor UN nije dovoljno pun.
const MIN_PROPOSED_TAX = 0.5;
const MAX_PROPOSED_TAX = 2;

function isLive(resolution) {
  return resolution.status === 'pending' || (resolution.status === 'adopted' && !resolution.isRevoked);
}

function globalTaxOf(resolution) {
  return (resolution.rules ?? []).filter((rule) => rule.type === 'un_tax' && rule.targetScope === 'global')
    .reduce((sum, rule) => sum + Math.max(0, Number(rule.amount) || 0), 0);
}

// Zbir globalne UN takse u vazecim i rezolucijama na glasanju.
function liveGlobalTaxPercent(snapshot) {
  return (snapshot.resolutions ?? []).filter(isLive).reduce((sum, resolution) => sum + globalTaxOf(resolution), 0);
}

// Procjena godisnjeg prihoda UN po potezu: zbir budzeta clanica * procenat (gruba mjera, budzet umjesto priliva).
function treasuryTarget(snapshot, percent, turns) {
  const budgets = (snapshot.memberStates ?? []).reduce((sum, member) => sum + Math.max(0, Number(member.budget) || 0), 0);
  return budgets * (percent / 100) * turns;
}

function planUnTax(world, snapshot, params) {
  if (params.proposeUnTax === false) return null;
  const percent = Math.min(MAX_PROPOSED_TAX, Number(params.acceptUnTaxPercent) || 0);
  if (percent < MIN_PROPOSED_TAX) return null;
  if ((snapshot.memberStates ?? []).length < 2) return null;
  if (liveGlobalTaxPercent(snapshot) > 0) return null;
  const treasury = Math.max(0, Number(snapshot.treasuryBudget) || 0);
  const target = treasuryTarget(snapshot, percent, Math.max(1, Number(params.unTreasuryTurns) || 8));
  if (target > 0 && treasury >= target) return null;
  return {
    type: 'un_tax',
    percent,
    reason: `Predlog rezolucije: UN taksa ${percent}% za sve clanice (UN trezor ${Math.round(treasury).toLocaleString('de-DE')} EUR, bez prihoda)`
  };
}

function buildUnTaxPayload(world, action) {
  return {
    title: `Budzet UN: taksa ${action.percent}%`,
    description: `${world.stateName} predlaze UN taksu od ${action.percent}% za sve clanice, da UN ima prihod za pomoc, mirovne misije i MMF.`,
    proposerStateId: world.stateId,
    resolutionKind: 'new',
    targetScope: 'global',
    rules: [{ kind: 'restriction', type: 'un_tax', amount: action.percent }]
  };
}

export { buildUnTaxPayload, liveGlobalTaxPercent, planUnTax };
