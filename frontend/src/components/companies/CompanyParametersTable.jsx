import { useMemo, useState } from 'react';
import { updateCompanyParameter } from '../../api/simulationCompaniesApi';
import { PARAMETER_GROUPS } from '../../utils/companyAgentUi';
import { DataTable, GamePanel } from '../ui';
import buildParameterColumns from './CompanyParameterRow';

// Parametri agenta po oblastima (REQ-SW-170, REQ-SW-173, REQ-SW-633): granice su samo logicke, agent ih pomera korak po korak,
// a GM moze direktno postaviti vrednost (agent je posle toga dalje koriguje).
function CompanyParametersTable({ simulationId, companyId, parameters, mission, timeline, editor, readOnly = false }) {
  const [drafts, setDrafts] = useState({});
  const tiltKeys = useMemo(() => new Set((mission?.tilt ?? []).map((entry) => entry.key)), [mission]);
  const setDraft = (key, draft) => setDrafts((current) => {
    const next = { ...current };
    if (draft) next[key] = draft; else delete next[key];
    return next;
  });
  const handleSave = async (parameter, draft) => {
    const saved = await editor.run(
      () => updateCompanyParameter(simulationId, companyId, parameter.key, {
        value: draft.value, reason: draft.reason || 'GM korekcija', expectedVersion: parameter.version
      }),
      `Parametar „${parameter.label}“ je sačuvan.`
    );
    if (saved) setDraft(parameter.key, null);
    return saved;
  };
  const columns = buildParameterColumns({ drafts, setDraft, tiltKeys, timeline, isBusy: editor.isBusy, onSave: handleSave, readOnly });
  const groups = PARAMETER_GROUPS.map((group) => ({
    ...group, rows: group.keys.map((key) => parameters.find((parameter) => parameter.key === key)).filter(Boolean)
  }));
  const grouped = new Set(PARAMETER_GROUPS.flatMap((group) => group.keys));
  const rest = parameters.filter((parameter) => !grouped.has(parameter.key));
  if (rest.length > 0) groups.push({ key: 'other', label: 'Ostalo', rows: rest });

  return (
    <GamePanel eyebrow="Agent" title={`Parametri agenta (${parameters.length})`} chamfered={false}>
      <p className="so-note">
        Nema uskih raspona: granica je samo ono sto je logički moguće (npr. avans 0-100%). Agent mijenja parametar uvijek za jedan korak, gore ili dole, dok tržište i ciljevi to opravdavaju.
      </p>
      {groups.map((group) => (
        <section key={group.key} className="co-param-group">
          <h4 className="co-group-title">{group.label}</h4>
          <DataTable columns={columns} rows={group.rows} rowKey="key" label={`Parametri: ${group.label}`} className="companies-parameters-table"
            rowClassName={(parameter) => (drafts[parameter.key] ? 'companies-edit-row' : undefined)} emptyTitle="Nema parametara" />
        </section>
      ))}
    </GamePanel>
  );
}

export default CompanyParametersTable;
