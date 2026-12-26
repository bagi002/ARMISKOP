import { Dossier } from '../../komanda';
import CasusBelliList from '../CasusBelliList';
import DiplomacyEventList from '../DiplomacyEventList';
import OfferList from '../OfferList';
import TreatyList from '../TreatyList';
import UnificationOfferList from '../UnificationOfferList';

// Zavrseno: sporazumi, ponude, povodi i svi dogadjaji drzave. Aktivno je na tabu Drzave.
function RelationsArchive({ record, names, cityNames, access }) {
  const closed = (entry) => entry.status !== 'pending';
  const unifications = record.unifications.filter(closed);
  return (
    <div className="ks-split ks-conf-work">
      <Dossier title="Istorija odnosa">
        <div className="ks-kin-detail">
          <DiplomacyEventList events={record.events} names={names} />
          <details open><summary>Povodi za rat</summary><CasusBelliList entries={record.casusBelli} names={names} /></details>
        </div>
      </Dossier>
      <Dossier title="Završeni predmeti">
        <div className="ks-kin-detail">
          <details open><summary>Završeni sporazumi</summary>
            <TreatyList treaties={record.treaties.filter((treaty) => treaty.status !== 'active')} names={names} access={access}
              emptyText="Nema završenih sporazuma." />
          </details>
          <details open><summary>Riješene ponude</summary>
            <OfferList offers={record.offers.filter(closed)} names={names} cityNames={cityNames} access={access} emptyText="Nema riješenih ponuda." />
            {unifications.length ? <UnificationOfferList offers={unifications} access={access} /> : null}
          </details>
        </div>
      </Dossier>
    </div>
  );
}

export default RelationsArchive;
