const legacyConditionTypeToRuleType = {
  army_points_max: 'army_points_limit',
  territory_max: 'territory_limit',
  category_quantity_max: 'category_quantity_limit'
};

function parseLegacyCategories(rawJson) {
  if (typeof rawJson !== 'string' || rawJson.trim() === '') {
    return [];
  }

  try {
    const parsedValue = JSON.parse(rawJson);
    return Array.isArray(parsedValue) ? parsedValue.filter((value) => typeof value === 'string') : [];
  } catch (_error) {
    return [];
  }
}

function buildLegacyRestrictionRules(resolutionRow, kind, columnPrefix) {
  const rules = [];

  if (Number(resolutionRow[`${columnPrefix}_market_purchase_ban`] ?? 0) === 1) {
    rules.push({ kind, type: 'market_embargo', category: null, amount: null });
  }

  for (const category of parseLegacyCategories(resolutionRow[`${columnPrefix}_blocked_categories`])) {
    rules.push({ kind, type: 'category_embargo', category, amount: null });
  }

  const taxPercent = resolutionRow[`${columnPrefix}_un_tax_percent`];

  if (taxPercent !== null && taxPercent !== undefined) {
    rules.push({ kind, type: 'un_tax', category: null, amount: Number(taxPercent) });
  }

  return rules;
}

function buildLegacyLimitRules(resolutionRow) {
  const ruleType = legacyConditionTypeToRuleType[resolutionRow.condition_type];
  const threshold = Number(resolutionRow.condition_threshold);

  if (!ruleType || !Number.isFinite(threshold)) {
    return [];
  }

  return [
    {
      kind: 'limit',
      type: ruleType,
      category: ruleType === 'category_quantity_limit' ? resolutionRow.condition_category : null,
      amount: threshold
    }
  ];
}

// Jednokratni prelazak sa starih kolona rezolucije (osnovna ogranicenja + jedan
// uslov + dodatna ogranicenja) na tabelu pojedinacnih mera.
async function migrateLegacyUnResolutionRules(run, all) {
  const legacyResolutionRows = await all(`
    SELECT *
    FROM simulation_un_resolutions
    WHERE rules_version = 0
    ORDER BY id ASC;
  `);

  for (const resolutionRow of legacyResolutionRows) {
    const legacyLimitRules = buildLegacyLimitRules(resolutionRow);
    const legacyRules = [
      ...buildLegacyRestrictionRules(resolutionRow, 'restriction', 'base'),
      ...legacyLimitRules,
      ...(legacyLimitRules.length > 0 ? buildLegacyRestrictionRules(resolutionRow, 'sanction', 'conditional') : [])
    ];

    for (const rule of legacyRules) {
      await run(
        `
          INSERT OR IGNORE INTO simulation_un_resolution_rules (
            simulation_id,
            resolution_id,
            rule_kind,
            rule_type,
            category,
            amount
          )
          VALUES (?, ?, ?, ?, ?, ?);
        `,
        [
          Number(resolutionRow.simulation_id),
          Number(resolutionRow.id),
          rule.kind,
          rule.type,
          rule.category,
          rule.amount
        ]
      );
    }

    await run(
      `
        UPDATE simulation_un_resolutions
        SET rules_version = 1
        WHERE id = ?;
      `,
      [Number(resolutionRow.id)]
    );
  }
}

export { migrateLegacyUnResolutionRules };
