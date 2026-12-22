import { useState } from 'react';
import UnMemberCard from './UnMemberCard';
import { UN_MEMBER_SORTS, arrangeMembers, resolveMemberExpulsionResolutions } from '../utils/unMembersUi';

// Clanice kao mreza kartica sa pretragom i sortiranjem (REQ-SW-208, REQ-SW-1350).
function UnMembersGrid({ members, complianceByStateId, resolutions = [], isBusy, onEndMembership }) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('name');

  if (members.length === 0) {
    return (
      <div className="un-empty-state">
        <strong>UN još nema članica</strong>
        <p className="ui-muted">Prva država koja zatraži prijem postaje članica automatski (cjelina "Prijem").</p>
      </div>
    );
  }

  const rows = arrangeMembers(members, complianceByStateId, sortKey, query);

  return (
    <div className="un-members">
      <div className="un-filter-toolbar">
        <input type="search" className="un-search" placeholder="Pretraži članicu" value={query}
          onChange={(event) => setQuery(event.target.value)} aria-label="Pretraži članicu" />
        <label className="un-sort">
          Sortiraj
          <select value={sortKey} onChange={(event) => setSortKey(event.target.value)}>
            {UN_MEMBER_SORTS.map((sort) => <option key={sort.key} value={sort.key}>{sort.label}</option>)}
          </select>
        </label>
      </div>

      {rows.length > 0 ? (
        <div className="un-member-grid">
          {rows.map(({ member, complianceRow }) => (
            <UnMemberCard key={member.stateId} member={member} complianceRow={complianceRow}
              expulsionResolutionNumbers={resolveMemberExpulsionResolutions(member, resolutions)}
              isBusy={isBusy} onEndMembership={onEndMembership} />
          ))}
        </div>
      ) : <p className="ui-muted">Nijedna članica ne odgovara pretrazi.</p>}
    </div>
  );
}

export default UnMembersGrid;
