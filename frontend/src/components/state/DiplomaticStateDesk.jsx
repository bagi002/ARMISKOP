import { Link } from 'react-router-dom';
import { DeskContext } from '../../context/DeskContextSlot';
import EmbassyCard from '../embassy/EmbassyCard';
import NationalityCard from '../NationalityCard';
import StateOwnerChip from '../StateOwnerChip';
import { ModuleBar } from '../komanda';
import { Chip } from '../ui';

function RelationPlate({ relation }) {
  if (!relation) {
    return (
      <header className="ks-dossier-head">
        <div><h2>Odnos</h2><p>Kad vodiš državu, ovdje ćeš vidjeti odnos i sporazume prema njoj.</p></div>
      </header>
    );
  }
  return (
    <header className="ks-dossier-head">
      <div>
        <h2>Odnos prema {relation.focusName}</h2>
        <p className="ks-chips">
          {relation.treaties.length
            ? relation.treaties.map((treaty) => <Chip key={treaty.id} tone="blue">{treaty.label}</Chip>)
            : 'Nema aktivnih sporazuma sa tvojom državom.'}
        </p>
      </div>
      <div className="ks-dossier-score">{relation.valueLabel}<small>{relation.levelLabel}</small></div>
    </header>
  );
}

// Tuđa država na Komandnom stolu (REQ-SW-615, REQ-SW-1348): snaga je u traci, a odnos sa ambasadom i narod stoje jedan
// pored drugog, pa se za poređenje ne pomjera cijela stranica.
function DiplomaticStateDesk({ simulationId, target, reputation, relation, strength, nationalities, back, actions }) {
  return (
    <div className="ks-foreign-state" style={{ '--ks-drzava': target.color }}>
      <DeskContext className="ks-context">{back}</DeskContext>
      <ModuleBar title={<><span className="ks-swatch" aria-hidden="true" />{target.name}</>}
        note={reputation === null ? 'Diplomatski pregled' : `Diplomatski pregled · reputacija ${reputation}`}
        facts={strength.map(({ key, label, value }) => ({ key, label, value }))} factsLabel="Snaga države">
        {actions}
      </ModuleBar>
      <div className="ks-foreign-work">
        <section className="ks-plate ks-dossier" aria-label="Odnos i ambasada">
          <RelationPlate relation={relation} />
          <div className="ks-dossier-body">
            <p className="ks-chips ks-foreign-status">
              <StateOwnerChip stateId={target.id} />
              {target.isConfederation ? <Chip tone="gold">Konfederacija</Chip> : null}
              {target.confederationId ? (
                <span>Članica konfederacije <Link to={`/simulations/${simulationId}/states/${target.confederationId}`}>{target.confederationName ?? 'konfederacija'}</Link></span>
              ) : null}
            </p>
            <EmbassyCard key={target.id} simulationId={simulationId} hostId={target.id} />
          </div>
        </section>
        <section className="ks-plate ks-scroll ks-foreign-people" aria-label="Stanovništvo">
          <NationalityCard variant="tile" nationalities={nationalities} homeLabel="domaći"
            footnote={target.isConfederation ? 'Zbir stanovništva republika članica.' : undefined} />
        </section>
      </div>
    </div>
  );
}

export default DiplomaticStateDesk;
