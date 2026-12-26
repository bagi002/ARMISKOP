import { markLineSold } from '../../repositories/simulationCompanyAssetRepository.js';

// Prodaja linije odmah se vidi u presjeku sjednice, da sljedeca firma zna je li postala posljednji proizvodjac (REQ-SW-1490).
async function sellLine(context, lineId) {
  if (!(await markLineSold(lineId))) return false;
  const line = context.lines.find((entry) => entry.id === lineId);
  if (line) line.state = 'sold';
  return true;
}

export { sellLine };
