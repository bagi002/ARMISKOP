// Oznaka zavrsenih AI faza poteza (REQ-SW-723): ai_phases_turn = broj poteza cije su AI faze (premijer, ministri,
// generali, saglasnost, AI odluke...) dovrsene. Postojece partije dobijaju trenutni potez (smatra se odradjenim).
async function ensureAiPhasesSchema(run, all) {
  const columns = await all('PRAGMA table_info(simulations);');
  if (!columns.some((column) => column.name === 'ai_phases_turn')) {
    await run('ALTER TABLE simulations ADD COLUMN ai_phases_turn INTEGER;');
    await run('UPDATE simulations SET ai_phases_turn = turn_number;');
  }
}

export { ensureAiPhasesSchema };
