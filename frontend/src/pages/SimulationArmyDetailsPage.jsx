import { useParams } from 'react-router-dom';
import { EmptyState, LoadingState, GameButton, useConfirm } from '../components/ui';
import SimulationArmyDetailsView from '../components/SimulationArmyDetailsView';
import { resolveArmyPageHandlers } from '../hooks/armyPageHandlers';
import useSimulationArmyDetails from '../hooks/useSimulationArmyDetails';

function SimulationArmyDetailsPage() {
  const { simulationId, armyId } = useParams();
  const details = useSimulationArmyDetails(simulationId, armyId);
  const confirm = useConfirm();
  const { army, error, isLoading, simulation } = details;

  if (isLoading) return <LoadingState message="Ucitavanje vojske..." />;

  if (error || !simulation || !army) {
    return (
      <EmptyState title="Vojska nije dostupna" message={error || 'Doslo je do greske prilikom ucitavanja podataka.'}
        action={<GameButton to={`/simulations/${simulationId}/armies`}>Nazad na vojske</GameButton>} />
    );
  }

  return (
    <SimulationArmyDetailsView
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
  );
}

export default SimulationArmyDetailsPage;
