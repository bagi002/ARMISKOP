// Prelaz sa mandata ministarstava na mandate v2 (REQ-SW-374): stari redovi postaju opcije, stare tabele se brisu.
const OPTION_CASE = `CASE ministry
  WHEN 'industry' THEN 'industry.invest'
  WHEN 'infrastructure' THEN 'infrastructure.build'
  WHEN 'education' THEN 'education.invest'
END`;

async function tableExists(all, name) {
  const rows = await all("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?;", [name]);
  return rows.length > 0;
}

async function migrateLegacyMinistryDirectives(run, all) {
  const hasDirectives = await tableExists(all, 'simulation_ministry_directives');
  const hasReports = await tableExists(all, 'simulation_ministry_reports');
  if (!hasDirectives && !hasReports) return;
  await run('BEGIN TRANSACTION;');
  try {
    if (hasDirectives) {
      await run(
        `INSERT OR IGNORE INTO simulation_mandates
           (simulation_id, state_id, post, army_id, option_key, enabled, params_json, updated_turn)
         SELECT simulation_id, state_id, ministry, NULL, ${OPTION_CASE},
                CASE WHEN json_valid(config_json) AND json_extract(config_json, '$.enabled') THEN 1 ELSE 0 END,
                config_json, updated_turn
         FROM simulation_ministry_directives
         WHERE ministry IN ('industry', 'infrastructure', 'education');`
      );
      await run('DROP TABLE simulation_ministry_directives;');
    }
    if (hasReports) {
      await run(
        `INSERT INTO simulation_mandate_reports
           (simulation_id, state_id, post, option_key, turn_number, holder_engineer_id, available, spent, actions_json, skipped_json)
         SELECT simulation_id, state_id, ministry, ${OPTION_CASE}, turn_number, minister_engineer_id, available, spent, actions_json, skipped_json
         FROM simulation_ministry_reports
         WHERE ministry IN ('industry', 'infrastructure', 'education')
         ORDER BY id;`
      );
      await run('DROP TABLE simulation_ministry_reports;');
    }
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

export { migrateLegacyMinistryDirectives };
