import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { resolveUnResolutionStatusLabel } from '../../utils/simulationUnUi';
import {
  ARCHIVE_GROUPS, ARCHIVE_SORT_OPTIONS, countArchiveGroups, filterArchiveResolutions, listArchiveTypeOptions
} from '../../utils/unResolutionArchiveUi';
import { resolveUnVoteAccess } from '../../utils/unDeskUi';
import UnResolutionArchiveToolbar from '../UnResolutionArchiveToolbar';
import { Chip, EmptyState, GameButton } from '../ui';
import UnResolutionDossier from './UnResolutionDossier';

const DEFAULT_FILTERS = { group: 'all', query: '', type: '', sort: 'newest' };
const EMPTY_TEXT = {
  votes: ['Nema otvorenih glasanja', 'Predlog članice pojavljuje se ovdje kada počne glasanje.'],
  active: ['Nema rezolucija na snazi', 'Usvojene rezolucije s važećim odredbama pojavljuju se ovdje.'],
  archive: ['Arhiva je prazna', 'Zaključene odluke pojavljuju se ovdje.']
};

function UnResolutionDesk({ scope, resolutions, memberStates, majorityThreshold, isBusy, actions, onCompose, requestedId }) {
  const [params, setParams] = useSearchParams();
  const { ownsState, isLoading } = useMultiplayer();
  const available = ARCHIVE_GROUPS.some(({ key }) => key === params.get('archiveGroup')) && params.get('archiveGroup') !== 'enforced';
  const sort = params.get('archiveSort');
  const filters = scope === 'archive' ? {
    group: available ? params.get('archiveGroup') : 'all',
    query: params.get('archiveQuery') ?? '',
    type: params.get('archiveType') ?? '',
    sort: ARCHIVE_SORT_OPTIONS.some(({ value }) => value === sort) ? sort : 'newest'
  } : { ...DEFAULT_FILTERS, query: params.get('resolutionQuery') ?? '' };
  const counts = useMemo(() => countArchiveGroups(resolutions), [resolutions]);
  const typeOptions = useMemo(() => listArchiveTypeOptions(resolutions), [resolutions]);
  const access = new Map(resolutions.map((resolution) => [resolution.id, resolveUnVoteAccess(resolution, memberStates, (id) => !isLoading && ownsState(id))]));
  const rows = filterArchiveResolutions(resolutions, filters);
  if (scope === 'votes') rows.sort((a, b) => Number(access.get(b.id).outstanding.length > 0) - Number(access.get(a.id).outstanding.length > 0));
  const requested = resolutions.find(({ id }) => String(id) === requestedId);
  const selected = requested ?? rows[0];
  const setValues = (updates) => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    return next;
  }, { replace: true });
  const updateFilters = (values) => {
    const changes = Object.fromEntries(Object.entries(values).map(([key, value]) => [
      `archive${key[0].toUpperCase()}${key.slice(1)}`, DEFAULT_FILTERS[key] === value ? null : value
    ]));
    setValues({ ...changes, resolution: null });
  };
  const keepDossier = (action) => (id, ...args) => {
    if (String(id) !== requestedId) setValues({ resolution: id });
    return action(id, ...args);
  };
  const dossierActions = {
    voteResolution: keepDossier(actions.voteResolution),
    closeResolutionVote: keepDossier(actions.closeResolutionVote)
  };
  const [title, message] = EMPTY_TEXT[scope];

  return (
    <div className="ks-un-register-work">
      <section className="ks-plate ks-un-register" aria-label="Registar rezolucija">
        {scope === 'archive' && resolutions.length ? (
          <UnResolutionArchiveToolbar filters={filters} counts={counts} total={resolutions.length}
            typeOptions={typeOptions} onChange={updateFilters} groups={ARCHIVE_GROUPS.filter(({ key }) => key !== 'enforced')} />
        ) : (
          <div className="ks-un-register-search">
            <input type="search" value={filters.query} placeholder="Broj, naslov ili predlagač" aria-label="Pretraga rezolucija"
              onChange={(event) => setValues({ resolutionQuery: event.target.value, resolution: null })} />
          </div>
        )}
        <div className="ks-scroll ks-un-register-list">
          {rows.length ? (
            <ul>
              {rows.map((resolution) => {
                const voteAccess = access.get(resolution.id);
                const awaiting = scope === 'votes' && voteAccess.outstanding.length > 0;
                const status = scope !== 'votes' ? resolveUnResolutionStatusLabel(resolution)
                  : awaiting ? 'Čeka glas' : voteAccess.voters.length ? 'Glas predat' : 'Samo pregled';
                return (
                  <li key={resolution.id}>
                    <button type="button" className="ks-un-resolution" data-resolution={resolution.id}
                      aria-pressed={selected?.id === resolution.id} onClick={() => setValues({ resolution: resolution.id })}>
                      <strong>#{resolution.resolutionNumber} · {resolution.title}</strong>
                      <Chip tone={awaiting ? 'gold' : 'neutral'}>{status}</Chip>
                      <small>{resolution.proposerStateName} · ZA {resolution.yesVotes} / PROTIV {resolution.noVotes}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title={resolutions.length ? 'Nema rezultata' : title}
              message={resolutions.length ? 'Promijeni pretragu ili filter.' : message}
              action={resolutions.length
                ? <GameButton size="small" onClick={() => scope === 'archive' ? updateFilters(DEFAULT_FILTERS) : setValues({ resolutionQuery: null })}>Poništi filtere</GameButton>
                : onCompose ? <GameButton size="small" onClick={onCompose}>Novi predlog</GameButton> : null} />
          )}
        </div>
      </section>
      <div className="ks-plate ks-scroll ks-un-resolution-preview">
        {requestedId && !requested ? <p role="status">Tražena rezolucija nije u ovom prikazu.</p> : null}
        <UnResolutionDossier resolution={selected} members={memberStates} majorityThreshold={majorityThreshold}
          voteAccess={selected ? access.get(selected.id) : null} isBusy={isBusy} actions={dossierActions} />
      </div>
    </div>
  );
}

export default UnResolutionDesk;
