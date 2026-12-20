import { useState } from 'react';
import AdmitConfederationMemberCard from '../confederation/AdmitConfederationMemberCard';
import AssignTerritoryModal from '../confederation/AssignTerritoryModal';
import IndependenceActions from '../confederation/IndependenceActions';
import { GameButton, GameModal } from '../ui';
import FoundCityModal from './FoundCityModal';
import StateDevelopmentActions from './StateDevelopmentActions';

// Kompaktna traka odluka na kartici Gradovi: dugmad otvaraju modal, imenik gradova ostaje odmah vidljiv.
function StateCitiesActions({ simulationId, record, manage, desk = false }) {
  const { state } = record;
  const [modal, setModal] = useState('');
  const close = () => setModal('');
  const after = () => {
    close();
    manage.onRefresh?.();
  };

  return (
    <>
      {desk ? <h3>Odluke o teritoriji</h3> : null}
      <div className="state-cities-actions" role="group" aria-label="Odluke o gradovima">
        <GameButton size="small" variant="secondary" onClick={() => setModal('infra')}>Uloži u infrastrukturu…</GameButton>
        {!desk || !state.isExile ? <GameButton size={desk ? undefined : 'small'} variant={desk ? 'primary' : 'secondary'} onClick={() => setModal('found')}>Osnuj grad…</GameButton> : null}
        {state.isConfederation && state.canInvestMembers ? (
          <>
            <GameButton size="small" variant="secondary" onClick={() => setModal('admit')}>Primi članicu...</GameButton>
            <GameButton size="small" variant="secondary" disabled={!(state.members ?? []).length} onClick={() => setModal('territory')}>
              Raspodijeli teritoriju...
            </GameButton>
          </>
        ) : null}
        <GameButton size="small" variant="ghost" onClick={() => setModal('independence')}>Nezavisnost / republika...</GameButton>
      </div>

      <GameModal isOpen={modal === 'infra'} eyebrow="Odluke" title="Infrastruktura svih gradova" onClose={close} size="wide">
        <StateDevelopmentActions kind="infrastructure" {...record} {...manage} />
      </GameModal>

      {modal === 'found' ? (
        <FoundCityModal simulationId={simulationId} stateId={state.id} onClose={close} onCreated={after} />
      ) : null}

      <GameModal isOpen={modal === 'admit'} eyebrow="Konfederacija" title="Primi članicu" onClose={close} size="wide">
        <AdmitConfederationMemberCard simulationId={simulationId} stateId={state.id} onDone={after} />
      </GameModal>

      {modal === 'territory' ? (
        <AssignTerritoryModal
          simulationId={simulationId}
          confederationStateId={state.id}
          members={state.members ?? []}
          onClose={close}
          onDone={after}
        />
      ) : null}

      <GameModal isOpen={modal === 'independence'} eyebrow="Teritorija" title="Nezavisnost i republike" onClose={close}>
        <IndependenceActions simulationId={simulationId} state={state} canManage onDone={after} />
      </GameModal>
    </>
  );
}

export default StateCitiesActions;
