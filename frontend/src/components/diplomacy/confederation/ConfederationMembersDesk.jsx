import { describeSeats } from '../../../../../shared/confederation/index.js';
import { useSearchParams } from 'react-router-dom';
import useConfederationDemands from '../../../hooks/useConfederationDemands';
import { confederationDeskPath, demandsByMember } from '../../../utils/confederationDeskUi';
import { describeControl, describeDesire, describeLeverageEffects, describeLeverageMode, describeStrengthFactors, signed } from '../../../utils/memberStanceUi';
import { Dossier, DossierSection, ReadOnlyNote } from '../../komanda';
import { Chip, DataTable, ErrorState, GameButton, LoadingState } from '../../ui';
import MemberStanceGauges from '../MemberStanceGauges';
import MemberRightsList from './MemberRightsList';
import MemberWeaponLimitsCard from './MemberWeaponLimitsCard';
import ConfederationDemand from './ConfederationDemand';

const OUTCOMES = {
  confirmed: 'Zahtjev prihvaćen',
  rejected: 'Zahtjev odbijen',
  expired: 'Rok istekao',
  failed: 'Odluka nije primijenjena'
};

function memberColumns(pending, turnNumber, canAct) {
  return [
    { key: 'name', label: 'Članica', rowHeader: true, longText: true },
    { key: 'relation', label: 'Odnos', numeric: true, render: (member) => signed(member.relationToConfederation) },
    { key: 'desire', label: 'Želja za nezavisnošću', numeric: true, render: (member) => `${member.independenceDesire}%` },
    { key: 'contribution', label: 'Doprinos', numeric: true, render: ({ rights }) => rights?.contributionPercent == null ? '—' : `${rights.contributionPercent}%` },
    ...(canAct ? [{
      key: 'demand', label: 'Zahtjev',
      render: (member) => {
        const decision = pending.get(String(member.stateId))?.[0];
        return decision ? <Chip tone={decision.expiresTurn <= turnNumber ? 'red' : 'gold'}>
          {decision.expiresTurn <= turnNumber ? 'Ovaj potez' : `Do poteza ${decision.expiresTurn}`}
        </Chip> : '—';
      }
    }] : [])
  ];
}

function ConfederationMembersDesk({ simulationId, stateId, members, summary, canAct }) {
  const [params, setParams] = useSearchParams();
  const demands = useConfederationDemands(simulationId, stateId, canAct);
  const { pending, recent } = demandsByMember(demands.record, stateId);
  const turn = demands.record?.turnNumber;
  const firstDeadline = (member) => pending.get(String(member.stateId))?.[0]?.expiresTurn ?? Infinity;
  const ordered = [...members].sort((left, right) => firstDeadline(left) - firstDeadline(right));
  const selected = ordered.find((member) => String(member.stateId) === params.get('kfMember')) ?? ordered[0];
  const selectedId = String(selected.stateId);
  const open = pending.get(selectedId) ?? [];
  const latest = recent.get(selectedId)?.[0];
  const waiting = members.reduce((count, member) => count + (pending.get(String(member.stateId))?.length ?? 0), 0);
  const desire = describeDesire(selected.independenceDesire);
  const select = (member) => setParams((current) => {
    const next = new URLSearchParams(current);
    next.set('kfMember', member.stateId);
    return next;
  }, { replace: true });
  const handleResolved = (next) => {
    select(selected);
    demands.setRecord(next);
  };

  return (
    <div className="ks-split ks-conf-work ks-kf-members">
      <section className="ks-plate ks-kf-register" aria-label="Registar članica">
        <header>
          <h2>Članice konfederacije</h2>
          <p>{summary.count} članica · {summary.separatists} sa željom za nezavisnošću od najmanje 70%</p>
          {canAct && demands.record ? <Chip tone={waiting ? 'gold' : 'neutral'}>{waiting ? `Zahtjevi na čekanju: ${waiting}` : 'Nema otvorenih zahtjeva'}</Chip> : null}
        </header>
        <DataTable label="Članice konfederacije" stickyHeader columns={memberColumns(pending, turn, canAct)}
          rows={ordered} rowKey={(member) => String(member.stateId)} selectedKey={selectedId} onSelect={select} />
      </section>
      <Dossier title={selected.name} subtitle={describeControl(selected)?.label} score={signed(selected.relationToConfederation)} scoreNote="Odnos prema KF"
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
