// Naučni centar uz univerzitet (REQ-SW-1611): gradnja, ulaganje, pad, mjesta, oprema i poeni istraživača.
import { resolveFactoryLevel, resolveFactoryLevelThreshold } from '../economy/factoryPolicy.js';
import { TECHNOLOGY_DECAY_RATE, resolveTechnologyThreshold } from './technologyPolicy.js';

const SCIENCE_CENTER_BUILD_COST = 80000;
const SCIENCE_CENTER_XP_POINT_COST = 400;
const SCIENCE_CENTER_XP_DECAY_RATE = 0.015;
const SCIENCE_CENTER_PLACES_PER_LEVEL = 3;
const SCIENCE_EQUIPMENT_PER_RESEARCHER = 300;
const RESEARCH_LEVEL_EXPONENT = 0.75;

// Nivo centra koji radi: nikad viši od nivoa univerziteta, ni kad univerzitet poslije padne.
function resolveScienceCenterLevel(xp, universityLevel = Infinity) {
  return Math.min(resolveFactoryLevel(xp), Math.max(1, Math.floor(Number(universityLevel) || 1)));
}

function resolveScienceCenterPlaces(level) {
  return SCIENCE_CENTER_PLACES_PER_LEVEL * Math.max(0, Math.floor(Number(level) || 0));
}

// Koliko se još XP-a smije uložiti: do posljednjeg poena nivoa univerziteta.
function resolveScienceCenterXpRoom(xp, universityLevel) {
  const limit = Math.ceil(resolveFactoryLevelThreshold(Math.max(1, Math.floor(universityLevel) || 1) + 1)) - 1;
  return Math.max(0, Math.floor(limit - Math.max(0, Number(xp) || 0)));
}

function resolveScienceCenterInvestmentCost(points) {
  return Math.max(0, Number(points) || 0) * SCIENCE_CENTER_XP_POINT_COST;
}

// decayFactor: energetika usporava pad (REQ-SW-1696).
function decayScienceCenterXp(xp, decayFactor = 1) {
  return Math.max(0, Number(xp) || 0) * (1 - SCIENCE_CENTER_XP_DECAY_RATE * decayFactor);
}

function resolveScienceEquipmentCost(researchers) {
  return SCIENCE_EQUIPMENT_PER_RESEARCHER * Math.max(0, Math.floor(Number(researchers) || 0));
}

// Poeni istraživanja jednog inženjera po potezu; fit je 1 u struci, a van struke manji (model radnog mjesta).
function resolveResearchPoints(engineerLevel, fit = 1) {
  return Math.max(1, Math.floor(Number(engineerLevel) || 1)) ** RESEARCH_LEVEL_EXPONENT * Math.max(0, fit);
}

// Koliko istraživača datog nivoa, u struci, samo čuva nivo grane.
function resolveResearchersToKeep(level, population, engineerLevel = 6) {
  if (!(level > 0)) return 0;
  return Math.ceil((resolveTechnologyThreshold(level, population) * TECHNOLOGY_DECAY_RATE) / resolveResearchPoints(engineerLevel));
}

function resolveScienceCenterProgress(xp, universityLevel, decayFactor = 1) {
  const points = Math.max(0, Number(xp) || 0);
  const level = resolveScienceCenterLevel(points, universityLevel);
  const ownLevel = resolveFactoryLevel(points);
  const levelXp = resolveFactoryLevelThreshold(ownLevel);
  const nextLevelXp = resolveFactoryLevelThreshold(ownLevel + 1);
  const atUniversityLevel = ownLevel >= Math.floor(universityLevel);
  return {
    level,
    xp: points,
    xpIntoLevel: points - levelXp,
    xpForNextLevel: nextLevelXp - levelXp,
    xpToNextLevel: Math.ceil(nextLevelXp - points),
    progressPercent: ((points - levelXp) / (nextLevelXp - levelXp)) * 100,
    xpDecay: points * SCIENCE_CENTER_XP_DECAY_RATE * decayFactor,
    xpRoom: resolveScienceCenterXpRoom(points, universityLevel),
    atUniversityLevel,
    dropsNextTurn: ownLevel > 1 && decayScienceCenterXp(points, decayFactor) < levelXp
  };
}

export {
  RESEARCH_LEVEL_EXPONENT,
  SCIENCE_CENTER_BUILD_COST,
  SCIENCE_CENTER_PLACES_PER_LEVEL,
  SCIENCE_CENTER_XP_DECAY_RATE,
  SCIENCE_CENTER_XP_POINT_COST,
  SCIENCE_EQUIPMENT_PER_RESEARCHER,
  decayScienceCenterXp,
  resolveResearchPoints,
  resolveResearchersToKeep,
  resolveScienceCenterInvestmentCost,
  resolveScienceCenterLevel,
  resolveScienceCenterPlaces,
  resolveScienceCenterProgress,
  resolveScienceCenterXpRoom,
  resolveScienceEquipmentCost
};
