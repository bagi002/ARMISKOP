import { DossierSection } from '../../komanda';
import OfferList from '../OfferList';
import TreatyList from '../TreatyList';
import UnificationOfferList from '../UnificationOfferList';
import { EventRow } from './DossierRecord';

// Odjeljak Istorija (REQ-SW-1364): svi događaji para i završeni predmeti. Istorija svih država je u kartici Arhiva.
function DossierHistorySection({ history, closed, names, cityNames }) {
  const { treaties, offers, unifications } = closed;
  const hasClosed = treaties.length + offers.length + unifications.length > 0;
  return (
    <div className="ks-section-stack">
      <DossierSection title="Događaji">
        {history.length ? <ul className="ks-list">{history.map((group) => <EventRow key={group.id} group={group} names={names} />)}</ul>
          : <p className="ks-tone-quiet">Još nema zapisa.</p>}
      </DossierSection>
      <DossierSection title="Završeni predmeti">
        {hasClosed ? null : <p className="ks-tone-quiet">Nema završenih predmeta sa ovom državom.</p>}
        {treaties.length ? <TreatyList treaties={treaties} names={names} access={null} /> : null}
        {offers.length ? <OfferList offers={offers} names={names} cityNames={cityNames} access={null} /> : null}
        {unifications.length ? <UnificationOfferList offers={unifications} access={null} /> : null}
      </DossierSection>
    </div>
  );
}

export default DossierHistorySection;
