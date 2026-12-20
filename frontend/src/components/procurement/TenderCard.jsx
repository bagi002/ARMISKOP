import { Link, useLocation } from 'react-router-dom';
import { buildTenderFacts, contractArmyLink, describeTenderStatus, describeTenderTitle } from '../../utils/marketScreenUi';
import { marketContractLink } from '../../utils/marketDeskUi';
import { statusAccent } from '../../utils/procurementTone';
import { ErrorState, GameButton, GamePanel } from '../ui';
import ProcurementDetailHead from './ProcurementDetailHead';
import TenderBidTable from './TenderBidTable';

// Detalj jednog tendera (REQ-SW-287..290, REQ-SW-292): zajedničko zaglavlje detalja nabavke (REQ-SW-1050) sa statusom
// kao tekstom, uslovima u jednom redu i "Otkaži" (uz potvrdu), zatim ponude kompanija. `error` je greška izbora ili
// otkaza ovog tendera; `headingRef` prima fokus kad radnja skloni dugme sa kojeg je krenula.
function TenderCard({ tender, timeline, simulationId, busyKey, error = '', headingRef, onAward, onCancel, desk = false }) {
  const { pathname, search } = useLocation();
  const origin = new URLSearchParams(search);
  origin.set('tender', tender.id);
  const contractLink = tender.contractId && simulationId ? (desk
    ? marketContractLink(simulationId, tender.armyId, tender.contractId, `${pathname}?${origin}`)
    : contractArmyLink(simulationId, tender.armyId)) : null;
  const cancelKey = `cancel:${tender.id}`;
  const cancelAction = tender.status === 'open' ? (
    <GameButton variant="ghost" size="small" busy={busyKey === cancelKey} busyLabel="Otkazivanje…"
      disabled={Boolean(busyKey) && busyKey !== cancelKey} onClick={() => onCancel(tender.id)}>
      Otkaži tender
    </GameButton>
  ) : null;

  return (
    <GamePanel as="article" accent={statusAccent(tender.status)} className="tender-card procurement-detail" aria-label={describeTenderTitle(tender)}>
      <ProcurementDetailHead headingRef={headingRef} title={describeTenderTitle(tender)} meta={tender.stateName}
        status={describeTenderStatus(tender.status)} actions={desk && contractLink
          ? <GameButton size="small" to={contractLink}>Otvori nabavke vojske</GameButton> : cancelAction} facts={buildTenderFacts(tender, timeline)} />
      {error ? <ErrorState compact title="Radnja na tenderu nije izvršena" message={error} /> : null}
      {tender.autoAwarded ? <p className="ui-muted">Ponuda je izabrana automatski jer država nije izabrala do kraja poteza.</p> : null}
      {tender.contractId ? (
        <p className="ui-muted">
          Ugovor #{tender.contractId} je na stranici vojske; tamo raspoređuješ isporuke u jedinice.
          {!desk && contractLink ? <> <Link to={contractLink}>Otvori nabavke vojske</Link></> : null}
        </p>
      ) : null}
      <TenderBidTable tender={tender} busyKey={busyKey} onAward={onAward} />
    </GamePanel>
  );
}

export default TenderCard;
