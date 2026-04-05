const marketWeaponCategoryConstraints = {
  armored_vehicles: {
    label: 'Oklopna vozila',
    attack: { min: 15, max: 45 },
    defense: { min: 30, max: 75 },
    health: { min: 50, max: 120 },
    price: { min: 1200, max: 4800 }
  },
  artillery: {
    label: 'Artiljerija',
    attack: { min: 35, max: 85 },
    defense: { min: 10, max: 35 },
    health: { min: 25, max: 70 },
    price: { min: 1800, max: 6500 }
  },
  tanks: {
    label: 'Tenkovi',
    attack: { min: 45, max: 95 },
    defense: { min: 45, max: 95 },
    health: { min: 70, max: 150 },
    price: { min: 4500, max: 13000 }
  },
  pvo: {
    label: 'PVO',
    attack: { min: 25, max: 65 },
    defense: { min: 30, max: 70 },
    health: { min: 30, max: 85 },
    price: { min: 2800, max: 9000 }
  },
  helicopters: {
    label: 'Helikopteri',
    attack: { min: 35, max: 80 },
    defense: { min: 20, max: 50 },
    health: { min: 35, max: 95 },
    price: { min: 3500, max: 11000 }
  },
  aircraft: {
    label: 'Avioni',
    attack: { min: 50, max: 110 },
    defense: { min: 25, max: 65 },
    health: { min: 30, max: 90 },
    price: { min: 7000, max: 18000 }
  }
};

function resolveCategoryConstraints(category) {
  return marketWeaponCategoryConstraints[category] ?? null;
}

function normalizeMarketWeaponRow(row) {
  const constraints = resolveCategoryConstraints(row.category);

  return {
    id: row.id,
    simulationId: row.simulation_id,
    name: row.name,
    category: row.category,
    categoryLabel: constraints?.label ?? row.category,
    attack: Number(row.attack),
    defense: Number(row.defense),
    health: Number(row.health),
    price: Number(row.price),
    soldCopies: Number(row.sold_copies ?? 0),
    listedYear: row.listed_year === null || row.listed_year === undefined ? null : Number(row.listed_year),
    listedMonth: row.listed_month === null || row.listed_month === undefined ? null : Number(row.listed_month),
    isWithdrawn: Boolean(Number(row.is_withdrawn ?? 0)),
    withdrawnYear: row.withdrawn_year === null || row.withdrawn_year === undefined ? null : Number(row.withdrawn_year),
    withdrawnMonth: row.withdrawn_month === null || row.withdrawn_month === undefined ? null : Number(row.withdrawn_month),
    withdrawalReason: row.withdrawal_reason ?? null,
    listedAt: row.listed_at
  };
}

export { marketWeaponCategoryConstraints, normalizeMarketWeaponRow, resolveCategoryConstraints };
