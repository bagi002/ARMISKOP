import { formatRelation, TREATY_KINDS } from './diplomacyUi.js';
import { defenseDeskHref } from './defenseDeskUi.js';
import { formatRoundedNumber } from './displayNumber.js';
import { pickPlural } from './pluralUi.js';

// Kartica „Prijetnje“ na ekranu Ratovi (REQ-SW-1441): riječ sa razlogom, sporazumi i predloženi korak.
const LEVEL_TONES = Object.freeze({ war: 'red', high: 'red', medium: 'gold', low: 'neutral' });
const LEVEL_MARKS = Object.freeze({ war: '⚔', high: '▲', medium: '▬', low: '▽' });

const treatyLabel = (kind) => TREATY_KINDS[kind]?.label ?? kind;
const turns = (count) => `${count} ${pickPlural(count, ['potez', 'poteza', 'poteza'])}`;

function describeDeadline({ turnsLeft, isEnding }) {
  if (turnsLeft === null) return 'bez roka';
  return `${isEnding ? 'raskid' : 'ističe'} ${turnsLeft === 0 ? 'ovog poteza' : `za ${turns(turnsLeft)}`}`;
}

function describeThreat(threat, ownPoints) {
  const hasPoints = threat.points !== null && ownPoints !== null;
  return {
    tone: LEVEL_TONES[threat.level],
    mark: LEVEL_MARKS[threat.level],
    reason: `odnos ${formatRelation(threat.relation).replace('-', '−')} · ${threat.strengthLabel}`,
    strength: hasPoints ? `${formatRoundedNumber(threat.points)} prema naših ${formatRoundedNumber(ownPoints)} poena` : 'Snaga nije poznata, pa ne ulazi u ocjenu',
    agreements: threat.agreements.length ? threat.agreements.map((entry) => `${treatyLabel(entry.kind)}, ${describeDeadline(entry)}`).join(' · ') : 'bez sporazuma',
    note: threat.isNeighbor ? null : 'nije susjed'
  };
}

// Predloženi korak samo vodi na ekran gdje se radnja izvršava.
function resolveThreatStep(record, simulationId, returnTo) {
  const [threat] = record.threats;
  if (!record.step || !threat) return null;
  if (record.step === 'pact') {
    const params = new URLSearchParams({ tab: 'relations', with: threat.stateId, section: 'treaties' });
    return { label: 'Ponudi pakt', to: `/simulations/${simulationId}/states/${record.stateId}?${params}`, text: `${threat.name} je prva na spisku, a pakta o nenapadanju nema.` };
  }
  return {
    label: 'Ojačaj odbranu', to: defenseDeskHref(simulationId, record.stateId, returnTo),
    text: threat.level === 'war' ? `Rat sa državom ${threat.name} je u toku.` : threat.isProtected ? `${threat.name} ima sporazum sa nama, ali je i dalje opasna.` : `${threat.name} nam nije naklonjena, pa pakt vjerovatno ne bi prihvatila.`
  };
}

export { describeDeadline, describeThreat, resolveThreatStep, treatyLabel };
