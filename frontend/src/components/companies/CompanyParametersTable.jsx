import { updateCompanyParameter } from '../../api/simulationCompaniesApi';
import { PARAMETER_GROUPS } from '../../utils/companyAgentUi';
import CompanyParameterRow from './CompanyParameterRow';

// Parametri agenta po oblastima (REQ-SW-170, REQ-SW-173): granice su samo logicke, agent ih pomera korak po korak,
// a GM moze direktno postaviti vrednost (agent je posle toga dalje koriguje).
function CompanyParametersTable({ simulationId, companyId, parameters, mission, timeline, editor, readOnly = false }) {
  const tiltKeys = new Set((mission?.tilt ?? []).map((entry) => entry.key));
  const handleSave = (parameter, draft) => editor.run(
    () => updateCompanyParameter(simulationId, companyId, parameter.key, {
      value: draft.value, reason: draft.reason || 'GM korekcija', expectedVersion: parameter.version
    }),
    `Parametar „${parameter.label}“ je sacuvan.`
  );
  const groups = PARAMETER_GROUPS.map((group) => ({
    ...group, rows: group.keys.map((key) => parameters.find((parameter) => parameter.key === key)).filter(Boolean)
  }));
  const grouped = new Set(PARAMETER_GROUPS.flatMap((group) => group.keys));
  const rest = parameters.filter((parameter) => !grouped.has(parameter.key));
  if (rest.length > 0) groups.push({ key: 'other', label: 'Ostalo', rows: rest });

  return (
    <section className="panel-card">
      <h3>Parametri agenta ({parameters.length})</h3>
      <p className="muted-text">
        Nema uskih raspona: granica je samo ono sto je logicki moguce (npr. avans 0-100%). Agent menja parametar uvek za jedan korak, gore ili dole, dok trziste i ciljevi to opravdavaju.
      </p>
      <div className="market-table-wrap">
        <table className="procurement-mini-table companies-parameters-table">
          <thead><tr><th>Parametar</th><th>Vrednost</th><th>Korak · granice</th><th>Menja</th><th>Poslednja promena</th>{readOnly ? null : <th />}</tr></thead>
          {groups.map((group) => (
            <tbody key={group.key}>
              <tr className="companies-group-row"><th colSpan={readOnly ? 5 : 6}>{group.label}</th></tr>
              {group.rows.map((parameter) => (
                <CompanyParameterRow key={`${parameter.key}-${parameter.version}`} parameter={parameter} isTilted={tiltKeys.has(parameter.key)}
                  timeline={timeline} isBusy={editor.isBusy} onSave={handleSave} readOnly={readOnly} />
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}

export default CompanyParametersTable;
