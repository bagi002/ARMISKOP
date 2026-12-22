import { useParams, useSearchParams } from 'react-router-dom';
import { GameButton, ViewState, useConfirm } from '../components/ui';
import { StyleScope } from '../components/komanda';
import { useMultiplayer } from '../context/MultiplayerContext';
import useUiModule from '../hooks/useUiModule';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import { resolveArmyCrumb, resolveArmyMapLink } from '../utils/armyScreenUi';
import SimulationArmyDetailsView from '../components/SimulationArmyDetailsView';
import { resolveArmyPageHandlers } from '../hooks/armyPageHandlers';
import useSimulationArmyDetails from '../hooks/useSimulationArmyDetails';

// Detalj vojske (REQ-SW-482, REQ-SW-957): učitavanje i greška sa ponovnim pokušajem kroz ViewState.
function ArmyDetailsWorkspace({ simulationId, armyId }) {
  const desk = useUiModule('armies');
  usePublishDeskShell(desk);
  const [searchParams] = useSearchParams();
  const { usesSeats } = useMultiplayer();
  const details = useSimulationArmyDetails(simulationId, armyId);
  const confirm = useConfirm();
  const { army, error, isLoading, simulation } = details;

  const registry = resolveArmyCrumb(simulationId, { usesSeats, searchParams, explicitList: desk });
  const back = resolveArmyMapLink(searchParams, simulationId, false) ?? { to: registry.to, label: 'Nazad na vojske' };
  const backAction = <GameButton to={back.to}>{back.label}</GameButton>;

  return (
    <StyleScope active={desk} className={desk ? 'ks-army-screen' : ''}>
      {desk && error && !army ? <div className="ks-army-detail-back">{backAction}</div> : null}
      <ViewState isLoading={isLoading} error={error} hasData={Boolean(simulation && army)} isEmpty={!(simulation && army)} onRetry={details.reload}
        loadingMessage="Učitavanje vojske…" errorTitle="Vojska nije dostupna"
        empty={{ title: 'Vojska nije dostupna', message: 'Podaci ove vojske nisu stigli.', action: backAction }}>
        {() => (
          <SimulationArmyDetailsView
            desk={desk}
            army={army}
            simulation={simulation}
            simulationId={simulationId}
            notice={details.notice}
            groupNameById={details.groupNameById}
            parentGroupOptions={details.parentGroupOptions}
            groupModal={details.groupModal}
            isWeaponModalOpen={details.isWeaponModalOpen}
            transferStack={details.transferStack}
            transferTargetGroupId={details.transferTargetGroupId}
            armyTransferStack={details.armyTransferStack}
            groupArmyTransferGroup={details.groupArmyTransferGroup}
            modernizeStack={details.modernizeStack}
            modernizationPresets={details.modernizationPresets}
            conversionGroup={details.conversionGroup}
            retireStack={details.retireStack}
            modalError={details.modalError}
            isSaving={details.isSaving}
            {...resolveArmyPageHandlers(details, { confirm })}
          />
        )}
      </ViewState>
    </StyleScope>
  );
}

function SimulationArmyDetailsPage() {
  const { simulationId, armyId } = useParams();
  return <ArmyDetailsWorkspace key={`${simulationId}/${armyId}`} simulationId={simulationId} armyId={armyId} />;
}

export default SimulationArmyDetailsPage;
