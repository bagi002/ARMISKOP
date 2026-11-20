function describePeacekeepingDraft(mission) {
  if (!mission?.enabled) return '';
  return `Mirovna misija: bataljon pod UN na ${mission.durationTurns} poteza.`;
}

function describePeacekeepingMission(mission) {
  if (!mission) return '';
  return `Mirovna misija: clanice mogu poslati bataljon u UN vojsku na ${mission.durationTurns} poteza.`;
}

export { describePeacekeepingDraft, describePeacekeepingMission };
