import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const suites = [
  'komandaStyleUi',
  'uiModulesUi',
  'compactHudUi',
  'uiKitStatesUi',
  'uiMigrationAuditUi',
  'stylesConsolidation',
  'localFontsUi',
  'gameFrameUi',
  'savedGameCompatibilityUi',
  'partyEntryUi',
  'stateLedgerShortcuts',
  'tutorialShortcutsPauseUi',
  'multiplayerStatusPolling',
  'relationsPage',
  'relationsDossierSectionsUi',
  'worldDiplomacyUi',
  'offerDossierUi',
  'diplomacyScreensUi',
  'playDeskNavUi',
  'headquartersLayoutUi',
  'headquartersDeskUi',
  'reducedMotionScroll',
  'frontendDomHarness',
  'stateEconomyDesk',
  'stateSectionDetailsRender',
  'stateDeskUi',
  'stateDefenseDeskUi',
  'governmentCabinetDesk',
  'mapDeskWorkflow',
  'mapCanvasPointer',
  'mapTransitionRenderer881',
  'turnReplayUi881',
  'turnReplayFlow881',
  'newspaperPages880',
  'newspaperVisuals880',
  'turnReport880',
  'turnReportUi880',
  'armyRegistryDesk',
  'armyFormationsUi863',
  'armyFormationsDesk863',
  'thoroughRegroup962',
  'formationArea963',
  'armyTreeDesk951',
  'armyTabsDesk951',
  'generalStyles916',
  'warDeskWorkflow',
  'marketDeskWorkflow',
  'worldDirectoryDesk',
  'diplomaticStateViewUi',
  'unDeskWorkflow',
  'statisticsDeskWorkflow',
  'chronicleDeskWorkflow',
  'entryDeskWorkflow',
  'pauseTutorialDeskWorkflow',
];

const backend = new URL('..', import.meta.url);
const findSuite = (name) => {
  const file = ['unit', 'integration', 'qa'].map((level) => `test/${level}/${name}.test.js`).find((path) => existsSync(new URL(path, backend)));
  if (!file) throw new Error(`Nema testa ${name} u backend/test.`);
  return file;
};

const run = spawnSync(process.execPath, ['--test', ...suites.map(findSuite)], {
  cwd: fileURLToPath(backend),
  stdio: 'inherit'
});
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
