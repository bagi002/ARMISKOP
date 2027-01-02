// Države koje se mjere (REQ-SW-1572): konfederacija se broji sa članicama kao jedna.
async function ucitajDrzave(all, simulationId) {
  const drzave = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 0 ORDER BY id;', [simulationId]);
  const clanstva = await all('SELECT confederation_state_id k, member_state_id c FROM simulation_confederation_members WHERE simulation_id = ?;', [simulationId]);
  const krov = new Map(clanstva.map((red) => [Number(red.c), Number(red.k)]));
  return {
    // Članica koja je izašla iz konfederacije ubraja se kao zasebna država.
    jedinica: (stateId) => krov.get(Number(stateId)) ?? Number(stateId),
    spisak: drzave.filter((drzava) => !krov.has(Number(drzava.id))).map((drzava) => ({ id: Number(drzava.id), naziv: drzava.name }))
  };
}

export { ucitajDrzave };
