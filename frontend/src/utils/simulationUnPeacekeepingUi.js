function describePeacekeepingDraft(mission) {
  if (!mission?.enabled) return '';
  const war = mission.warId ? ` za rat #${mission.warId}` : '';
  return `Mirovna misija${war} omogućava slanje bataljona pod UN na ${mission.durationTurns} poteza.`;
}

function describePeacekeepingMission(mission) {
  if (!mission) return '';
  const war = mission.warName ? ` za rat „${mission.warName}“` : '';
  return `Mirovna misija${war} dozvoljava slanje bataljona u UN vojsku na ${mission.durationTurns} poteza.`;
}

export { describePeacekeepingDraft, describePeacekeepingMission };
