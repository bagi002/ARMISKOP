// Zahtjevi stvorenim drzavama (REQ-SW-914, Issue #397): tekstovi akcija i boja procjene.
const KIN_REQUEST_ACTIONS = Object.freeze([
  { kind: 'uprising', label: 'Digni ustanak', area: 'Unutrasnja', pick: 'uprising', hint: 'Sopstveni ustanak bez tvoje uplate; odluku donosi ona.' },
  { kind: 'military', label: 'Ulozi u vojsku', area: 'Unutrasnja', pick: null, hint: 'Pola civilnih kasa (obrazovanje, industrija, infrastruktura) ide u vojsku.' },
  { kind: 'join_war', label: 'Udji u nas rat', area: 'Spoljna', pick: 'war', hint: 'Staje na tvoju stranu u izabranom aktivnom ratu.' },
  { kind: 'alliance', label: 'Ponudi nam savez', area: 'Spoljna', pick: null, hint: 'Salje ti ponudu saveza; prihvatas je u Odnosima.' },
  { kind: 'stance_hostile', label: 'Zahladi odnose', area: 'Spoljna', pick: 'state', hint: 'Njen odnos sa izabranom drzavom pada za 15.' },
  { kind: 'stance_friendly', label: 'Popravi odnose', area: 'Spoljna', pick: 'state', hint: 'Njen odnos sa izabranom drzavom raste za 15.' }
]);

const KIN_REQUEST_LABELS = Object.freeze(Object.fromEntries(KIN_REQUEST_ACTIONS.map((action) => [action.kind, action.label])));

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
  if (kind === 'join_war') return outlook.joinWar?.[choice] ?? null;
  if (kind === 'stance_hostile') return outlook.stanceHostile?.[choice] ?? null;
  if (kind === 'stance_friendly') return outlook.stanceFriendly?.[choice] ?? null;
  return outlook[kind] ?? null;
}

// Razlog zbog kojeg akcija sada nije moguca (bez slanja).
function requestBlocker(option, action) {
  if (option.requestedThisTurn.includes(action.kind)) return 'Vec trazeno u ovom potezu.';
  if (action.kind === 'uprising') return option.uprisingBlocker;
  if (action.kind === 'join_war' && !option.wars.length) return 'Nemas aktivan rat u koji ona nije usla.';
  if (action.kind === 'alliance' && option.hasAlliance) return 'Savez vec postoji.';
  if (action.kind === 'military' && option.civilBalance <= 0) return 'Nema civilnog novca.';
  return null;
}

export { KIN_REQUEST_ACTIONS, KIN_REQUEST_LABELS, outlookTone, requestBlocker, resolveOutlook };
