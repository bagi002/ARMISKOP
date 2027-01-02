import { placeKeyOf } from '../../../shared/education/workplace/workplaceModel.js';
import {
  describeEngineerPerks,
  resolveEngineerProgress,
  preferenceLabel,
  professionLabel,
  resolveFactoryEngineerEffects,
  resolveRemainingCareerTurns
} from '../../../shared/education/index.js';
import {
  describePerk,
  findPerk,
  resolveMinistryShort,
  resolvePerkProgress,
  resolvePostLabel
} from '../../../shared/government/index.js';

function parseCareer(value) {
  try {
    const parsed = JSON.parse(value ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseJobNote(value) {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function nullableNumber(value) {
  return value === null || value === undefined ? null : Number(value);
}

function mapEngineerRow(row) {
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    firstName: row.first_name,
    lastName: row.last_name,
    skill: row.skill,
    level: Number(row.level),
    xp: Number(row.xp),
    nationalityId: nullableNumber(row.nationality_id),
    homeStateId: Number(row.home_state_id),
    workStateId: Number(row.work_state_id),
    universityId: nullableNumber(row.university_id),
    universityName: row.university_name ?? '',
    factoryId: nullableNumber(row.factory_id),
    workplaceType: row.workplace_type ?? null,
    workplaceId: nullableNumber(row.workplace_id),
    profession: row.profession ?? null,
    preference: row.preference ?? null,
    jobNote: parseJobNote(row.job_note),
    graduatedTurn: Number(row.graduated_turn),
    joinedFactoryTurn: nullableNumber(row.joined_factory_turn),
    arrivedStateTurn: Number(row.arrived_state_turn),
    unemployedSince: nullableNumber(row.unemployed_since),
    migrations: Number(row.migrations ?? 0),
    career: parseCareer(row.career),
    workPerks: parseCareer(row.work_perks),
    perkReadyTurn: nullableNumber(row.perk_ready_turn),
    perkKey: row.perk_key ?? null,
    perkXp: Number(row.perk_xp ?? 0)
  };
}

function presentEngineerPerk(engineer) {
  const perk = findPerk(engineer.perkKey);
  return {
    perkLabel: perk?.label ?? null,
    perkMinistry: perk?.ministry ?? null,
    perkMinistryLabel: perk ? resolveMinistryShort(perk.ministry) : null,
    perkDescription: perk ? describePerk(perk.key) : '',
    ...resolvePerkProgress(engineer.perkXp)
  };
}

// Fabrika dobija spisak svojih inzenjera i efekte vestina (racionalizacija, produktivnost, razvoj, odrzavanje).
function attachFactoryEngineers(factories, engineerRows) {
  const byFactory = new Map();
  engineerRows.forEach((row) => {
    const factoryId = Number(row.factory_id);
    if (!byFactory.has(factoryId)) byFactory.set(factoryId, []);
    byFactory.get(factoryId).push({
      id: Number(row.id),
      firstName: row.first_name,
      lastName: row.last_name,
      skill: row.skill,
      level: Number(row.level),
      workPerks: parseCareer(row.work_perks)
    });
  });
  return factories.map((factory) => {
    const engineers = (byFactory.get(factory.id) ?? []).sort((left, right) => right.level - left.level || left.id - right.id);
    return { ...factory, engineers, engineerEffects: resolveFactoryEngineerEffects(engineers) };
  });
}

// context: { turnNumber, factoryById: Map, stateById: Map(id -> { name, color }), postByEngineerId?: Map(id -> post),
//   nationalityById?: Map(id -> { name, color }), confederationOf?: Map(memberStateId -> confederationId) }.
function presentEngineer(engineer, context) {
  const factory = engineer.factoryId === null
    ? context.workplaceByKey?.get(placeKeyOf(engineer)) ?? null
    : context.factoryById.get(engineer.factoryId) ?? null;
  const state = (id) => context.stateById.get(id) ?? { name: 'Nepoznata država', color: null };
  const center = engineer.workplaceType === 'science' ? context.centerById?.get(Number(engineer.workplaceId)) ?? null : null;
  const governmentPost = context.postByEngineerId?.get(engineer.id) ?? null;
  const scopeOf = (id) => context.confederationOf?.get(id) ?? id;
  const confederationId = context.confederationOf?.get(engineer.workStateId) ?? null;
  const diplomat = context.diplomatByEngineerId?.get(engineer.id) ?? null;
  const governmentStateId = governmentPost ? context.governmentStateByEngineerId?.get(engineer.id) ?? engineer.workStateId : null;
  const status = governmentPost ? 'government' : diplomat ? 'diplomat' : factory || center ? 'employed' : 'unemployed';
  // Vrsta mjesta na kojem inženjer sada radi (REQ-SW-1740); factoryName je ime fabrike ili razvojne kompanije.
  const workplaceKind = status !== 'employed' ? status : center ? 'science' : engineer.factoryId === null ? 'development' : 'factory';
  return {
    ...engineer,
    workplaceKind,
    ...presentEngineerPerk(engineer),
    perkDossier: describeEngineerPerks(engineer, status, context.turnNumber),
    professionLabel: professionLabel(engineer.profession),
    preferenceLabel: preferenceLabel(engineer.preference),
    fullName: `${engineer.firstName} ${engineer.lastName}`,
    status,
    embassyHostStateId: diplomat?.hostStateId ?? null,
    embassyHostStateName: diplomat ? state(diplomat.hostStateId).name : null,
    governmentPost,
    governmentPostLabel: governmentPost ? resolvePostLabel(governmentPost) : null,
    governmentStateId,
    governmentStateName: governmentStateId === null ? null : state(governmentStateId).name,
    isEmigrant: scopeOf(engineer.workStateId) !== scopeOf(engineer.homeStateId),
    nationalityName: context.nationalityById?.get(engineer.nationalityId)?.name ?? 'Nepoznata nacionalnost',
    nationalityColor: context.nationalityById?.get(engineer.nationalityId)?.color ?? null,
    homeStateName: state(engineer.homeStateId).name,
    workStateName: state(engineer.workStateId).name,
    workStateColor: state(engineer.workStateId).color,
    confederationId,
    confederationName: confederationId === null ? null : state(confederationId).name,
    confederationColor: confederationId === null ? null : state(confederationId).color,
    factoryName: factory?.name ?? null,
    factoryLevel: factory?.level ?? null,
    centerId: center?.id ?? null,
    centerName: center?.name ?? null,
    centerLevel: center?.level ?? null,
    cityId: factory?.cityId ?? center?.cityId ?? null,
    cityName: factory?.cityName ?? center?.cityName ?? null,
    remainingTurns: resolveRemainingCareerTurns(engineer.graduatedTurn, context.turnNumber),
    ...resolveEngineerProgress(engineer.xp)
  };
}

export { attachFactoryEngineers, mapEngineerRow, parseCareer, presentEngineer, presentEngineerPerk };
