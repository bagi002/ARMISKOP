import { GRANT_FULL_SHARE, resolveGrantRelationDelta } from '../../diplomacy/relationPolicy.js';
import { offerFromProjects } from './offerCurve.js';
import { assessThreats } from './neighborThreat.js';
import { VALUE_RATES, resolveDiscount } from './valueRates.js';

// Ponuda ministra spoljnih poslova (REQ-SW-1525): bolji odnos sa opasnim susjedom smanjuje isti rizik kao i vojska,
// često jeftinije. Novac ide onome sa kim najviše smanjuje opasnost, a ne onome sa najlošijim odnosom.
const RELATION_FADE = 0.05; // dobar utisak od pomoći traje oko 20 poteza
const PACT_RELATION = 20;
const PACT_TENSION = 25;
const RELATION_TENSION = 0.35;
const AID_STEPS = Object.freeze([0.25, 0.5, 1]);

const pactChance = (relation) => 1 / (1 + Math.exp((PACT_RELATION - relation) / 5));

// Bolji odnos pomaže dvaput: sam po sebi i tako što pakt o nenapadanju postaje dostižan.
function easeNeighbor(entry, delta) {
  const calmer = RELATION_TENSION * Math.max(0, Math.min(delta, -entry.relation));
  const pact = entry.pact ? 0 : PACT_TENSION * (pactChance(entry.relation + delta) - pactChance(entry.relation));
  return { ...entry, relation: entry.relation + delta, baseTension: entry.baseTension - calmer - pact };
}

// EUR sadašnje vrijednosti za odnos bolji za delta sa jednim susjedom.
function reliefValue(env, target, delta, income) {
  const own = env.own + env.allied;
  const before = assessThreats(env.neighbors, own).risk;
  const after = assessThreats(env.neighbors.map((entry) => (entry === target ? easeNeighbor(entry, delta) : entry)), own).risk;
  return (Math.max(0, before - after) * (income / VALUE_RATES.patience)) / (RELATION_FADE + resolveDiscount());
}

function aidProjects(env, target, income) {
  let paid = 0;
  let worth = 0;
  return AID_STEPS.map((part) => {
    const amount = target.budget * GRANT_FULL_SHARE * part;
    const value = reliefValue(env, target, resolveGrantRelationDelta(amount, target.budget), income);
    const project = { cost: amount - paid, value: Math.max(0, value - worth), what: `pomoć: ${target.name}`, targetId: target.id };
    paid = amount;
    worth = Math.max(worth, value);
    return project;
  });
}

// goals: [{ cost, value, what }] spoljnih nacionalnih ciljeva (npr. vlada u egzilu koju država podržava).
function planForeignOffer({ env, income, budget, aidAllowed = true, goals = [] }) {
  const targets = aidAllowed ? env.neighbors.filter((entry) => !entry.enemy && entry.budget > 0) : [];
  return offerFromProjects([...targets.flatMap((target) => aidProjects(env, target, income)), ...goals], budget);
}

// Kome i koliko pomoći nosi odobreni iznos: [{ targetId, amount }], prvo ono što najviše vrijedi.
function resolveAid(offer, approved) {
  const aid = new Map();
  offer.steps.forEach((step, index) => {
    const paid = Math.min(step.cost, approved - offer.spend[index]);
    if (step.targetId !== undefined && paid > 0) aid.set(step.targetId, (aid.get(step.targetId) ?? 0) + paid);
  });
  return [...aid].map(([targetId, amount]) => ({ targetId, amount: Math.round(amount) })).filter((entry) => entry.amount >= 1);
}

export { planForeignOffer, reliefValue, resolveAid };
