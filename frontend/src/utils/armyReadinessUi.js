import {
  ARMY_UPKEEP_RATE_PER_TURN,
  FORMATION_UPKEEP_DIVISOR,
  READINESS_LABELS,
  RESERVE_TRANSIT_TURNS,
  RESERVE_UPKEEP_DIVISOR,
  isTransitKind,
  isTransitionReadiness
} from '../../../shared/weapons/armyReadinessPolicy.js';

const READINESS_TONES = Object.freeze({
  active: 'is-active',
  reserve: 'is-reserve',
  formation: 'is-formation'
});

const ZONE_BY_READINESS = Object.freeze({
  active: 'active',
  reserve: 'reserve',
  formation: 'formation',
  formation_entering: 'formation',
  formation_leaving: 'formation'
});

function isStackInTransit(stack) {
  return isTransitKind(stack?.transitKind ?? stack?.readiness);
}

function isFormationPhaseReadiness(readiness) {
  return isTransitionReadiness(readiness) && !isTransitKind(readiness);
}

function resolveReadinessBadge(stack) {
  const readiness = stack?.readiness ?? 'active';
  const label = READINESS_LABELS[readiness] ?? READINESS_LABELS.active;
  if (isTransitKind(readiness)) {
    return {
      label: `${label} - potez ${stack.transitReadyTurn}`,
      tone: 'is-transit',
      title: 'U prebacivanju: ne može se premještati niti ulaziti u bitke, održava se kao aktivno.'
    };
  }
  if (isFormationPhaseReadiness(readiness)) {
    return {
      label,
      tone: 'is-transit',
      title: 'Jedinica mijenja rezervni sastav: naoružanje se ne premješta, ne ide u bitke i održava se kao aktivno.'
    };
  }
  if (readiness === 'reserve') {
    return { label, tone: READINESS_TONES.reserve, title: `Održavanje ${RESERVE_UPKEEP_DIVISOR}x manje, ali stari 50% brze.` };
  }
  if (readiness === 'formation') {
    return {
      label,
      tone: READINESS_TONES.formation,
      title: `Održavanje ${FORMATION_UPKEEP_DIVISOR}x manje, stari 10% brze, jedinica ne ide u bitke.`
    };
  }
  return { label, tone: READINESS_TONES.active, title: 'Puno održavanje, normalno starenje.' };
}

const SHORT_READINESS_LABELS = Object.freeze({
  reserve: 'Rezerva',
  formation: 'Rez. sastav',
  to_reserve: '→ rezerva',
  to_active: '→ aktivno',
  to_formation: '→ rez. sastav',
  formation_entering: '→ rez. sastav',
  formation_leaving: '→ aktivno'
});

// Kratka oznaka za red tabele; puni opis je u title i u bocnom panelu.
function resolveShortReadinessLabel(stack) {
  return SHORT_READINESS_LABELS[stack?.readiness] ?? resolveReadinessBadge(stack).label;
}

function resolveTransferBlockReason(stack) {
  if (isStackInTransit(stack)) return `Naoružanje je u prebacivanju do poteza ${stack.transitReadyTurn}.`;
  if (isFormationPhaseReadiness(stack?.readiness)) return 'Jedinica je u prelazu rezervnog sastava.';
  return '';
}

const TRANSIT_NOTES = Object.freeze({
  reserve: `Prebacivanje u rezervu traje ${RESERVE_TRANSIT_TURNS.to_reserve} potez`,
  active: `Prelazak u aktivni sastav traje ${RESERVE_TRANSIT_TURNS.to_active} poteza`,
  formation: `Prebacivanje u rezervni sastav traje ${RESERVE_TRANSIT_TURNS.to_formation} poteza`
});

// Napomena u modalu premestanja kada cilj prelazi granicu zone (aktivno, rezerva, rezervni sastav).
function resolveReserveMoveNote(stack, targetGroup) {
  if (!stack || !targetGroup) return '';
  if (targetGroup.zonePhase) {
    return `Ciljna jedinica je u prelazu rezervnog sastava do poteza ${targetGroup.zoneReadyTurn}; premještanje nije moguće.`;
  }
  const sourceZone = ZONE_BY_READINESS[stack.readiness ?? 'active'] ?? 'active';
  const targetZone = targetGroup.zone ?? (targetGroup.isReserve ? 'reserve' : 'active');
  if (sourceZone === targetZone) return '';
  return `${TRANSIT_NOTES[targetZone]}: do tada se održava kao aktivno i ne može u bitku.`;
}

function formatUpkeepRateLabel() {
  const activePercent = ARMY_UPKEEP_RATE_PER_TURN * 100;
  const reservePercent = activePercent / RESERVE_UPKEEP_DIVISOR;
  const formationPercent = Math.round((activePercent / FORMATION_UPKEEP_DIVISOR) * 100) / 100;
  return `${activePercent.toLocaleString('sr-RS')}% cijene po potezu (rezerva ${reservePercent.toLocaleString('sr-RS')}%, rezervni sastav ${formationPercent.toLocaleString('sr-RS')}%)`;
}

export {
  formatUpkeepRateLabel,
  isStackInTransit,
  resolveReadinessBadge,
  resolveReserveMoveNote,
  resolveShortReadinessLabel,
  resolveTransferBlockReason
};
