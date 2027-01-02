import { TREATY_KINDS } from '../../../utils/diplomacyUi';
import { treatySymbol } from '../../../utils/komandaSymbols';
import { treatyRule } from '../../../utils/relationsDeskUi';
import { DossierSection, KomandaSymbol } from '../../komanda';
import { GameButton } from '../../ui';
import { ConfederationTermsLink } from './DossierRelationSection';
import { DossierTreaties } from './DossierRecord';

// Odjeljak Sporazumi (REQ-SW-1364): šta važi, pa šta se još može ponuditi i šta to donosi. Između članice i njene
// konfederacije novih sporazuma nema, pa umjesto ponude stoji zašto i gdje se njihov odnos uređuje (REQ-SW-1542).
function DossierTreatySection({ simulationId, row, names, access, canAct, busy, stateId, treatyBlock = null, onOffer, onCancelAlliance }) {
  const possible = treatyBlock ? [] : Object.keys(TREATY_KINDS).filter((kind) => !row.treaties.some((treaty) => treaty.kind === kind));
  return (
    <div className="ks-section-stack">
      <DossierTreaties treaties={row.treaties} names={names} access={canAct ? access : null} busy={busy} stateId={stateId} onCancelAlliance={onCancelAlliance} />
      {possible.length ? (
        <DossierSection title="Još nije sklopljeno">
          <ul className="ks-list">
            {possible.map((kind) => (
              <li key={kind}>
                <KomandaSymbol name={treatySymbol(kind)} />
                <span>{TREATY_KINDS[kind].label}<small>{treatyRule(kind)}</small></span>
              </li>
            ))}
          </ul>
        </DossierSection>
      ) : null}
      {treatyBlock ? (
        <DossierSection title="Odnos unutar konfederacije">
          <p>{treatyBlock}</p>
          <ConfederationTermsLink simulationId={simulationId} stateId={stateId} row={row} />
        </DossierSection>
      ) : null}
      {canAct && !treatyBlock ? (
        <div className="ks-actions">
          <GameButton variant="primary" disabled={busy} onClick={onOffer}>Ponudi sporazum</GameButton>
          <p className="ks-tone-quiet">O ponudi odlučuje vlada države {row.name}.</p>
        </div>
      ) : null}
    </div>
  );
}

export default DossierTreatySection;
