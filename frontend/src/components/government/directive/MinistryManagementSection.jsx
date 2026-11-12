import { useState } from 'react';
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
import DirectiveTabs from './DirectiveTabs';

const TOGGLE_TEXT = Object.freeze({
  industry: 'Ministar sam ulaze u fabrike',
  infrastructure: 'Ministar sam gradi infrastrukturu',
  education: 'Ministar sam ulaze u univerzitete'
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
// embedded = unutar kartice opcije mandata (bez sopstvenog okvira i naslova).
function MinistryManagementSection({ simulationId, stateId, ministry, canEdit, embedded = false, refreshKey, onSaved }) {
  const directive = useMinistryDirective(simulationId, stateId, ministry, refreshKey);
  const [tab, setTab] = useState('overview');
  const { record, draft, draftPlan } = directive;
  const spec = findMinistryDirectiveSpec(ministry);
  if (!record || !draft) {
    return <section className={embedded ? 'dir-card embedded' : 'gov-drawer-card'}>{directive.error ? <p className="form-message error">{directive.error}</p> : <p className="muted-text">Ucitavanje...</p>}</section>;
  }
  const cities = record.input.cities;
  const save = async () => {
    if (await directive.save()) onSaved?.();
  };
  const tabProps = { ministry, policy: spec.policy, draft, plan: draftPlan, canEdit, onChange: directive.update };
  const lastReport = record.reports[0];

  return (
    <section className={embedded ? 'dir-card embedded' : 'gov-drawer-card dir-card'}>
      {embedded ? null : <h4 className="gov-drawer-label">Upravljanje</h4>}
      <DirectiveSwitch checked={draft.enabled} disabled={!canEdit} onChange={(enabled) => directive.update({ enabled })}
        title={TOGGLE_TEXT[ministry]} description={`Svakog poteza, cim stigne prihod, trosi samo kasu ${spec.potLabel} (sada ${formatEur(record.input.potNow ?? record.input.pot)}${record.input.potIncoming > 0 ? `, stize jos oko ${formatEur(record.input.potIncoming)}` : ''}).`} />
      {draft.enabled && !record.minister ? <p className="ind-note">Nema ministra: radi vrsilac duznosti, bez perka.</p> : null}

      {draft.enabled ? (
        <>
          <DirectiveTabs tabs={buildTabs(draft, draftPlan, cities.length)} active={tab} onChange={setTab} />
          {tab === 'overview' ? (
            <DirectiveOverviewTab {...tabProps} rules={describeDirective(ministry, draft, record.input)}
              onReplace={directive.setDraft} onOpenTab={setTab} />
          ) : null}
          {tab === 'goals' ? <DirectiveGoalsTab policy={spec.policy} goals={draft.goals} canEdit={canEdit} onChange={directive.update} /> : null}
          {tab === 'money' ? <DirectiveMoneyTab {...tabProps} input={record.input} /> : null}
          {tab === 'cities' ? <DirectiveCitiesTab {...tabProps} cities={cities} /> : null}
        </>
      ) : <p className="dir-hint">Ukljuci da bi ministar svakog poteza sam trosio kasu po tvojim pravilima.</p>}

      {lastReport ? <p className="ind-last-turn">Prosli potez ({lastReport.turnNumber}): {formatEur(lastReport.spent)} u {lastReport.actions.length} ulaganja.</p> : null}
      {directive.error ? <p className="form-message error">{directive.error}</p> : null}
      <DirectiveFooter enabled={draft.enabled} plan={draftPlan} dirty={directive.dirty} busy={directive.busy} canEdit={canEdit}
        notice={directive.dirty ? '' : directive.notice} onReset={directive.reset} onSave={save} />
    </section>
  );
}

export default MinistryManagementSection;
