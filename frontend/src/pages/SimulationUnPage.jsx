import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchSimulationById } from '../api/simulationsApi';
import SimulationUnView from '../components/SimulationUnView';
import useSimulationUnActions from '../hooks/useSimulationUnActions';

function SimulationUnPage() {
  const { simulationId } = useParams();
  const [simulation, setSimulation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const unActions = useSimulationUnActions(simulationId, setSimulation);

  useEffect(() => {
    let isActive = true;

    async function loadSimulation() {
      try {
        const response = await fetchSimulationById(simulationId);

        if (isActive) {
          setSimulation(response);
        }
      } catch (loadError) {
        if (isActive) {
          setError(loadError.message);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadSimulation();

    return () => {
      isActive = false;
    };
  }, [simulationId]);

  if (isLoading) {
    return (
      <section className="panel-card">
        <p className="muted-text">Ucitavanje UN modula...</p>
      </section>
    );
  }

  if (error || !simulation?.unOrganization) {
    return (
      <section className="panel-card">
        <h1>UN modul nije dostupan</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja UN podataka.'}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">
          Nazad na pocetnu simulacije
        </Link>
      </section>
    );
  }

  return (
    <SimulationUnView
      simulation={simulation}
      simulationId={simulationId}
      resolutionDraft={unActions.resolutionDraft}
      membershipError={unActions.membershipError}
      membershipMessage={unActions.membershipMessage}
      resolutionError={unActions.resolutionError}
      resolutionMessage={unActions.resolutionMessage}
      transferError={unActions.transferError}
      transferMessage={unActions.transferMessage}
      imfLoanError={unActions.imfLoanError}
      imfLoanMessage={unActions.imfLoanMessage}
      armyError={unActions.armyError}
      armyMessage={unActions.armyMessage}
      isSubmittingMembershipAction={unActions.isSubmittingMembershipAction}
      isSubmittingResolutionAction={unActions.isSubmittingResolutionAction}
      isSubmittingTransfer={unActions.isSubmittingTransfer}
      isSubmittingImfLoan={unActions.isSubmittingImfLoan}
      isSubmittingArmy={unActions.isSubmittingArmy}
      onResolutionDraftChange={unActions.setResolutionDraft}
      onCreateMembershipRequest={unActions.handleCreateMembershipRequest}
      onVoteMembershipRequest={unActions.handleVoteMembershipRequest}
      onCreateResolution={unActions.handleCreateResolution}
      onVoteResolution={unActions.handleVoteResolution}
      onCreateTransfer={unActions.handleCreateTransfer}
      onCreateImfLoan={unActions.handleCreateImfLoan}
      onCreateArmy={unActions.handleCreateArmy}
    />
  );
}

export default SimulationUnPage;
