import { useMemo } from 'react';
import { EngineerAvatar, SkillChip } from './EducationBadges';
import {
  CareerMeter, EngineerLevelCell, EngineerPerkCell, EngineerProfessionCell, EngineerStateCell, EngineerWorkplace
} from './EngineerCells';
import { ENGINEER_TABLE_COLUMNS, resolveTableSort, sortKeyOfColumn } from '../../utils/educationTablesUi';
import { DataTable } from '../ui';

// Inženjeri kao DataTable (REQ-SW-258, REQ-SW-589, REQ-SW-1072): redove sortira stranica iz ?sort=&dir=, zaglavlje mijenja
// isti parametar; izabrani red (klik ili Enter) otvara bočni dosije.
function EngineersTable({ simulationId, engineers, selectedId, onSelect, sort, direction, onSortChange }) {
  const columns = useMemo(() => {
    const renderers = {
      fullName: (engineer) => (
        <span className="engineer-name-cell">
          <EngineerAvatar engineer={engineer} size="sm" />
          <span>
            <strong>{engineer.fullName}</strong>
            <small className="ui-muted">{engineer.universityName}</small>
          </span>
        </span>
      ),
      skill: (engineer) => <SkillChip skill={engineer.skill} />,
      level: (engineer) => <EngineerLevelCell engineer={engineer} />,
      perk: (engineer) => <EngineerPerkCell engineer={engineer} />,
      profession: (engineer) => <EngineerProfessionCell engineer={engineer} />,
      workStateName: (engineer) => <EngineerStateCell engineer={engineer} />,
      workplace: (engineer) => <EngineerWorkplace simulationId={simulationId} engineer={engineer} />,
      remainingTurns: (engineer) => <CareerMeter remainingTurns={engineer.remainingTurns} />
    };
    return ENGINEER_TABLE_COLUMNS.map((column) => ({ ...column, render: renderers[column.key] }));
  }, [simulationId]);

  return (
    <DataTable columns={columns} rows={engineers} selectedKey={selectedId ? Number(selectedId) : undefined}
      sort={resolveTableSort(ENGINEER_TABLE_COLUMNS, sort, direction)}
      onSortChange={(columnKey) => onSortChange(sortKeyOfColumn(ENGINEER_TABLE_COLUMNS, columnKey))}
      stickyHeader rowProps={(engineer) => ({ 'data-world-entry': engineer.id })}
      onSelect={(engineer) => onSelect(String(engineer.id))} label="Inženjeri" emptyTitle="Nema inženjera" />
  );
}

export default EngineersTable;
