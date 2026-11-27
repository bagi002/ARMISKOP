import { shadeColor } from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';

function createEmptyRepublicDraft(index = 0) {
  return {
    key: `r-${Date.now()}-${index}`,
    name: '',
    nationalityId: '',
    contributionPercent: '10',
    locals: []
  };
}

function ensureTrailingRepublic(drafts) {
  const rows = [...(drafts ?? [])];
  const last = rows[rows.length - 1];
  const filled = last && (last.name.trim() || last.nationalityId || last.locals.length > 0);
  if (!last || filled) rows.push(createEmptyRepublicDraft(rows.length));
  return rows;
}

function filterFilledRepublics(drafts) {
  return (drafts ?? []).filter(
    (row) => row.name.trim() && row.nationalityId && row.locals.length > 0
  );
}

function memberColors(baseColor, count) {
  return Array.from({ length: count }, (_entry, index) => shadeColor(baseColor || '#6b8f71', index, Math.max(count, 1)));
}

function buildMemberOverlay(context, drafts, activeIndex, colors) {
  if (!context) return { paths: {}, fills: {} };
  const owners = new Array(context.domain.count).fill(null);
  const fills = {};
  drafts.forEach((draft, index) => {
    if (!draft.locals?.length) return;
    const key = `member-${index}`;
    fills[key] = index === activeIndex
      ? colors[index]
      : colors[index];
    draft.locals.forEach((local) => {
      owners[local] = key;
    });
  });
  return {
    paths: buildOwnerGeometry(context.grid, context.map.landCells, owners, { smoothing: 1 }).paths,
    fills
  };
}

function countHeldLocals(context, stateId) {
  if (!context) return 0;
  return context.holders.reduce((sum, holder) => sum + (Number(holder) === Number(stateId) ? 1 : 0), 0);
}

function assignedLocalCount(drafts) {
  return (drafts ?? []).reduce((sum, row) => sum + (row.locals?.length ?? 0), 0);
}

function validateConvertDraft({ name, drafts, heldCount }) {
  const members = filterFilledRepublics(drafts);
  if (!name.trim()) return 'Unesi naziv konfederacije.';
  if (members.length === 0) return 'Dodaj bar jednu republiku sa imenom, nacionalnoscu i teritorijom.';
  if (assignedLocalCount(drafts) !== heldCount) {
    return `Podijeli sve celije drzave (${heldCount}); dodijeljeno ${assignedLocalCount(drafts)}.`;
  }
  for (const member of members) {
    const pct = Number(member.contributionPercent);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return `Doprinos za ${member.name} mora biti 0–100%.`;
    }
  }
  return '';
}

function toConvertPayload({ name, drafts, context }) {
  return {
    name: name.trim(),
    members: filterFilledRepublics(drafts).map((row) => ({
      name: row.name.trim(),
      nationalityId: Number(row.nationalityId),
      contributionPercent: Number(row.contributionPercent),
      cellIds: row.locals.map((local) => Number(context.map.landCells[local]))
    }))
  };
}

export {
  assignedLocalCount,
  buildMemberOverlay,
  countHeldLocals,
  createEmptyRepublicDraft,
  ensureTrailingRepublic,
  filterFilledRepublics,
  memberColors,
  toConvertPayload,
  validateConvertDraft
};
