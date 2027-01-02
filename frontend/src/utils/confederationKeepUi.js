import { formatSettlementAmount } from './stateSettlementDeskUi.js';

// Ko plaća čuvanje fabrika u konfederaciji (REQ-SW-1550). Zbir „po potezu“ nije trošak same konfederacije, pa kartica kaže
// ko šta plaća i upozorava samo kad nešto stvarno fali. Iznosi prate udio iz nacrta raspodjele (byShare).
function resolveConfederationKeep(row, ministerForecast) {
  const keep = row.key === 'industry' ? ministerForecast?.confederationKeep : null;
  if (!keep) return null;
  const share = row.previewIncome === null || row.previewIncome === undefined ? null : row.applied ?? row.value;
  const split = (share === null || share === undefined ? null : keep.byShare?.[share]) ?? keep;
  const { total, federal, members, missing, missingFactories } = split;
  return { total, federal, members, missing, missingFactories, share: share ?? row.share, passiveMembers: keep.passiveMembers ?? [] };
}

function describeConfederationKeep({ total, federal, members, missing }) {
  if (!(total > 0)) return { text: 'Nijednoj fabrici sada ne prijeti pad nivoa', tone: 'quiet' };
  const republics = members > 0 ? `republike oko ${formatSettlementAmount(members)}` : 'republike ništa';
  const text = `Čuvanje fabrika: konfederacija ${formatSettlementAmount(federal)}, ${republics}`;
  return missing > 0 ? { text: `${text}, fali ${formatSettlementAmount(missing)}`, tone: 'warn' } : { text, tone: 'quiet' };
}

export { describeConfederationKeep, resolveConfederationKeep };
