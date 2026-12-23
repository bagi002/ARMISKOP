import { Link } from 'react-router-dom';
import useForeignRelations from '../../../hooks/useForeignRelations';
import { signedEffect, signedRelation } from '../../../utils/relationsDeskUi';
import EmbassyCard from '../../embassy/EmbassyCard';
import StateOwnerChip from '../../StateOwnerChip';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import { Chip, ErrorState, LoadingState } from '../../ui';
import ForeignComparison from './ForeignComparison';
import ForeignMemberSection from './ForeignMemberSection';
import ForeignRelationSection from './ForeignRelationSection';

const CONFEDERATION_TITLES = Object.freeze({ member: 'Republika u našoj konfederaciji', sibling: 'Republika iz iste konfederacije' });

function RelationPlate({ simulationId, target, focus, row }) {
  return (
    <header className="ks-dossier-head">
      <div>
        <h2>{CONFEDERATION_TITLES[row?.confederationLink] ?? 'Odnos sa nama'}</h2>
        <p className="ks-chips ks-foreign-status">
          <StateOwnerChip stateId={target.id} />
          {target.isConfederation ? <Chip tone="gold">Konfederacija</Chip> : null}
          {target.confederationId ? (
            <span>Članica konfederacije <Link to={`/simulations/${simulationId}/states/${target.confederationId}`}>{target.confederationName ?? 'konfederacija'}</Link></span>
          ) : null}
          {row?.atWar ? <Chip tone="red">U ratu sa nama</Chip> : null}
          {row?.badges.length ? row.badges.map((badge) => <Chip key={badge.id} tone={badge.tone}>{badge.text}</Chip>)
            : row ? <span>{focus.name} nema aktivnih sporazuma sa ovom državom.</span> : null}
        </p>
      </div>
      {row ? <div className="ks-dossier-score">{signedRelation(row.value)}<small>{row.levelLabel}{row.change ? ` · ${signedEffect(row.change)} po potezu` : ''}</small></div> : null}
    </header>
  );
}

// Tuđa država iz ugla moje (REQ-SW-1391): lijevo odnos, radnja i ambasada, desno „Mi i oni“ i narod (`children`).
function ForeignStateWork({ simulationId, target, focus, children }) {
  const access = useMultiplayer();
  const { diplomacy, comparison, row, reload } = useForeignRelations(simulationId, focus.id, target.id, access.status?.turnNumber);
  const isInternal = ['member', 'sibling'].includes(row?.confederationLink);
  const member = diplomacy.record?.confederationMembers?.members.find((entry) => Number(entry.stateId) === Number(target.id)) ?? null;
  return (
    <div className="ks-foreign-work">
      <section className="ks-plate ks-dossier" aria-label="Odnos i ambasada">
        <RelationPlate simulationId={simulationId} target={target} focus={focus} row={row} />
        <div className="ks-dossier-body">
          {row ? (
            <ForeignRelationSection simulationId={simulationId} row={row} diplomacy={diplomacy} access={access} history={comparison.record?.relationHistory} />
          ) : diplomacy.error ? <ErrorState compact title="Odnosi nisu učitani" message={diplomacy.error} onRetry={diplomacy.reload} /> : <LoadingState message="Učitavanje odnosa…" />}
          {isInternal ? <ForeignMemberSection simulationId={simulationId} stateId={focus.id} member={member} link={row.confederationLink} />
            : row ? <EmbassyCard key={target.id} simulationId={simulationId} hostId={target.id} preferredId={focus.id} onChanged={reload} /> : null}
        </div>
      </section>
      <div className="ks-foreign-side">
        <ForeignComparison simulationId={simulationId} comparison={comparison.record} error={comparison.error} isLoading={comparison.isLoading} onRetry={comparison.reload} />
        {children}
      </div>
    </div>
  );
}

export default ForeignStateWork;
