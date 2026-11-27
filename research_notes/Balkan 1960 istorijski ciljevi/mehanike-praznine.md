# ARMISKOP mehanike vs Balkan 1960 istorijski ciljevi

Gap analysis for scenario authors: what game mechanics already support historically phased Balkan 1960 goals, and what must be patched before scenario data can feel historical. Evidence is from code and requirements only — not invented features.

## How do stateGoals work today (kinds, params, applyScenarioStateGoals, nationalGoalBias)? Can goals change by calendar year/turn automatically?

### Takeaway
`stateGoals` are a one-shot scenario seed of soft AI bias (max 4 per state); they are applied once at party start and have **no year/turn schedule**. Completables stop biasing when completed; goals never auto-unlock or swap by calendar year.

### Cited Findings
- Allowed kinds: `independence`, `unify_with`, `control_cities`, `form_state`, `protect_kin`, `status_quo`, `economic_power`, `alliance_with`; max 4; `GOAL_LEAN = 0.2`; completable vs ongoing as listed in code. — [nationalGoalPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/government/nationalGoalPolicy.js)
- REQ-SW-686: goals are AI drivers only (no win/lose); mild bias on diplomacy, credits/grants, budget strategy, military desire, attack prep, unification; AI does not force war solely because of a goal. Player-led states ignore goals. GM-only visibility. — [software_requirements.yaml REQ-SW-686](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- Params normalization: `independence` optional `confederationName`; `unify_with`/`alliance_with` require existing `stateName`; `control_cities` requires `cityNames`; `form_state` requires `formedStateName` + existing `hostStateName` (+ optional focus cities); `protect_kin`/`status_quo`/`economic_power` take empty params `{}`. — [mapScenarioStateGoals.js](file:///home/bagi/Desktop/ARMISKOP/shared/game/mapScenarioStateGoals.js)
- `applyScenarioStateGoals` runs once from `applyTemplateScenario`; resolves names→ids (`targetStateId`, `hostStateId`, `cityIds`, `hostConfederationId`/`avoidStateIds` for unify); writes `simulation_state_goals`. — [nationalGoalApplyService.js](file:///home/bagi/Desktop/ARMISKOP/backend/src/services/government/nationalGoalApplyService.js); [scenarioApplyService.js](file:///home/bagi/Desktop/ARMISKOP/backend/src/services/maps/scenarioApplyService.js)
- Bias consumers: foreign treaties/ultimatums/grants (via `leaveFloorAdjust` on confederation leave floor), credit pick, defense plan, premier cabinet profile, budget military desire. — [foreignSupportHandlers.js](file:///home/bagi/Desktop/ARMISKOP/backend/src/services/foreign/foreignSupportHandlers.js); [nationalGoalBiasService.js](file:///home/bagi/Desktop/ARMISKOP/backend/src/services/government/nationalGoalBiasService.js)
- Completion: `independence` when no `confederationId`; `form_state` when a living state name matches `formedStateName`; `control_cities` when all `cityIds` held; `unify_with` when absorbed; `alliance_with` when treaty exists. Refresh marks completed then bias uses remaining actives only. — [nationalGoalPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/government/nationalGoalPolicy.js); [nationalGoalBiasService.js](file:///home/bagi/Desktop/ARMISKOP/backend/src/services/government/nationalGoalBiasService.js)
- No `goalSchedule` / `fromYear` / unlock-by-year fields exist in goal normalize, apply, repository, or bias path (contrast with `stanceSchedule`). — [mapScenarioStateGoals.js](file:///home/bagi/Desktop/ARMISKOP/shared/game/mapScenarioStateGoals.js); [memberStanceSchedulePolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/memberStanceSchedulePolicy.js)
- Balkan 1960 preset/snapshot: every state/member has only `status_quo` + `economic_power` (matches REQ-SW-688). — [current-scenario-snapshot.json](file:///home/bagi/Desktop/ARMISKOP/research_notes/Balkan%201960%20istorijski%20ciljevi/current-scenario-snapshot.json); [REQ-SW-688](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)

### Inferences
- Authors cannot currently express “add independence goal in 1987” as scenario data; the only time-phased secession lever is `stanceSchedule` → `independenceDesire` → `planConfederation`.
- `form_state` / `protect_kin` do **not** execute state creation; they only lean diplomacy/kin/capture scoring. Completion of `form_state` waits for some other mechanic (player form-republic / kin uprising, GM, etc.) to create the named state.
- Soft `independence` goal only nudges leave floor (`leaveFloorAdjust`); actual exit still needs stance desire above loyal band and relation vs leave floor.

### Gaps
- No year-phased replacement/addition of `simulation_state_goals` after start.
- `protect_kin` normalize stores `{}` — bias path’s `focusStateId` favor is unused unless something else injects it at runtime.

---

## How do confederationRules + stanceSchedule work (REQ-SW-670 etc.)? Can contribution / unAllowed / armyAllowed be scheduled by year, or only stance?

### Takeaway
`confederationRules` seed static member rights (`unAllowed`, `armyAllowed`, `armyLimit`) plus stance continuum; **only** `powerBias` / `independenceDesire` can be year-scheduled via `stanceSchedule`. Contribution % and UN/army rights are not scheduleable by year.

### Cited Findings
- Scenario shape: `{ "<member>": { unAllowed, armyAllowed, armyLimit, powerBias, independenceDesire, stanceSchedule?, stanceLocked? } }`. — [mapScenarioConfederation.js](file:///home/bagi/Desktop/ARMISKOP/shared/game/mapScenarioConfederation.js); [REQ-SW-611](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- Defaults when omitted: `unAllowed: true`, `armyAllowed: true`, `armyLimit: null` (everything allowed). — [memberRulesPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/memberRulesPolicy.js)
- `resolveUnDenial` / `resolveArmyDenial` block UN membership requests and army create/recruit when rules forbid; existing UN membership / armies are not deleted by bans. — [memberRulesPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/memberRulesPolicy.js); [REQ-SW-611](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- `stanceSchedule` entries: `{ fromYear, toYear?, powerBias?, independenceDesire?, note? }`; max 12; non-overlapping; start applies active band immediately; each turn AI member steps ≤3 toward targets; player-led members never advanced by schedule. — [memberStanceSchedulePolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/memberStanceSchedulePolicy.js); [REQ-SW-670](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- `stanceLocked: true` freezes stance and drops schedule (1997 FBiH/RS pattern). — [REQ-SW-675](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- Contribution is a membership field (`contributionPercent` on confederation members in template/snapshot), not a `stanceSchedule` key; mid-game changes go through rights demand / negotiate flows. — [current-scenario-snapshot.json](file:///home/bagi/Desktop/ARMISKOP/research_notes/Balkan%201960%20istorijski%20ciljevi/current-scenario-snapshot.json); [rightsDemandPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/rightsDemandPolicy.js)
- Strong-KF stance (`powerBias >= 1` / prefersStrongConfederation): AI rights demand will not cut contribution downward and will not ask for broader UN/army rights. — [rightsDemandPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/rightsDemandPolicy.js)
- Balkan 1960 snapshot/preset: all members `contributionPercent: 70`; confederationRules carry stance + schedules only — **no** `unAllowed`/`armyAllowed`/`armyLimit` keys (so defaults allow UN + army). No `unMembers` list in scenario. — [current-scenario-snapshot.json](file:///home/bagi/Desktop/ARMISKOP/research_notes/Balkan%201960%20istorijski%20ciljevi/current-scenario-snapshot.json); [balkan-1960.json](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1960.json); [scenarioApplyService.js applyScenarioUnMembers](file:///home/bagi/Desktop/ARMISKOP/backend/src/services/maps/scenarioApplyService.js)
- REQ-SW-672 documents historical stance timelines for all six republics (already present in snapshot schedules through 1991–92). — [REQ-SW-672](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)

### Inferences
- Authors can already time “when republics want to leave” via schedule desire bands (e.g. Slovenia/Croatia 1991 at 95%).
- Authors cannot time “95% contribution until 1965 then liberalize” or “army ban until 1971” without a new schedule type or mid-game scripted GM edits.
- Starting 95% + UN/army bans is **scenario-data-capable today** as static seed (set contribution + `unAllowed:false` + `armyAllowed:false`), but not year-phased liberalization.

### Gaps
- No `contributionSchedule` / `memberRulesSchedule` fields.
- No scenario hook to force federal KF itself to stay out of UN as ongoing policy (only seed via omitting from `unMembers`; AI/player can still seek UN later unless other rules block KF — member `unAllowed` only gates **republics**).

---

## Does form_state / protect_kin / independence / leaveForKinState support the Serbia→RS/RSK narrative?

### Takeaway
Partial support only for a **pre-existing** kin state leaving a host KF then unifying with Serbia. There is **no AI path** for Serbia to spawn RS/RSK inside Croatia/BiH; `form_state` is bias + completion check, and kin uprising is player-only (REQ-SW-649).

### Cited Findings
- `form_state` bias: adds `protectKinLean`, adds focus `cityIds` to capture set, mild favor of `hostStateId`; completes when named state exists. Comment in policy: diplomatic contact with host KF, without forcing war. — [nationalGoalPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/government/nationalGoalPolicy.js)
- `form_state` normalize **rejects** `formedStateName` if that state already exists on the map — so RS cannot be both a starting entity and Serbia’s `form_state` target. — [mapScenarioStateGoals.js](file:///home/bagi/Desktop/ARMISKOP/shared/game/mapScenarioStateGoals.js)
- 1997 pattern: Croatia has `form_state` Herceg Bosna in BiH (Mostar); Serbia has `unify_with` RS + `protect_kin` — RS already exists on map with `independence` + `unify_with` Serbia. — [balkan-1997.json](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1997.json); [REQ-SW-688](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- `leaveForKinState` (default on): AI **member** with desire above loyal band (`>15`) and `powerBias ≤ 0` declares independence when a **standalone** same-nationality state exists (then unify via normal REQ-SW-643 after exit). — [foreignConsentPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/government/foreignConsentPolicy.js); [REQ-SW-645](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- Unification (REQ-SW-643) forbids members/confederations: member must first become independent. Same titular nationality, relation ≥ +60, absorbed not in war. — [REQ-SW-643](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml); [unificationPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/diplomacy/unificationPolicy.js)
- Kin government / uprising (REQ-SW-649): sponsor founds exile government; uprising in cities with **>50%** sponsor nationality; **“AI ovu radnju ne pokrece”**. — [REQ-SW-649](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- Balkan 1960 map cities with Serb majority >50%: Beograd, Niš, Novi Sad, Kragujevac (all in NR Srbija) and **Banja Luka only** outside Serbia. No Knin/Vukovar/Krajina cities exist; Croatia’s four cities are Zagreb/Split/Osijek/Rijeka with Serb shares 5–16%. — [balkan-1960.json cities](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1960.json)

### Inferences
- Narrative chain that **works with current mechanics** (if RS/RSK already exist as members or states): RS `independence` / high desire → leave → war or peace → `unify_with` Serbia via `leaveForKinState` path (requires RS `powerBias ≤ 0`).
- Narrative chain that **does not work for AI**: Serbia with `form_state` “Republika Srpska” / “RSK” inside NR BiH / NR Hrvatska — bias only; no AI creator. Player could use national-support uprising only where city majority >50% Serb → essentially Banja Luka for RS; **RSK has no uprising foothold** on current city set.
- Serbia remaining inside FNRJ cannot use `leaveForKinState` to birth RS; kin exit requires the kin state to already be standalone and the **leaving entity** to be the member seeking exit.
- Serbia’s scheduled 1960–1990 stance stays strongly pro-KF (`powerBias` 30–45), so even if RS existed as a member, Serbia itself would not leave for kin.

### Gaps
- No AI planner action observed that creates a new state from `form_state` params.
- Map density gap: missing Krajina / eastern-Slavonia Serb-majority cities blocks RSK uprising even for a human player under REQ-SW-649 rules.
- `protect_kin` params unused at scenario normalize time.

---

## What happens when a republic declares independence and federal KF goes to war (civil war member join, military race)?

### Takeaway
Independence crisis can yield peaceful exit or war based on KF–member relation vs a shifted threshold; if war, only loyal pro-KF members auto-join the civil war, and KF runs a secession military race boost against high-desire members. Federal “preserve KF by force” is thus **stance- and relation-gated**, not an unconditional doctrine.

### Cited Findings
- AI independence response: war if relation < (`WAR_RELATION_THRESHOLD` −30 + `warThresholdShift`); else peaceful only if mandate has passage turns + split %; missing peaceful params → war. — [independencePolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/independencePolicy.js)
- Leverage (REQ-SW-671): weak separatist → KF more war-prone (`warThresholdShift` up to +20); strong separatist → more concessions / peace (`warThresholdShift` negative). — [memberLeveragePolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/memberLeveragePolicy.js); [REQ-SW-671](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- Civil war join (REQ-SW-694): members with `powerBias >= 1` and `independenceDesire < 60` join; others skip; rebel skipped. External war: desire ≥85 AI may declare independence; 60–84 skip; else join. — [confederationWarJoinPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/confederationWarJoinPolicy.js); [confederationMemberWarSyncService.js](file:///home/bagi/Desktop/ARMISKOP/backend/src/services/confederation/confederationMemberWarSyncService.js); [REQ-SW-694](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- Secession military race (REQ-SW-693): against members with desire ≥60, KF boosts military desire/force target when federal or federal+loyal points trail the separatist (factors 1.35–1.65). — [confederationSecessionMilitaryPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/confederationSecessionMilitaryPolicy.js); [REQ-SW-693](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- Snapshot schedules: by 1991 Serbia `powerBias: 30`, desire 25 → Serbia qualifies as loyal civil-war joiner; Montenegro similar; Slovenia/Croatia at desire 95 are themselves secession threats, not joiners. BiH 1991 desire 55 / bias −10 → skips civil join until 1992 desire 75. — [current-scenario-snapshot.json](file:///home/bagi/Desktop/ARMISKOP/research_notes/Balkan%201960%20istorijski%20ciljevi/current-scenario-snapshot.json)

### Inferences
- “Federal Yugoslavia preserves KF by force” works when (a) relation is bad enough or peaceful mandate params missing, and (b) Serbia/Montenegro remain pro-KF low-desire — which the existing schedules already encode.
- Strong Croatia/Slovenia with high desire may push KF toward **peaceful** settlement via leverage (strong separatist → negative war shift), which can under-represent early 1990s JNA wars unless relation is kept low or peaceful mandate params are withheld for AI KF.
- Military race activates from desire ≥60 even before declaration — useful for 1987–90 Croatia/Slovenia bands.

### Gaps
- No scenario flag for “KF always chooses war on secession” / federal non-recognition doctrine.
- No automatic multi-front war when several republics leave in sequence beyond per-crisis sync.
- No mechanic tying `status_quo` federal goal to harder war thresholds (goal bias does not feed `decideIndependenceResponse` directly).

---

## Gaps for scheduled unlocking of independence goals (1980/1987/1990); starting 95% contributions + army/UN bans; preventing republic UN entry; federal non-UN policy?

### Takeaway
Stance schedules already unlock *desire* by year; national *goals*, contribution %, and rights bans do not schedule. Static bans + high contribution can be seeded now; year-phased liberalization and federal UN doctrine need new mechanics or ongoing AI policy.

### Cited Findings
- Goal unlocking by year: not implemented (see Q1). Separatism timing today = `stanceSchedule` desire/bias only. — [memberStanceSchedulePolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/memberStanceSchedulePolicy.js)
- Contribution seed is static member field (currently 70% in Balkan 1960); no schedule. Rights demand can move contribution mid-game toward AI `desiredContributionPercent` mandate, but strong-KF members refuse cuts. — [rightsDemandPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/rightsDemandPolicy.js); [current-scenario-snapshot.json](file:///home/bagi/Desktop/ARMISKOP/research_notes/Balkan%201960%20istorijski%20ciljevi/current-scenario-snapshot.json)
- Republic UN entry prevention: set `unAllowed: false` in confederationRules (enforced on UN request). Balkan 1960 currently omits this → default allow. — [REQ-SW-611](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml); [balkan-1960.json](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1960.json)
- Army ban/limit: same static `armyAllowed`/`armyLimit`; omitted in Balkan 1960 → allow. Scenario armies must not violate limits at normalize. — [mapScenarioConfederation.js](file:///home/bagi/Desktop/ARMISKOP/shared/game/mapScenarioConfederation.js)
- Starting UN membership: `scenario.unMembers` admit list at apply; Balkan 1960 has none (`unMembers` absent → no seeded UN members). — [scenarioApplyService.js](file:///home/bagi/Desktop/ARMISKOP/backend/src/services/maps/scenarioApplyService.js)
- REQ-SW-646 notes Balkan 1997 uses `unMembers` selectively (BiH yes, entities no) — pattern exists for other maps. — [REQ-SW-646](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)

### Inferences
- **Data-only fixes available now:** raise contributions to 95%; set all (or early) republics `unAllowed:false`, `armyAllowed:false` or tight `armyLimit`; keep `unMembers` empty; rely on stanceSchedule for 1987/90/91 exits.
- **Still broken for history:** unlocking `independence`/`form_state` goals in 1980/87/90; scheduled drop of contribution/rights after reforms; federal doctrine to refuse UN and always fight secession; AI Serbia creating RS/RSK.

### Gaps
- No year-phased `stateGoals` schedule.
- No year-phased contribution/rights schedule.
- No persistent “KF cannot join UN” rule object (only initial absence from `unMembers`).
- No AI `form_state` / kin-uprising execution.

---

## Ethnic map / city compositions — what already supports kin wars and what is missing?

### Takeaway
Nationality catalog, titular states, and per-city live/birth compositions are fully supported and populated for Balkan 1960, but city geography is too coarse for Krajina/RSK and barely sufficient for RS (Banja Luka only).

### Cited Findings
- Scenario nationalities model: catalog + `stateNationalities` + per-city `nationalities` / `birthNationalities` shares summing to 100%. — [scenarioNationalities.js](file:///home/bagi/Desktop/ARMISKOP/shared/game/scenarioNationalities.js); [REQ-SW-644](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- FNRJ titular `yu` (Jugosloveni); republics titular slo/hr/mus/srb/cg/mak; REQ notes BiH Muslims and city percents are estimates vs 1961/1956 censuses. — [balkan-1960.json](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1960.json); [REQ-SW-644](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- Uprising threshold for sponsored kin: cities with **>50%** sponsor nationality. — [REQ-SW-649](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)
- Croatia city set: Zagreb, Split, Osijek, Rijeka — Serb max ~16% (Osijek). BiH: Sarajevo/Banja Luka/Mostar/Tuzla — only Banja Luka Serb majority (54%). — [balkan-1960.json](file:///home/bagi/Desktop/ARMISKOP/backend/src/presets/maps/balkan-1960.json)
- Ethnic diplomacy view exists (REQ-SW-647) and birth-share investment in foreign cities (REQ-SW-650) can raise natal shares over time but does not instantly create majority cities for uprising. — [REQ-SW-647](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml); [REQ-SW-650](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)

### Inferences
- Ethnic engine is ready for scenario authors; the blocker for Serbia→RSK is **map content** (missing cities / cells), not missing composition fields.
- Without new cities or a lower uprising threshold / cell-based majority rule, RSK cannot form via kin uprising even for players.

### Gaps
- No Knin / Petrinja / Vukovar / Trebinje-class cities on Balkan 1960 preset.
- No cell-level ethnicity for rural majority pockets without a city.

---

## Priority list of mechanic patches required before scenario data can feel historical

### Takeaway
Prioritize (1) year-scheduled national goals, (2) year-scheduled member contribution/rights, (3) AI-capable rebel/`form_state` creation for kin republics plus map cities for RSK footholds, then (4) harder federal UN/secession doctrines. Stance schedules and ethnic city fields are already usable scaffolding.

### Cited Findings
- Stance year phasing already implemented (REQ-SW-670/672). — [memberStanceSchedulePolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/confederation/memberStanceSchedulePolicy.js)
- Goals and rights lack schedules (see Q1–Q2). — [mapScenarioStateGoals.js](file:///home/bagi/Desktop/ARMISKOP/shared/game/mapScenarioStateGoals.js); [mapScenarioConfederation.js](file:///home/bagi/Desktop/ARMISKOP/shared/game/mapScenarioConfederation.js)
- Kin uprising is player-only (REQ-SW-649); form_state does not create states. — [REQ-SW-649](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml); [nationalGoalPolicy.js](file:///home/bagi/Desktop/ARMISKOP/shared/government/nationalGoalPolicy.js)
- Civil war join + military race exist for federal force preservation. — [REQ-SW-693](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml); [REQ-SW-694](file:///home/bagi/Desktop/ARMISKOP/Docs/requirements/software_requirements.yaml)

### Inferences
| Priority | Patch | Why | Unblocks |
| --- | --- | --- | --- |
| **P0** | **`stateGoalSchedule`** (or phased replace of `simulation_state_goals` by year): e.g. 1960 `status_quo`; 1987/1990 unlock `independence` / Serbia `form_state`+`protect_kin` | Authors cannot time national AI agendas; stance-only timing is incomplete | Yes — 1980/87/90 goal unlocks |
| **P0** | **`memberRulesSchedule` / contribution bands**: year ranges for `contributionPercent`, `unAllowed`, `armyAllowed`, `armyLimit` (mirror stanceSchedule step or hard swap) | 95% + army/UN bans cannot liberalize on historical reform years | Yes — centralism→decentralization |
| **P1** | **AI execution for `form_state` / kin rebel spawn**: e.g. allow AI to run national-support uprising or auto-form republic on host cells meeting nationality/city focus rules when `form_state` active | Serbia→RS/RSK (and Croatia→Herceg Bosna) otherwise never appear under AI | Yes — post-secession kin wars |
| **P1** | **Wire `protect_kin` params** (`focusStateId` / host) + optional war lean when kin uprising/war exists | Today protect_kin is nearly flavor | Partial |
| **P1** | **Map content**: add Serb-majority cities in Krajina / E. Slavonia (and denser BiH Serb towns) OR lower uprising threshold / allow multi-city composite majorities | RSK impossible under >50% city rule on current 4 Croatian cities | Yes — RSK foothold |
| **P2** | **Federal secession doctrine flag**: e.g. KF `alwaysWarOnSecession` / ignore peaceful leverage for listed years | Strong separatists currently push KF toward peace | Partial — JNA-style wars |
| **P2** | **Federal / KF UN policy**: persistent ban or AI bias against KF UN membership (beyond empty `unMembers`) | Non-aligned / federal non-UN posture not sticky | Partial |
| **P3 (data-only, no code)** | Seed Balkan 1960: `contributionPercent: 95`, `unAllowed: false`, `armyAllowed: false` (or low limits), keep `unMembers: []`, keep existing stanceSchedules | Improves 1960 start immediately | Immediate feel; not year-phased |

### Gaps
- Effort/complexity of each patch not measured here (mechanics inventory only).
- Whether designers prefer hard-swap schedules vs gradual step (like stance ±3/turn) is a product choice, not evidenced in code.

---

## Scenario-author cheat sheet (supported today vs needs patch)

### Takeaway
Use stance schedules + static rules/contributions now; do not rely on year-phased goals or AI rebel formation until patches land.

### Cited Findings
- Supported today without code changes: year-phased `powerBias`/`independenceDesire`; static contribution %; static UN/army bans; seed UN members list; soft goals at start; independence/war/civil join/military race; ethnic compositions; player kin uprising where majority >50%. — sources throughout above sections
- Needs patch: year-phased goals; year-phased contribution/rights; AI `form_state`/kin spawn; richer city set for RSK; sticky federal UN/secession doctrines. — sources throughout above sections

### Inferences
- Historical Balkan 1960 “feel” can be improved **tomorrow** with data-only P3 seeds + existing stanceSchedule.
- Full Serbia→RS/RSK after Croatian/BiH secession narrative is **blocked** until P1 AI spawn + map cities (or alternative spawn rules).

### Gaps
- Exact historical contribution percentages / army ceilings by year not specified in code — authors must supply those as scenario design inputs once schedules exist.
