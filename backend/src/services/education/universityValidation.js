import {
  ENGINEER_SKILL_KEYS,
  UNIVERSITY_GENERAL_PROFILE,
  UNIVERSITY_SKILL_WEIGHT_MAX,
  defaultSkillWeights,
  isEngineerSkill
} from '../../../../shared/education/index.js';
import { validationError } from '../warErrors.js';
import { ensureObjectPayload } from '../simulationWarValidation.js';

const MAX_UNIVERSITY_NAME_LENGTH = 80;

function normalizeUniversityName(value, fallbackName = '') {
  const name = String(value ?? '').trim();
  if (name.length > MAX_UNIVERSITY_NAME_LENGTH) {
    throw validationError(`Ime univerziteta moze imati najvise ${MAX_UNIVERSITY_NAME_LENGTH} karaktera.`, 'university_name_too_long');
  }
  return name || fallbackName;
}

function normalizeProfileValue(value) {
  const profile = String(value ?? UNIVERSITY_GENERAL_PROFILE).trim();
  if (profile !== UNIVERSITY_GENERAL_PROFILE && !isEngineerSkill(profile)) {
    throw validationError('Nepoznat profil univerziteta.', 'invalid_university_profile');
  }
  return profile;
}

// Tezine usmerenja: ceo broj 0-10 za svaku vestinu, bar jedna veca od nule (REQ-SW-260).
function normalizeSkillWeightsValue(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw validationError('Usmerenje mora imati tezinu za svaku vestinu.', 'invalid_university_weights');
  }
  const unknown = Object.keys(value).find((key) => !isEngineerSkill(key));
  if (unknown) throw validationError(`Nepoznata vestina u usmerenju: ${unknown}.`, 'invalid_university_weights');
  const weights = Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => {
    const weight = Number(value[key] ?? 0);
    if (!Number.isInteger(weight) || weight < 0 || weight > UNIVERSITY_SKILL_WEIGHT_MAX) {
      throw validationError(`Tezina vestine mora biti ceo broj od 0 do ${UNIVERSITY_SKILL_WEIGHT_MAX}.`, 'invalid_university_weights');
    }
    return [key, weight];
  }));
  if (!Object.values(weights).some((weight) => weight > 0)) {
    throw validationError('Bar jedna vestina mora imati tezinu vecu od nule.', 'university_weights_empty');
  }
  return weights;
}

// Tezine imaju prednost; profil je precica (opsti 5/5/5/5, usmeren 9/3/3/3).
function resolveRequestedWeights(body, currentWeights) {
  if (body.skillWeights !== undefined) return normalizeSkillWeightsValue(body.skillWeights);
  if (body.profile !== undefined) return defaultSkillWeights(normalizeProfileValue(body.profile));
  return currentWeights;
}

function normalizeUniversityBuild(payload, fallbackName) {
  const body = payload && typeof payload === 'object' ? payload : {};
  return {
    name: normalizeUniversityName(body.name, fallbackName),
    skillWeights: resolveRequestedWeights(body, defaultSkillWeights(UNIVERSITY_GENERAL_PROFILE))
  };
}

// Izmena imena i/ili usmerenja u bilo kom trenutku; izostavljeno polje zadrzava trenutnu vrednost.
function normalizeUniversityUpdate(payload, university) {
  const body = ensureObjectPayload(payload);
  const name = body.name === undefined ? university.name : normalizeUniversityName(body.name);
  if (name === '') throw validationError('Ime univerziteta je obavezno.', 'university_name_required');
  return { name, skillWeights: resolveRequestedWeights(body, university.skillWeights) };
}

function normalizeUniversityXpPoints(payload, maxPoints) {
  const points = Number(ensureObjectPayload(payload).points);
  if (!Number.isInteger(points) || points < 1) {
    throw validationError('Broj XP poena univerziteta mora biti pozitivan ceo broj.', 'invalid_university_points');
  }
  if (points > maxPoints) {
    throw validationError(`Jednim ulaganjem univerzitet moze dobiti najvise ${maxPoints} XP poena.`, 'university_points_out_of_range');
  }
  return points;
}

export { normalizeUniversityBuild, normalizeUniversityUpdate, normalizeUniversityXpPoints };
