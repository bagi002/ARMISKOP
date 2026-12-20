// Aktivna angazovanja u bitkama za NATO oznaku (REQ-SW-333): grupa u bici i holding sa jedinicom u bici.
function attachGroupEngagements(groups, engagementRows) {
  const engagementByGroupId = new Map(engagementRows.map((row) => [
    Number(row.group_id), { battleId: Number(row.battle_id), battleName: row.battle_name, warId: row.war_id == null ? null : Number(row.war_id) }
  ]));
  const groupById = new Map(groups.map((group) => [Number(group.id), group]));

  for (const group of groups) {
    const engagement = engagementByGroupId.get(Number(group.id));
    group.engagedBattleId = engagement?.battleId ?? null;
    group.engagedWarId = engagement?.warId ?? null;
    group.engagedBattleName = engagement?.battleName ?? null;
    group.hasEngagedDescendant = false;
  }

  for (const group of groups) {
    if (group.engagedBattleId === null) continue;
    let parent = groupById.get(Number(group.parentGroupId));
    while (parent && !parent.hasEngagedDescendant) {
      parent.hasEngagedDescendant = true;
      parent = groupById.get(Number(parent.parentGroupId));
    }
  }
}

export { attachGroupEngagements };
