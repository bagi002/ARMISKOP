import { loadDeploymentPayers } from './alliedDeploymentRepository.js';

// Dodaje redovima naoruzanja vojsku i drzavu koja placa odrzavanje (REQ-SW-939). Sa stateId vraca redove koje ta
// drzava placa: bez stranih jedinica koje su joj poslate i sa svojim jedinicama poslatim savezniku.
async function attachStackPayers(simulationId, ownRows, stateId, readRows) {
  const payers = await loadDeploymentPayers(simulationId);
  const withPayer = (row) => {
    const payer = payers.get(Number(row.group_id)) ?? { armyId: Number(row.army_id), stateId: Number(row.state_id), armyName: row.army_name };
    return { ...row, payer_army_id: payer.armyId, payer_state_id: payer.stateId, payer_army_name: payer.armyName };
  };
  if (stateId === null) return ownRows.map(withPayer);
  const pays = (row) => row.payer_state_id === Number(stateId);
  const sendsUnits = [...payers.values()].some((payer) => payer.stateId === Number(stateId));
  return (sendsUnits ? await readRows(simulationId) : ownRows).map(withPayer).filter(pays);
}

export { attachStackPayers };
