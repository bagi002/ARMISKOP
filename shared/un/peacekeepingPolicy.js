// Mirovna misija: clanica salje bataljon pod UN komandu na ogranicen period (REQ-SW-554).
const PEACEKEEPING_LIMITS = Object.freeze({
  minDurationTurns: 1,
  maxDurationTurns: 60,
  defaultDurationTurns: 12
});

function normalizePeacekeepingMission(value) {
  if (value === undefined || value === null) return null;
  if (value === false || value.enabled === false) return null;
  const raw = Number(value.durationTurns ?? value);
  const durationTurns = Number.isInteger(raw) ? raw : PEACEKEEPING_LIMITS.defaultDurationTurns;
  if (durationTurns < PEACEKEEPING_LIMITS.minDurationTurns || durationTurns > PEACEKEEPING_LIMITS.maxDurationTurns) {
    throw new Error(
      `Trajanje mirovne misije mora biti ceo broj od ${PEACEKEEPING_LIMITS.minDurationTurns} do ${PEACEKEEPING_LIMITS.maxDurationTurns} poteza.`
    );
  }
  return { durationTurns };
}

function describePeacekeepingMission(mission) {
  if (!mission) return '';
  return `Mirovna misija: clanice mogu poslati bataljon u UN vojsku na ${mission.durationTurns} poteza.`;
}

export { PEACEKEEPING_LIMITS, describePeacekeepingMission, normalizePeacekeepingMission };
