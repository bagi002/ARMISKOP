import { useState } from 'react';
import useFormationDrag from '../../../hooks/useFormationDrag';
import { FAR_FROM_FORMATION_KM, describeSelection } from '../../../utils/armyFormationBoardUi';
import { countFar } from '../../../utils/armyLayoutUi';
import { describeBestMode, resolveListMatches } from '../../../utils/armyTaskUi';
import KomandaSymbol from '../../komanda/KomandaSymbol';
import { GameButton } from '../../ui';
import FormationSearch from '../formations/FormationSearch';
import FieldUnitsNotice from './FieldUnitsNotice';
import FormationListRow from './FormationListRow';
import TaskPanel from './TaskPanel';

const NONE = Object.freeze(new Map());

// Zaglavlje kaže koliko je vojska razvučena; sve što traži pažnju je u spisku ispod.
function describeSpread(layout) {
  const far = countFar(layout);
  const total = layout.reduce((sum, entry) => sum + entry.members.length, 0);
  return far ? `${far} od ${total} je daleko od svoje formacije (${FAR_FROM_FORMATION_KM} km i više).` : 'Sve je blizu svoje formacije.';
}

// Spisak formacija uz kartu (REQ-SW-1375, REQ-SW-1417): klik bira formaciju i otvara njene radnje, a Ctrl skuplja više njih i
// ostavlja spisak otvoren. Strelica pokazuje jedinice, koje se mogu prevući na drugu formaciju.
function FormationListTask({ work, reorganization, simulationId, isSaving, onMove }) {
  const { formations, panelRef } = work;
  const { branchRows, index, layout, matched, positions, selection, summary, territory, visibleRows } = formations;
  const [opened, setOpened] = useState(NONE);
  const drag = useFormationDrag({ index, selection, isSaving });
  const matches = resolveListMatches(layout, matched, visibleRows);
  // Uz formacije stoji i jedinica RV i PVO koja nije ni u jednoj, jer i ona drži svoj prostor (REQ-SW-1497).
  const inFormation = new Set(layout.flatMap((entry) => entry.members).map((member) => member.id));
  const isLone = (row) => row.kind === 'unit' && !inFormation.has(row.id) && territory?.areaByUnit.get(row.id) === row.id;
  const shown = branchRows.filter((row) => (row.kind === 'formation' ? !matches || matches.formations.has(row.id) : isLone(row) && (!matched || matched.has(row.id))));
  const top = Math.min(...branchRows.filter((row) => row.kind === 'formation').map((row) => row.depth));
  const { roots } = summary;
  // Boju ima samo ko sada drži prostor na karti (REQ-SW-1432, REQ-SW-1497); bez karte formacije koje drže jedinice.
  const onMap = territory ? new Set([...territory.areas.map((area) => area.id), territory.focus?.id]) : new Set(layout.map((entry) => entry.id));
  const unitColors = new Map((territory?.areas ?? []).filter((area) => territory.areaByUnit.get(area.id) === area.id).map((area) => [area.id, area.color]));
  // Pogodak pretrage i izabrana jedinica se vide bez otvaranja formacije; igračev izbor ima prednost.
  const resolveOpen = (row, entry) => opened.get(row.id) ?? Boolean(matches || entry?.members.some((member) => selection.selectedIds.has(member.id)));
  return (
    <TaskPanel ref={panelRef} task="list" className="ks-army-map-list" label="Formacije na karti" title="Formacije" note={describeSpread(layout)}
      footer={roots.length ? (
        <div className="ks-task-chosen">
          <strong>{describeSelection(index, roots)}</strong>
          <GameButton size="small" onClick={() => work.open(null)}>Radnje ›</GameButton>
          <GameButton size="small" variant="ghost" onClick={selection.clear}>Poništi izbor</GameButton>
        </div>
      ) : (
        <>
          <p className="ks-task-guide">Klikni teritoriju na karti ili red ovdje za jedinice i radnje. Granicu između dvije formacije prevuci mišem: susjed dobija ili gubi isto toliko. Ctrl bira više njih, a Shift i prevlačenje po karti biraju okvirom.</p>
          <button type="button" className="ks-task-entry" disabled={!positions} onClick={work.openReorganization}>
            <KomandaSymbol name="reorganizacija" />
            <span><strong>Reorganizacija</strong><small>{positions ? describeBestMode(reorganization.modes) : 'Prijedlog traži kartu partije.'}</small></span>
            <span aria-hidden="true">›</span>
          </button>
        </>
      )}>
      <FieldUnitsNotice formations={formations} simulationId={simulationId} isSaving={isSaving} />
      <FormationSearch formations={formations} />
      <div className="ks-task-list">
        <div className="ks-task-list-head" aria-hidden="true"><span>Formacija</span><span>Jed.</span><span>Raspon</span><span>Daleko</span></div>
        <ul>
          {shown.map((row) => {
            const entry = layout.find(({ id }) => id === row.id) ?? null;
            const isOpen = resolveOpen(row, entry);
            return (
              <FormationListRow key={row.id} row={row} entry={entry} color={onMap.has(row.id) ? row.color ?? entry?.color : null} isNested={row.depth > top} isOpen={isOpen} unitColors={unitColors} matches={matches} drag={drag} index={index} roots={roots}
                selectedIds={selection.selectedIds} isSaving={isSaving} onToggle={() => setOpened((current) => new Map(current).set(row.id, !isOpen))} onChoose={work.chooseInList} onMove={onMove} />
            );
          })}
        </ul>
        {shown.length ? null : <p className="ks-formation-empty">{branchRows.length ? 'Nijedna formacija ne odgovara filteru.' : 'Vojska još nema formacija. Napravi prvu dugmetom „Nova grupa/jedinica“.'}</p>}
      </div>
    </TaskPanel>
  );
}

export default FormationListTask;
