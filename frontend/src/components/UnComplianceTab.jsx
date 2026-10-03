import { useState } from 'react';
import UnComplianceCard from './UnComplianceCard';
import UnMetricsBar from './UnMetricsBar';
import UnWorkspaceHead from './UnWorkspaceHead';
import { UN_COMPLIANCE_FILTERS, filterComplianceBoard, matchesComplianceFilter, summarizeCompliance } from '../utils/unComplianceUi';

// Nadzor (REQ-SW-208): sazetak, filteri i pretraga; clanice sa prekrsajima su na vrhu.
function UnComplianceTab({ unOrganization }) {
  const complianceBoard = unOrganization.complianceBoard ?? [];
  const [filterKey, setFilterKey] = useState('all');
  const [query, setQuery] = useState('');
  const visibleRows = filterComplianceBoard(complianceBoard, filterKey, query);

  return (
    <div className="un-tab-panel un-workspace">
      <UnWorkspaceHead
        eyebrow="Nadzor"
        title="Sprovodjenje rezolucija"
        description="Stvarno dejstvo svih rezolucija na snazi, po svakoj aktivnoj clanici."
      />
      <UnMetricsBar metrics={summarizeCompliance(complianceBoard, unOrganization.totalViolationCount)} />

      {complianceBoard.length > 0 ? (
        <>
          <div className="un-filter-toolbar">
            <div className="un-chip-group" role="tablist" aria-label="Filter clanica">
              {UN_COMPLIANCE_FILTERS.map((filter) => (
                <button key={filter.key} type="button" role="tab" aria-selected={filterKey === filter.key}
                  className={`un-chip${filterKey === filter.key ? ' is-active' : ''}`} onClick={() => setFilterKey(filter.key)}>
                  {filter.label}
                  <span>{complianceBoard.filter((row) => matchesComplianceFilter(row, filter.key)).length}</span>
                </button>
              ))}
            </div>
            <input type="search" className="un-search" placeholder="Pretrazi clanicu" value={query}
              onChange={(event) => setQuery(event.target.value)} aria-label="Pretrazi clanicu" />
          </div>
          {visibleRows.length > 0 ? (
            <div className="un-compliance-grid">
              {visibleRows.map((complianceRow) => <UnComplianceCard key={complianceRow.stateId} complianceRow={complianceRow} />)}
            </div>
          ) : <p className="muted-text">Nijedna clanica ne odgovara filteru.</p>}
        </>
      ) : (
        <div className="un-empty-state">
          <strong>Nema clanica pod nadzorom</strong>
          <p className="muted-text">Nadzor pocinje cim UN dobije prvu clanicu.</p>
        </div>
      )}
    </div>
  );
}

export default UnComplianceTab;
