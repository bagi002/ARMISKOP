import { useState } from 'react';
import { buildStylePayload, resolveGeneralStyle } from '../../../../../shared/military/generalStyles.js';
import useArmyGeneral from '../../../hooks/useArmyGeneral';
import ErrorState from '../../ui/ErrorState';
import LoadingState from '../../ui/LoadingState';
import GeneralBudgetCard from './GeneralBudgetCard';
import GeneralGoalsCard from './GeneralGoalsCard';
import GeneralOptionDetail from './GeneralOptionDetail';
import GeneralOptionList from './GeneralOptionList';
import GeneralStyleBar from './GeneralStyleBar';
import GeneralStylePreview from './GeneralStylePreview';

// Kartica General vojske (REQ-SW-401, REQ-SW-1373): stil iznad osam opcija, detalj izabrane opcije, ciljevi, sektori i zahtjev za budžet.
function ArmyGeneralView({ simulationId, armyId }) {
  const general = useArmyGeneral(simulationId, armyId);
  const [selectedKey, setSelectedKey] = useState(null);
  const [proposed, setProposed] = useState(null);
  const { record, error, busy } = general;

  if (!record) {
    return error ? <ErrorState message={error} /> : <LoadingState message="Učitavanje generala…" />;
  }
  const { options, mandateDriven } = record;
  const option = options.find(({ key }) => key === selectedKey) ?? options[0];
  const select = (key) => { setSelectedKey(key); setProposed(null); };
  const applyStyle = async () => {
    if (await general.applyOptions(buildStylePayload(options, proposed))) setProposed(null);
  };

  return (
    <div className="ks-general">
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      {mandateDriven ? (
        <p className="ks-panel ks-general-un">UN vojska: AI general je uvijek uključen, a ciljevi i neprijatelji dolaze isključivo iz važećih mandata rezolucija.</p>
      ) : (
        <GeneralStyleBar current={resolveGeneralStyle(options)} proposed={proposed} busy={busy} onPropose={setProposed}
          enabledCount={options.filter(({ enabled }) => enabled).length} optionCount={options.length} />
      )}
      <div className="ks-general-work">
        <GeneralOptionList options={options} selectedKey={proposed ? null : option.key} busy={busy || mandateDriven} onSelect={select} onToggle={general.toggleOption} />
        {proposed && !mandateDriven ? (
          <GeneralStylePreview options={options} styleKey={proposed} busy={busy} onApply={applyStyle} onCancel={() => setProposed(null)} />
        ) : (
          <GeneralOptionDetail option={option} busy={busy || mandateDriven} onSaveParams={(params) => general.saveParams(option.key, params)} />
        )}
        <div className="ks-general-side">
          <GeneralGoalsCard record={record} busy={busy} onAdd={general.addGoal} onUpdate={general.updateGoal}
            onMove={general.moveGoal} onDelete={general.deleteGoal} />
          <GeneralBudgetCard budget={record.budget} request={record.budgetRequest} />
        </div>
      </div>
      <p className="ks-general-note">General radi poslije obračuna poteza i samo sa jedinicama bez ručnog naređenja; njegova naređenja na mapi nose oznaku AI. Ručno naređenje uvijek ima prednost.</p>
    </div>
  );
}

export default ArmyGeneralView;
