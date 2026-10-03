import { useState } from 'react';
import UnMemberCard from './UnMemberCard';
import { UN_MEMBER_SORTS, arrangeMembers } from '../utils/unMembersUi';

// Clanice kao mreza kartica sa pretragom i sortiranjem (REQ-SW-208).
function UnMembersGrid({ members, complianceByStateId, isBusy, onEndMembership }) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState('name');

  if (members.length === 0) {
    return (
      <div className="un-empty-state">
        <strong>UN jos nema clanica</strong>
        <p className="muted-text">Prva drzava koja zatrazi prijem postaje clanica automatski (celina "Prijem").</p>
      </div>
    );
  }

  const rows = arrangeMembers(members, complianceByStateId, sortKey, query);

  return (
    <div className="un-members">
      <div className="un-filter-toolbar">
        <input type="search" className="un-search" placeholder="Pretrazi clanicu" value={query}
          onChange={(event) => setQuery(event.target.value)} aria-label="Pretrazi clanicu" />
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
              isBusy={isBusy} onEndMembership={onEndMembership} />
          ))}
        </div>
      ) : <p className="muted-text">Nijedna clanica ne odgovara pretrazi.</p>}
    </div>
  );
}

export default UnMembersGrid;
