// Zahtjevi stvorenim drzavama (REQ-SW-914, Issue #397): tekstovi akcija i boja procjene.
const KIN_REQUEST_ACTIONS = Object.freeze([
  { kind: 'uprising', label: 'Digni ustanak', area: 'Unutrašnja', pick: 'uprising', hint: 'Sopstveni ustanak bez tvoje uplate; odluku donosi ona.' },
  { kind: 'military', label: 'Uloži u vojsku', area: 'Unutrašnja', pick: null, hint: 'Pola civilnih kasa (obrazovanje, industrija, infrastruktura) ide u vojsku.' },
  { kind: 'war', label: 'Uđi u rat', area: 'Spoljna', pick: 'war', hint: 'Ulazi u tvoj rat ili sama objavljuje rat drugoj državi; ti u njen rat ne ulaziš.' },
  { kind: 'alliance', label: 'Ponudi nam savez', area: 'Spoljna', pick: null, hint: 'Šalje ti ponudu saveza; prihvataš je u Odnosima.' },
  { kind: 'stance_hostile', label: 'Zahladi odnose', area: 'Spoljna', pick: 'state', hint: 'Njen odnos sa izabranom državom pada za 15.' },
  { kind: 'stance_friendly', label: 'Popravi odnose', area: 'Spoljna', pick: 'state', hint: 'Njen odnos sa izabranom državom raste za 15.' }
]);

const KIN_REQUEST_LABELS = Object.freeze({
  ...Object.fromEntries(KIN_REQUEST_ACTIONS.map((action) => [action.kind, action.label])),
  join_war: 'Uđi u nas rat',
  declare_war: 'Objavi rat'
});
const WAR_GROUPS = Object.freeze({ ours: 'U ratu sa nama', others: 'Ostale države' });

// Izbor za rat (REQ-SW-933): nasi ratovi i drzave sa kojima ratujemo, pa sve ostale dozvoljene mete.
function warChoices(option) {
  const declare = (option.declareWar?.targets ?? []).map((target) => ({
    id: `declare_war:${target.stateId}`, kind: 'declare_war', body: { targetStateId: target.stateId },
    group: target.sponsorAtWar ? WAR_GROUPS.ours : WAR_GROUPS.others, label: target.sponsorAtWar ? `${target.name} (zaseban rat)` : target.name, outlook: target.outlook
  }));
  const join = option.wars.map((war) => ({
    id: `join_war:${war.warId}`, kind: 'join_war', body: { warId: war.warId },
    group: WAR_GROUPS.ours, label: war.name, outlook: option.outlook?.joinWar?.[war.warId] ?? null
  }));
  return [...join, ...declare.filter((entry) => entry.group === WAR_GROUPS.ours), ...declare.filter((entry) => entry.group === WAR_GROUPS.others)];
}

// Ciljevi akcije: { id, kind, body, label, group?, outlook }.
function requestChoices(action, option, thirdStates) {
  const entry = (stateId, label) => ({
    id: `${action.kind}:${stateId}`, kind: action.kind, body: { targetStateId: stateId }, label, outlook: resolveOutlook(option, action.kind, stateId)
  });
  if (action.pick === 'war') return warChoices(option);
  if (action.pick === 'uprising') return option.uprisingTargets.map((target) => entry(target.stateId, `${target.name} (${target.cities} grad.)`));
  if (action.pick === 'state') return thirdStates.map((state) => entry(state.stateId, state.name));
  return [];
}

function outlookTone(outlook) {
  if (!outlook) return 'neutral';
  if (outlook.score >= 20) return 'green';
  if (outlook.score >= 0) return 'gold';
  return 'red';
}

// Procjena za izabranu akciju i cilj; null kada akcija nema cilj ili nije dostupna.
function resolveOutlook(option, kind, choice) {
  const outlook = option.outlook ?? {};
  if (kind === 'uprising') return option.uprisingTargets.find((target) => target.stateId === choice)?.outlook ?? null;
  if (kind === 'stance_hostile') return outlook.stanceHostile?.[choice] ?? null;
  if (kind === 'stance_friendly') return outlook.stanceFriendly?.[choice] ?? null;
  return outlook[kind] ?? null;
}

// Razlog zbog kojeg akcija sada nije moguca (bez slanja).
function requestBlocker(option, action, choice = null) {
  if (option.requestedThisTurn.includes(choice?.kind ?? action.kind)) return 'Već traženo u ovom potezu.';
  if (action.kind === 'uprising') return option.uprisingBlocker;
  if (action.kind === 'war' && !choice) return option.declareWar?.blocker ?? 'Nema rata ni države za izbor.';
  if (action.kind === 'alliance' && option.hasAlliance) return 'Savez već postoji.';
  if (action.kind === 'alliance' && option.allianceBlocker) return option.allianceBlocker;
  if (action.kind === 'military' && option.civilBalance <= 0) return 'Nema civilnog novca.';
  return null;
}

export { KIN_REQUEST_ACTIONS, KIN_REQUEST_LABELS, outlookTone, requestBlocker, requestChoices, resolveOutlook };
