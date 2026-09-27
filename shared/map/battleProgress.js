// Napredak aktivnih bitaka: front > 0 - prve celije podrucja napada koje odbrana jos drzi prelaze
// napadacu; front < 0 - prve celije zaledja napadaca prelaze braniocu. Vraca novi niz drzalaca
// (map.holders se ne menja); isti rezultat koriste prikaz mape i vlasnistvo gradova tokom bitke.
// battles: [{ frontPosition, targetCells, backlineCells, attackerStateId, defenderStateId }].
function applyBattleProgress(map, battles = []) {
  const holders = [...map.holders];
  const localByCell = new Map(map.landCells.map((cell, local) => [Number(cell), local]));
  battles.forEach((battle) => {
    const count = Math.round(Math.abs(Number(battle.frontPosition) || 0) / map.cellKm2);
    if (count === 0) return;
    const advancing = battle.frontPosition > 0;
    const cells = (advancing ? battle.targetCells : battle.backlineCells) ?? [];
    const loser = advancing ? battle.defenderStateId : battle.attackerStateId;
    const gainer = advancing ? battle.attackerStateId : battle.defenderStateId;
    if (loser === null || gainer === null) return;
    let moved = 0;
    for (const cell of cells) {
      if (moved >= count) break;
      const local = localByCell.get(Number(cell));
      if (local === undefined || holders[local] !== loser) continue;
      holders[local] = gainer;
      moved += 1;
    }
  });
  return holders;
}

export { applyBattleProgress };
