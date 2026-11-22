import useCompanyEditor from '../../hooks/useCompanyEditor';
import { ErrorState, GamePanel } from '../ui';
import CompanyDecisionLog from './CompanyDecisionLog';
import CompanyGoalsEditor from './CompanyGoalsEditor';
import CompanyLearningPanels from './CompanyLearningPanels';
import CompanyLearningStatus from './CompanyLearningStatus';
import CompanyMissionCard from './CompanyMissionCard';
import CompanyParametersTable from './CompanyParametersTable';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useActionToasts from '../../hooks/useActionToasts';

function Disclosure({ summary, hint, children }) {
  return (
    <GamePanel as="details" className="companies-disclosure" chamfered={false}>
      <summary>{summary}{hint ? <span>{hint}</span> : null}</summary>
      {children}
    </GamePanel>
  );
}

// Sekcija „Agent“: misija u pravilima, tezine ciljeva, parametri, ucenje parametara iz trzista i dnevnik odluka (REQ-SW-169, REQ-SW-170, REQ-SW-633).
function CompanyAgentSection({ simulationId, detail, setDetail, onIndustryChanged }) {
  const editor = useCompanyEditor(setDetail, onIndustryChanged);
  useActionToasts({ notice: editor.message });
  const { company, mission, timeline } = detail;
  const { canUseGmTools } = useMultiplayer();

  return (
    <>
      {editor.error ? <ErrorState message={editor.error} /> : null}
      <div className="companies-section-grid">
        <CompanyLearningStatus detail={detail} />
        <Disclosure summary="Misija i strategija agenta"><CompanyMissionCard mission={mission} /></Disclosure>
      </div>
      {!canUseGmTools ? (
        <p className="so-note">U ovoj partiji AI kompanijama upravljaju iskljucivo njihovi agenti; ciljevi i parametri se samo prate.</p>
      ) : (
        <Disclosure summary="Ciljevi i tezine" hint="GM podesavanja">
          <CompanyGoalsEditor simulationId={simulationId} company={company} mission={mission} editor={editor} />
        </Disclosure>
      )}
      <CompanyParametersTable simulationId={simulationId} companyId={company.id} parameters={detail.parameters} mission={mission} timeline={timeline} editor={editor} readOnly={!canUseGmTools} />
      <Disclosure summary="Istorija ucenja i eksperimenti">
        <CompanyLearningPanels experiments={detail.experiments} parameterChanges={detail.parameterChanges} parameters={detail.parameters} timeline={timeline} />
      </Disclosure>
      <Disclosure summary="Dnevnik odluka"><CompanyDecisionLog decisions={detail.decisions} timeline={timeline} /></Disclosure>
    </>
  );
}

export default CompanyAgentSection;
