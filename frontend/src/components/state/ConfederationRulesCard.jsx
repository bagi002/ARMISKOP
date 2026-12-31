import { useEffect, useState } from 'react';
import { saveConfederationRules } from '../../api/simulationStateFinanceApi';
import { loadScreenRecord, readScreenRecord } from '../../utils/screenMemory';
import { screenRecords } from '../../utils/screenRecords';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { describeRelationChange } from '../../utils/concessionGainUi';
import { buildRuleDrafts, describeRuleRow, draftsToPayload, rulesRelationChange, validateRuleDrafts } from '../../utils/confederationRulesUi';
import { DataTable, GameButton, LoadingState, useToast } from '../ui';
import DashCard from './DashCard';
import WeaponLimitFields from './WeaponLimitFields';
import MemberStanceGauges from '../diplomacy/MemberStanceGauges';
import { FOREIGN_AUTONOMY_OPTIONS, UNIVERSITY_CONTROL_OPTIONS } from '../../utils/universityControlUi';

function RelationChange({ draft }) {
  const change = rulesRelationChange(draft);
  if (change === null) return '—';
  const { text, tone } = describeRelationChange(change);
  return <span className={tone}>{text}</span>;
}

function buildRuleColumns({ disabled, change }) {
  return [
    { key: 'name', label: 'Republika' },
    {
      key: 'unAllowed',
      label: 'Smije u UN',
      render: (draft) => (
        <input type="checkbox" checked={draft.unAllowed} disabled={disabled} aria-label={`${draft.name} smije u UN`}
          onChange={(event) => change(draft.stateId, 'unAllowed', event.target.checked)} />
      )
    },
    {
      key: 'armyAllowed',
      label: 'Smije vojsku',
      render: (draft) => (
        <input type="checkbox" checked={draft.armyAllowed} disabled={disabled} aria-label={`${draft.name} smije imati vojsku`}
          onChange={(event) => change(draft.stateId, 'armyAllowed', event.target.checked)} />
      )
    },
    {
      key: 'armyLimit',
      label: 'Najviše vojnika',
      render: (draft) => (
        <input type="number" min="0" max="100000" step="100" placeholder="bez limita" value={draft.armyLimit}
          aria-label={`${draft.name} najviše vojnika`}
          disabled={disabled || !draft.armyAllowed} onChange={(event) => change(draft.stateId, 'armyLimit', event.target.value)} />
      )
    },
    {
      key: 'universityControl',
      label: 'Univerziteti',
      render: (draft) => (
        <select value={draft.universityControl} disabled={disabled} aria-label={`${draft.name} upravljanje univerzitetima`}
          onChange={(event) => change(draft.stateId, 'universityControl', event.target.value)}>
          {UNIVERSITY_CONTROL_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      )
    },
    {
      key: 'foreignAutonomy',
      label: 'Spoljni poslovi',
      render: (draft) => (
        <select value={draft.foreignAutonomy} disabled={disabled} aria-label={`${draft.name} autonomija u spoljnim poslovima`}
          onChange={(event) => change(draft.stateId, 'foreignAutonomy', event.target.value)}>
          {FOREIGN_AUTONOMY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      )
    },
    {
      key: 'stance',
      label: 'Stav članice (automatski)',
      render: (draft) => (
        <MemberStanceGauges powerBias={draft.powerBias} independenceDesire={draft.independenceDesire} compact />
      )
    },
    { key: 'relation', label: 'Promjena odnosa', numeric: true, render: (draft) => <RelationChange draft={draft} /> },
    { key: 'state', label: 'Stanje', cellClassName: () => 'ui-muted', render: describeRuleRow }
  ];
}

// Pravila republika (REQ-SW-611 / REQ-SW-669): UN i vojska; stav clanice je samo prikaz (postavlja se automatski).
function ConfederationRulesCard({ simulationId, stateId, selectedMemberId = null }) {
  const { ownsState } = useMultiplayer();
  const { notify } = useToast();
  const canEdit = ownsState ? ownsState(Number(stateId)) : true;
  const [drafts, setDrafts] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const source = screenRecords.confederationRules(simulationId, stateId);
    const known = readScreenRecord(source);
    if (known) setDrafts(buildRuleDrafts(known.members));
    loadScreenRecord(source, { recent: true })
      .then((record) => active && record !== known && setDrafts(buildRuleDrafts(record.members)))
      .catch((loadError) => active && setError(loadError.message));
    return () => {
      active = false;
    };
  }, [simulationId, stateId]);

  const change = (memberId, field, value) => setDrafts((current) => current.map((draft) => (
    draft.stateId === memberId ? { ...draft, [field]: value } : draft
  )));

  const changeWeapon = (memberId, category, value) => setDrafts((current) => current.map((draft) => (
    draft.stateId === memberId ? { ...draft, weaponLimits: { ...draft.weaponLimits, [category]: value } } : draft
  )));

  const save = async () => {
    const problem = validateRuleDrafts(drafts);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const record = await saveConfederationRules(simulationId, stateId, draftsToPayload(drafts));
      setDrafts(buildRuleDrafts(record.members));
      notify({ tone: 'green', title: 'Pravila republika', message: 'Pravila su sačuvana.' });
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  if (drafts === null && !error) return <LoadingState message="Učitavanje pravila republika…" />;
  return (
    <DashCard title="Pravila republika" meta="UN · vojska · univerziteti · spoljni poslovi · stav članica" className="confederation-rules-card">
      <p className="ui-muted">
        Zabrana važi za nove korake: republika ne može tražiti članstvo u UN niti praviti vojsku bez dozvole,
        niti regrutovati ili nabavljati naoružanje preko limita. Postojeće vojske i članstva ostaju. Univerziteti: KF ih usmjerava,
        daje smjernice (republika odstupa najviše 3 po vještini) ili su autonomni. Spoljni poslovi: bez samostalne
        politike, ograničena (samo trgovinski sporazum i pakt o nenapadanju) ili puna autonomija; važi za nove sporazume
        sa državama van konfederacije, postojeći traju do isteka. Stav članice (KF ↔ republika i želja
        za nezavisnošću) se ne zadaje ručno: pomjera se sam na prihvatu/odbijanju zahtjeva, promjeni doprinosa i promjeni prava,
        a članicu kojom upravlja njena vlada usmjerava i raspored scenarija. Dato pravo popravlja odnos prema svojoj težini, a povučeno odnosi koliko je donijelo.
      </p>
      <DataTable
        className="state-econ-table confederation-rules-table"
        label="Pravila republika"
        columns={buildRuleColumns({ disabled: !canEdit || busy, change })}
        rows={drafts ?? []}
        rowKey="stateId"
        selectedKey={selectedMemberId == null ? undefined : Number(selectedMemberId)}
        emptyTitle="Nema republika"
        emptyMessage="Konfederacija nema republika za pravila."
      />
      {drafts?.filter((draft) => draft.armyAllowed).map((draft) => (
        <fieldset key={draft.stateId} className="member-weapon-limits">
          <legend>{draft.name}: najviše teškog naoružanja</legend>
          <WeaponLimitFields values={draft.weaponLimits} counts={draft.weaponCounts} ownerName={draft.name}
            disabled={!canEdit || busy} onChange={(category, value) => changeWeapon(draft.stateId, category, value)} />
        </fieldset>
      ))}
      {error ? <p className="form-message error" role="alert">{error}</p> : null}
      {canEdit && drafts?.length ? <div className="form-actions"><GameButton variant="primary" disabled={busy} onClick={save}>Sačuvaj pravila</GameButton></div> : null}
    </DashCard>
  );
}

export default ConfederationRulesCard;
