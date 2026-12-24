import { useState } from 'react';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import useStateDebtRepay from '../../../hooks/useStateDebtRepay';
import { buildDutyDocument } from '../../../utils/dutyDocumentUi';
import { marketContractLink } from '../../../utils/marketDeskUi';
import { Dossier } from '../../komanda';
import { GameButton, GameModal } from '../../ui';
import StateArmyUpkeepCard from '../StateArmyUpkeepCard';
import { REPAYABLE_KINDS } from '../StateDebtTable';
import DutyDocument from './DutyDocument';

function RepayButton({ debt, simulationId, stateId, onChanged }) {
  const { busyKey, repay } = useStateDebtRepay({ simulationId, stateId, onChanged });
  return <GameButton busy={Boolean(busyKey)} busyLabel="Otplata…" onClick={() => repay(debt)}>Prijevremena otplata</GameButton>;
}

// Puna tabela naoružanja traži širinu koju papir nema, pa se otvara u prozoru.
function UpkeepTableButton({ upkeep }) {
  const [isOpen, setIsOpen] = useState(false);
  if (!upkeep?.weapons.length) return null;
  return (
    <>
      <GameButton onClick={() => setIsOpen(true)}>Puna tabela naoružanja</GameButton>
      <GameModal isOpen={isOpen} size="wide" title="Naoružanje i održavanje" onClose={() => setIsOpen(false)}>
        <div className="ks-screen ks-duty-upkeep"><StateArmyUpkeepCard upkeep={upkeep} /></div>
      </GameModal>
    </>
  );
}

// Dosije izabrane obaveze kao službeni dokument (REQ-SW-1387, REQ-SW-1428). Održavanje i UN imaju izvještaj i kad nema dospjele stavke.
function StateDutyDossier({ duty, filter, record, simulationId, stateId, timeline, returnTo, onChanged, onOpenLedger }) {
  const { ownsState } = useMultiplayer();
  if (!duty && filter !== 'upkeep' && filter !== 'un') return <Dossier empty={{ title: 'Nema izabrane obaveze', message: 'Izaberi štavku u spisku ili drugi filter.' }} />;
  const { debt, contract, incoming } = duty ?? {};
  const canRepay = debt && !incoming && ownsState(stateId) && debt.status === 'active' && REPAYABLE_KINDS.has(debt.kind);
  const contractLink = contract ? marketContractLink(simulationId, contract.armyId, contract.id, returnTo) : null;
  const showsUpkeep = duty ? duty.id === 'army_upkeep' : filter === 'upkeep';
  const isItem = !debt && !contract;
  const actions = canRepay || contractLink || isItem ? (
    <>
      {canRepay ? <RepayButton debt={debt} simulationId={simulationId} stateId={stateId} onChanged={onChanged} /> : null}
      {contractLink ? <GameButton to={contractLink}>Otvori ugovor</GameButton> : null}
      {showsUpkeep ? <UpkeepTableButton upkeep={record.armyUpkeep} /> : null}
      {isItem ? <GameButton onClick={() => onOpenLedger('expense')}>Knjiga rashoda</GameButton> : null}
    </>
  ) : null;
  return <DutyDocument key={duty?.id ?? filter} document={buildDutyDocument({ duty, filter, record, timeline })} actions={actions} />;
}

export default StateDutyDossier;
