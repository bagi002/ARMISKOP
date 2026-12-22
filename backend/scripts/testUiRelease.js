import { spawnSync } from 'node:child_process';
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

const run = spawnSync(process.execPath, ['--test', ...suites.map((name) => `test/${name}.test.js`)], {
  cwd: fileURLToPath(new URL('..', import.meta.url)),
  stdio: 'inherit'
});
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
