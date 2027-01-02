import { Link } from 'react-router-dom';
import { confederationDeskPath } from '../../../utils/confederationDeskUi';
import { involvesPair } from '../../../utils/relationsUi';
import { DossierSection } from '../../komanda';
import { GameButton } from '../../ui';
import DossierOffers from './DossierOffers';
import RelationScale from './RelationScale';
import { DossierEvents, DossierForecast } from './DossierRecord';

function ConflictSection({ simulationId, row, data, stateId, names }) {
  const ids = new Set([...(row.warIds ?? []), ...(row.sharedWarIds ?? []), ...(row.confederationWarIds ?? [])]);
  const wars = [...(data.wars ?? []), ...(data.confederationWars ?? [])].filter((war) => ids.has(war.warId));
  const belli = (data.casusBelli ?? []).filter((entry) => involvesPair(entry.holderStateId, entry.againstStateId, stateId, row.stateId));
  if (!wars.length && !belli.length) return null;
  return (
    <DossierSection title={wars.length ? 'Rat i povodi' : 'Povod za rat'}>
      <ul className="ks-list">
        {wars.map((war) => <li key={war.warId}><Link to={`/simulations/${simulationId}/wars/${war.warId}`}>{war.name}</Link><b>od poteza {war.startTurn}</b></li>)}
        {belli.map((entry) => (
          <li key={`${entry.holderStateId}:${entry.turnNumber}`}>
            <span>{names.get(entry.holderStateId)} protiv {names.get(entry.againstStateId)}<small>{entry.reason}</small></span><b>potez {entry.turnNumber}</b>
          </li>
        ))}
      </ul>
    </DossierSection>
  );
}

// Članica vodi na svoj red u registru članica, a konfederacija na prava i doprinos.
function ConfederationTermsLink({ simulationId, stateId, row }) {
  const isMember = row.confederationLink === 'member';
  return <p><Link to={confederationDeskPath(simulationId, stateId, 'members', isMember ? row.stateId : null)}>{isMember ? 'Uslovi i zahtjevi ove članice' : 'Naša prava i doprinos'}</Link></p>;
}

function ConfederationLink(props) {
  if (!['member', 'parent'].includes(props.row.confederationLink)) return null;
  return <DossierSection title="Konfederacija"><ConfederationTermsLink {...props} /></DossierSection>;
}

function FirstSteps({ steps, onStep, busy }) {
  if (!steps.length) return null;
  return (
    <DossierSection title="Šta možeš prvo uraditi">
      <ul className="ks-list">
        {steps.map((step) => <li key={step.key}><span>{step.text}</span><GameButton size="small" disabled={busy} onClick={() => onStep(step)}>{step.label}</GameButton></li>)}
      </ul>
    </DossierSection>
  );
}

// Odjeljak Odnos: prvo ono što čeka odluku, pa skala sa nivoima, zašto se odnos mijenja i šta se posljednje desilo.
function DossierRelationSection({ simulationId, stateId, row, data, context, canAct, answered, next, offerHref, offerButton, history, steps, onStep }) {
  const { names } = context;
  return (
    <>
      <DossierOffers row={row} data={data} context={canAct ? context : { ...context, access: null }} answered={answered} next={next} offerHref={offerHref}>{offerButton}</DossierOffers>
      <FirstSteps steps={steps} onStep={onStep} busy={context.busy} />
      <RelationScale row={row} />
      <div className="ks-pair">
        <div>
          <DossierForecast forecast={row.forecast} />
          <ConfederationLink simulationId={simulationId} stateId={stateId} row={row} />
        </div>
        <div>
          <ConflictSection simulationId={simulationId} row={row} data={data} stateId={stateId} names={names} />
          <DossierEvents history={history} names={names} />
        </div>
      </div>
    </>
  );
}

export { ConfederationTermsLink };
export default DossierRelationSection;
