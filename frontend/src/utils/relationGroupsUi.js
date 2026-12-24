import { signedRelation } from './relationsDeskUi.js';

// Republike konfederacije su u registru jedan red koji se otvara (REQ-SW-1450). Dijeli se samo spisak svih država:
// uz pretragu ili filter redovi su odgovor na pitanje, pa se ništa ne sklapa.
const MIN_REPUBLICS = 2;
const isRepublic = (row) => ['member', 'sibling'].includes(row.confederationLink);
const needsAttention = (row) => row.awaitingCount > 0 || row.atWar || row.hasCasusBelli;

function describeRepublics(rows, isOwn) {
  const waiting = rows.filter((row) => row.awaitingCount > 0).length;
  const lowest = Math.min(...rows.map((row) => row.value));
  return [waiting ? `${isOwn ? 'čeka tebe' : 'čeka odgovor'}: ${waiting}` : null, `najniži odnos ${signedRelation(lowest)}`].filter(Boolean).join(' · ');
}

// Vraća redove redom kojim su prikazani i dijelove tabele. Sklopljen red i dalje pokazuje republiku koja čeka odgovor,
// koja je u ratu ili ima povod za rat, i onu koja je izabrana.
function groupRelationRows(rows, { filter, query, isOpen, selectedId, isOwn = true, onToggle }) {
  const republics = rows.filter(isRepublic);
  if (filter !== 'all' || query || republics.length < MIN_REPUBLICS) return { rows, groups: undefined };
  const others = rows.filter((row) => !isRepublic(row));
  const kept = republics.filter((row) => needsAttention(row) || row.stateId === Number(selectedId));
  const canFold = kept.length < republics.length;
  const shown = isOpen ? republics : kept;
  const title = republics[0].confederationLink === 'member' && isOwn ? 'Naše republike' : 'Republike konfederacije';
  return {
    rows: [...shown.map((row) => ({ ...row, group: 'republics' })), ...others.map((row) => ({ ...row, group: 'others' }))],
    groups: [
      { key: 'republics', title: `${title} (${republics.length})`, extra: describeRepublics(republics, isOwn), ...(canFold ? { isOpen, onToggle } : {}) },
      others.length ? { key: 'others', title: `Ostale države (${others.length})` } : null
    ].filter(Boolean)
  };
}

export { groupRelationRows };
