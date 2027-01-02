import { useEffect, useId, useState } from 'react';
import useMinistryDirective from '../../../hooks/useMinistryDirective';
import { formatEur } from '../../../utils/cityEconomyUi';
import { findMinistryDirectiveSpec } from '../../../utils/governmentEngine';
import { describeDirective } from '../../../utils/ministryDirectiveUi';
import DirectiveCitiesTab from './DirectiveCitiesTab';
import DirectiveFooter from './DirectiveFooter';
import DirectiveGoalsTab from './DirectiveGoalsTab';
import DirectiveMoneyTab from './DirectiveMoneyTab';
import DirectiveOverviewTab from './DirectiveOverviewTab';
import DirectiveSwitch from './DirectiveSwitch';
import { ErrorState, GameTabPanels, GameTabs, LoadingState } from '../../ui';

const TOGGLE_TEXT = Object.freeze({
  industry: 'Ministar sam ulaže u fabrike i kompanije',
  infrastructure: 'Ministar sam gradi infrastrukturu',
  education: 'Ministar sam ulaže u univerzitete i naučne centre'
});

function buildTabs(draft, plan, cityCount) {
  return [
    { key: 'overview', label: 'Pregled' },
    { key: 'goals', label: 'Ciljevi', badge: draft.goals.filter((goal) => goal.enabled).length },
    { key: 'money', label: 'Novac', badge: `${draft.budgetSharePercent}%` },
    { key: 'cities', label: 'Gradovi', badge: `${plan?.eligibleCityCount ?? cityCount}/${cityCount}` }
  ];
}

// Uredjivac opcije ulaganja (REQ-SW-312..314, REQ-SW-380): prekidac, kartice Pregled / Ciljevi / Novac / Gradovi i traka sa cuvanjem.
// Prikazuje se unutar reda smjernice resora (REQ-SW-624). Kartice su GameTabs sa panelima i strelicama; svi paneli ostaju
// montirani (skriveni), pa promjena kartice ne gubi nesacuvan unos ni pretragu gradova (REQ-SW-1220).
function MinistryManagementSection({ simulationId, stateId, ministry, canEdit, refreshKey, onSaved, hideSwitch = false, onState }) {
  const directive = useMinistryDirective(simulationId, stateId, ministry, refreshKey);
  const [tab, setTab] = useState('overview');
  const groupId = useId();
  const { record, draft, draftPlan, dirty } = directive;
  // Prozor ministra uz spisak smjernica pokazuje plan i pita za nesačuvane izmjene (REQ-SW-1422).
  useEffect(() => {
    onState?.({ dirty, plan: draft?.enabled ? draftPlan : null });
  }, [dirty, draft?.enabled, draftPlan, onState]);
  const spec = findMinistryDirectiveSpec(ministry);
  if (!record || !draft) {
    return <section className="dir-card">{directive.error ? <ErrorState message={directive.error} /> : <LoadingState message="Učitavanje…" />}</section>;
  }
  const cities = record.input.cities;
  const save = async () => {
    if (await directive.save()) onSaved?.();
  };
  const tabProps = { ministry, policy: spec.policy, draft, plan: draftPlan, canEdit, onChange: directive.update };
  const lastReport = record.reports[0];
  const potText = `Svakog poteza, čim stigne prihod, troši samo kasu ${spec.potLabel} (sada ${formatEur(record.input.potNow ?? record.input.pot)}${record.input.potIncoming > 0 ? `, stiže još oko ${formatEur(record.input.potIncoming)}` : ''}).`;
  const tabs = buildTabs(draft, draftPlan, cities.length);

  return (
    <section className="dir-card">
      {hideSwitch ? <p className="dir-hint">{potText}</p> : <DirectiveSwitch checked={draft.enabled} disabled={!canEdit} onChange={(enabled) => directive.update({ enabled })}
        title={TOGGLE_TEXT[ministry]} description={potText} />}
      {draft.enabled && !record.minister ? <p className="gov-note">Nema ministra: radi vršilac dužnosti, bez perka.</p> : null}

      {draft.enabled ? (
        <>
          <GameTabs tabs={tabs} groupId={groupId} activeKey={tab} onChange={setTab} label="Podešavanja ministra" />
          <GameTabPanels tabs={tabs} groupId={groupId} activeKey={tab} renderPanel={(key) => {
            if (key === 'overview') {
              return <DirectiveOverviewTab {...tabProps} rules={describeDirective(ministry, draft, record.input)} onReplace={directive.setDraft} onOpenTab={setTab} />;
            }
            if (key === 'goals') return <DirectiveGoalsTab ministry={ministry} policy={spec.policy} goals={draft.goals} canEdit={canEdit} onChange={directive.update} />;
            if (key === 'money') return <DirectiveMoneyTab {...tabProps} input={record.input} />;
            return <DirectiveCitiesTab {...tabProps} cities={cities} />;
          }} />
        </>
      ) : <p className="dir-hint">Uključi da bi ministar svakog poteza sam trošio kasu po tvojim pravilima.</p>}

      {lastReport ? <p className="ind-last-turn">Prošli potez ({lastReport.turnNumber}): {formatEur(lastReport.spent)} u {lastReport.actions.length} ulaganja.</p> : null}
      {directive.error ? <p className="so-note is-error" role="alert">{directive.error}</p> : null}
      <DirectiveFooter enabled={draft.enabled} plan={draftPlan} dirty={directive.dirty} busy={directive.busy} canEdit={canEdit}
        notice={directive.dirty ? '' : directive.notice} onReset={directive.reset} onSave={save} />
    </section>
  );
}

export default MinistryManagementSection;
