import {
  findDevelopmentCompanyType,
  resolveDevelopmentCompanyIncome,
  resolveDevelopmentCompanyInvestmentCost,
  resolveDevelopmentCompanyLevel,
  resolveDevelopmentCompanyProgress
} from '../../../shared/economy/index.js';

function mapDevelopmentCompanyRow(row) {
  const xp = Number(row.xp ?? 0);
  return {
    id: Number(row.id),
    cityId: Number(row.city_id),
    typeKey: row.type_key,
    name: row.name,
    xp,
    level: resolveDevelopmentCompanyLevel(xp),
    builtTurn: Number(row.built_turn)
  };
}

// Prikaz jedne kompanije: vrsta, napredak, mjesta, prihod i cijena sljedećeg nivoa.
function presentDevelopmentCompany(company, { computing = 1, isOccupied = false, decayFactor = 1 } = {}) {
  const progress = resolveDevelopmentCompanyProgress(company.xp, decayFactor);
  const type = findDevelopmentCompanyType(company.typeKey);
  const engineers = company.engineers ?? [];
  return {
    ...company,
    ...progress,
    computing,
    typeLabel: type?.label ?? company.typeKey,
    profession: type?.profession ?? null,
    engineers,
    filledSeats: engineers.length,
    income: isOccupied ? 0 : resolveDevelopmentCompanyIncome(company, computing),
    xpPointCost: resolveDevelopmentCompanyInvestmentCost(1),
    nextLevelCost: resolveDevelopmentCompanyInvestmentCost(progress.xpToNextLevel)
  };
}

export { mapDevelopmentCompanyRow, presentDevelopmentCompany };
