// Raspored jedinica izmedju vojski i brisanje prazne vojske (REQ-SW-451, REQ-SW-559). armies: [{ armyId, name, unitCount,
// units: [{ id, name, movable }], weaponCount, openProcurement, balance, atWar?, hasAttackGoal? }];
// atWar: drzava ima neprijatelja. U miru se prazna vojska ne puni kada je ukljuceno brisanje prazne vojske.
function donorPriority(army) {
  // Mirnodopske / bez napada prvo; ne guliti front koji napada.
  if (army.hasAttackGoal) return 2;
  if (army.atWar) return 1;
  return 0;
}

function planUnitMoves(armies, params, skipEmpty) {
  if (!params.moveUnits || armies.length < 2) return [];
  const counts = new Map(armies.map((army) => [army.armyId, army.unitCount]));
  const pools = new Map(armies.map((army) => [army.armyId, army.units.filter((unit) => unit.movable)]));
  const actions = [];
  const needy = [...armies].filter((army) => army.unitCount < params.minUnits && !(skipEmpty && army.unitCount === 0)).sort((left, right) => left.unitCount - right.unitCount);
  needy.forEach((target) => {
    while (counts.get(target.armyId) < params.minUnits) {
      const donor = armies.filter((army) => army.armyId !== target.armyId && counts.get(army.armyId) > params.donorKeepUnits
        && pools.get(army.armyId).length > 0)
        .sort((left, right) => donorPriority(left) - donorPriority(right)
          || counts.get(right.armyId) - counts.get(left.armyId))[0];
      if (!donor) break;
      const unit = pools.get(donor.armyId).shift();
      counts.set(donor.armyId, counts.get(donor.armyId) - 1);
      counts.set(target.armyId, counts.get(target.armyId) + 1);
      actions.push({
        kind: 'move', fromArmyId: donor.armyId, toArmyId: target.armyId, groupId: unit.id,
        reason: `${unit.name}: iz vojske ${donor.name} u vojsku ${target.name} (ima ${target.unitCount} jedinica, treba ${params.minUnits})`
      });
    }
  });
  return actions;
}

// Samo u miru i nikad posljednja vojska; novac prelazi u vojsku sa najvise jedinica.
function planDeleteEmpty(armies, params, atWar, moves) {
  if (!params.deleteEmpty || atWar || armies.length < 2) return [];
  const receiving = new Set(moves.map((move) => move.toArmyId));
  const empty = armies.filter((army) => army.unitCount === 0 && army.weaponCount === 0 && army.openProcurement === 0 && !receiving.has(army.armyId));
  const keeper = [...armies].filter((army) => !empty.includes(army)).sort((left, right) => right.unitCount - left.unitCount)[0];
  if (!keeper) return [];
  return empty.map((army) => ({
    kind: 'delete', armyId: army.armyId, keeperArmyId: keeper.armyId, balance: army.balance,
    reason: `Brisanje prazne vojske ${army.name}${army.balance > 0 ? ` (novac prelazi u ${keeper.name})` : ''}`
  }));
}

function planArmyBalance(armies, params, atWar) {
  const moves = planUnitMoves(armies, params, !atWar && params.deleteEmpty);
  const deletes = planDeleteEmpty(armies, params, atWar, moves);
  const notes = moves.length || deletes.length ? [] : ['Vojske imaju dovoljno jedinica i nema prazne vojske za brisanje.'];
  return { actions: [...moves, ...deletes], skipped: [], notes };
}

export { planArmyBalance };
