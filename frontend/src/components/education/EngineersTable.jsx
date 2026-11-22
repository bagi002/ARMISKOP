import { useMemo } from 'react';
import { EngineerAvatar, SkillChip } from './EducationBadges';
import { CareerMeter, EngineerLevelCell, EngineerStateCell, EngineerWorkplace } from './EngineerCells';
import EngineerPerkChip from '../government/EngineerPerkChip';
import { ENGINEER_TABLE_COLUMNS } from '../../utils/educationTablesUi';
import { DataTable } from '../ui';

// Inzenjeri kao DataTable (REQ-SW-258, REQ-SW-589): sortiranje klikom na zaglavlje, izabrani red (klik ili Enter) otvara bocni detalj.
function EngineersTable({ simulationId, engineers, selectedId, onSelect }) {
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
      perk: (engineer) => <EngineerPerkChip engineer={engineer} />,
      workStateName: (engineer) => <EngineerStateCell engineer={engineer} />,
      workplace: (engineer) => <EngineerWorkplace simulationId={simulationId} engineer={engineer} />,
      remainingTurns: (engineer) => <CareerMeter remainingTurns={engineer.remainingTurns} />
    };
    return ENGINEER_TABLE_COLUMNS.map((column) => ({ ...column, render: renderers[column.key] }));
  }, [simulationId]);

  return (
    <DataTable columns={columns} rows={engineers} selectedKey={selectedId ? Number(selectedId) : undefined}
      onSelect={(engineer) => onSelect(String(engineer.id))} label="Inzenjeri" emptyTitle="Nema inzenjera" />
  );
}

export default EngineersTable;
