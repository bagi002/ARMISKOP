// Pri administrativnoj predaji holdera: official se mijenja samo ako je izvor
// zvanicno posjedovao celiju. Okupacija (official !== from) ostaje okupacija
// pod novim holderom (REQ-SW-544).

function applyHolderTransferKeepingOccupation(map, locals, fromStateId, toStateId, { recognize = true } = {}) {
  const from = Number(fromStateId);
  const to = Number(toStateId);
  let recognized = 0;
  let keptOccupied = 0;
  locals.forEach((local) => {
    const official = Number(map.officials[local]);
    map.holders[local] = to;
    if (!recognize) return;
    if (official === from) {
      map.officials[local] = to;
      recognized += 1;
      return;
    }
    keptOccupied += 1;
  });
  return { recognized, keptOccupied };
}

export { applyHolderTransferKeepingOccupation };
