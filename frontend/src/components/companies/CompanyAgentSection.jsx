import useCompanyEditor from '../../hooks/useCompanyEditor';
import CompanyDecisionLog from './CompanyDecisionLog';
import CompanyGoalsEditor from './CompanyGoalsEditor';
import CompanyLearningPanels from './CompanyLearningPanels';
import CompanyLearningStatus from './CompanyLearningStatus';
import CompanyMissionCard from './CompanyMissionCard';
import CompanyParametersTable from './CompanyParametersTable';
import { useMultiplayer } from '../../context/MultiplayerContext';

// Sekcija „Agent“: misija u pravilima, tezine ciljeva, parametri, ucenje parametara iz trzista i dnevnik odluka (REQ-SW-169, REQ-SW-170).
function CompanyAgentSection({ simulationId, detail, setDetail, onIndustryChanged }) {
  const editor = useCompanyEditor(setDetail, onIndustryChanged);
  const { company, mission, timeline } = detail;
  const { isMultiplayer } = useMultiplayer();

  return (
    <>
      {editor.error ? <p className="form-message error">{editor.error}</p> : null}
      {editor.message ? <p className="form-message success">{editor.message}</p> : null}
      <div className="companies-section-grid">
        <CompanyLearningStatus detail={detail} />
        <details className="panel-card companies-disclosure"><summary>Misija i strategija agenta</summary><CompanyMissionCard mission={mission} /></details>
      </div>
      {isMultiplayer ? (
        <p className="muted-text">U multiplayer simulaciji AI kompanijama upravljaju iskljucivo njihovi agenti; ciljevi i parametri se samo prate.</p>
      ) : (
        <details className="panel-card companies-disclosure"><summary>Ciljevi i tezine <span>GM podesavanja</span></summary>
          <CompanyGoalsEditor simulationId={simulationId} company={company} mission={mission} editor={editor} />
        </details>
      )}
      <CompanyParametersTable simulationId={simulationId} companyId={company.id} parameters={detail.parameters} mission={mission} timeline={timeline} editor={editor} readOnly={isMultiplayer} />
      <details className="panel-card companies-disclosure"><summary>Istorija ucenja i eksperimenti</summary>
        <CompanyLearningPanels experiments={detail.experiments} parameterChanges={detail.parameterChanges} parameters={detail.parameters} timeline={timeline} />
      </details>
      <details className="panel-card companies-disclosure"><summary>Dnevnik odluka</summary><CompanyDecisionLog decisions={detail.decisions} timeline={timeline} /></details>
    </>
  );
}

export default CompanyAgentSection;
