import { Link, useParams } from 'react-router-dom';
import SimulationArmyDetailsView from '../components/SimulationArmyDetailsView';
import { resolveArmyPageHandlers } from '../hooks/armyPageHandlers';
import useSimulationArmyDetails from '../hooks/useSimulationArmyDetails';

function SimulationArmyDetailsPage() {
  const { simulationId, armyId } = useParams();
  const details = useSimulationArmyDetails(simulationId, armyId);
  const { army, error, isLoading, simulation } = details;

  if (isLoading) {
    return (
      <section className="panel-card">
        <p className="muted-text">Ucitavanje detalja vojske...</p>
      </section>
    );
  }

  if (error || !simulation || !army) {
    return (
      <section className="panel-card">
        <h1>Detalji vojske nisu dostupni</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja podataka.'}</p>
        <Link to={`/simulations/${simulationId}/armies`} className="button secondary">
          Nazad na listu vojski
        </Link>
      </section>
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
      {...resolveArmyPageHandlers(details)}
    />
  );
}

export default SimulationArmyDetailsPage;
