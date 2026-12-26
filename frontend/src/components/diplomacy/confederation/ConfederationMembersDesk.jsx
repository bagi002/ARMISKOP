import { describeSeats } from '../../../../../shared/confederation/index.js';
import { useSearchParams } from 'react-router-dom';
import useConfederationDemands from '../../../hooks/useConfederationDemands';
import { DEFAULT_SORT, buildMemberRows, selectMemberRows } from '../../../utils/confederationRegisterUi';
import { confederationDeskPath, demandsByMember } from '../../../utils/confederationDeskUi';
import { describeControl, describeDesire, describeLeverageEffects, describeLeverageMode, describeStrengthFactors, signed } from '../../../utils/memberStanceUi';
import { Dossier, DossierSection, ReadOnlyNote } from '../../komanda';
import { Chip, ErrorState, GameButton, LoadingState } from '../../ui';
import MemberStanceGauges from '../MemberStanceGauges';
import MemberRightsList from './MemberRightsList';
import MemberWeaponLimitsCard from './MemberWeaponLimitsCard';
import ConfederationMembersRegister from './ConfederationMembersRegister';
import ConfederationDemand from './ConfederationDemand';

const OUTCOMES = {
  confirmed: 'Zahtjev prihvaćen',
  rejected: 'Zahtjev odbijen',
  expired: 'Rok istekao',
  failed: 'Odluka nije primijenjena'
};

function ConfederationMembersDesk({ simulationId, stateId, members, colors, canAct }) {
  const [params, setParams] = useSearchParams();
  const demands = useConfederationDemands(simulationId, stateId, canAct);
  const { pending, recent } = demandsByMember(demands.record, stateId);
  const turn = demands.record?.turnNumber;
  const rows = buildMemberRows(members, { pending, turnNumber: turn, colors });
  const filter = params.get('kfFilter') ?? 'all';
  const sort = params.get('kfSort') ?? DEFAULT_SORT;
  // Izabrana članica ostaje otvorena i kad je filter sakrije iz registra.
  const wantedId = params.get('kfMember') ?? (selectMemberRows(rows, { filter, sort })[0] ?? rows[0]).stateId;
  const selected = members.find((member) => String(member.stateId) === wantedId) ?? members[0];
  const selectedId = String(selected.stateId);
  const open = pending.get(selectedId) ?? [];
  const latest = recent.get(selectedId)?.[0];
  const desire = describeDesire(selected.independenceDesire);
  const update = (changes) => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    return next;
  }, { replace: true });
  const select = (id) => update({ kfMember: id });
  const handleResolved = (next) => {
    select(selectedId);
    demands.setRecord(next);
  };

  return (
    <div className="ks-split ks-conf-work ks-kf-members">
      <ConfederationMembersRegister rows={rows} selectedId={selectedId} filter={filter} sort={sort} canAct={canAct} onSelect={select} onUpdate={update} />
      <Dossier title={selected.name} color={colors?.get(selectedId) ?? undefined} subtitle={describeControl(selected)?.label} score={signed(selected.relationToConfederation)} scoreNote="Odnos prema KF"
        actions={(
          <>
            <GameButton size="small" to={confederationDeskPath(simulationId, stateId, 'contributions', selectedId)}>Doprinosi u Ekonomiji</GameButton>
            <GameButton size="small" to={`/simulations/${simulationId}/states/${selectedId}?tab=relations&panel=confederation`}>Otvori državu</GameButton>
          </>
        )}>
        <div className="ks-kin-detail">
          {canAct ? (
            <>
              {demands.error ? <ErrorState compact title="Zahtjevi nisu učitani" message={demands.error} onRetry={demands.reload} /> : null}
              {demands.loading && !demands.record ? <LoadingState message="Učitavanje zahtjeva…" /> : null}
              {open.map((decision) => (
                <ConfederationDemand key={decision.id} simulationId={simulationId} decision={decision} member={selected}
                  turnNumber={turn} onResolved={handleResolved} />
              ))}
              {demands.record && !open.length && !demands.error ? <p className="ks-kf-no-demand">Ova članica nema zahtjev na čekanju.</p> : null}
              {latest ? (
                <DossierSection title="Posljednji ishod">
                  <p role="status"><strong>{OUTCOMES[latest.status] ?? 'Zahtjev zatvoren'}</strong>{latest.resolvedTurn != null ? ` · potez ${latest.resolvedTurn}` : ''}</p>
                  {latest.resultNote ? <p>{latest.resultNote}</p> : null}
                </DossierSection>
              ) : null}
            </>
          ) : <ReadOnlyNote>Zahtjevi i odgovori dostupni su igraču koji vodi konfederaciju.</ReadOnlyNote>}
          <DossierSection title="Važeći uslovi">
            <MemberRightsList membership={selected.rights} />
          </DossierSection>
          <DossierSection title="Stav članice">
            <Chip tone={desire.tone}>{desire.label}</Chip>
            <MemberStanceGauges powerBias={selected.powerBias} independenceDesire={selected.independenceDesire} />
            <p title={describeStrengthFactors(selected)}>Snaga {selected.strength}{selected.stanceLocked ? ' · Stalan stav iz scenarija' : ''}</p>
            <p title={describeLeverageEffects(selected)}>Stav KF · {describeLeverageMode(selected.leverageMode).label}</p>
            {selected.seats ? <p>{describeSeats(selected.seats)}{selected.veto ? (selected.veto.available
              ? ' · Veto raspoloživ' : ` · Veto od poteza ${selected.veto.availableFromTurn}`) : ''}</p> : null}
          </DossierSection>
          <MemberWeaponLimitsCard simulationId={simulationId} stateId={selected.stateId} members={[selected]} />
        </div>
      </Dossier>
    </div>
  );
}

export default ConfederationMembersDesk;
