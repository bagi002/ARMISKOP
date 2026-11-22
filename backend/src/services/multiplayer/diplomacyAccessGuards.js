import { findOffer } from '../../repositories/diplomacy/treatyOfferRepository.js';
import { findTreaty } from '../../repositories/diplomacy/treatyRepository.js';
import { findUnification } from '../../repositories/unification/unificationRepository.js';
import { findStatePlayer } from '../../repositories/simulationOwnershipRepository.js';

// Diplomatija za vlasnika drzave (REQ-SW-576): posiljalac ponude, primalac ponude i strana sporazuma moraju biti moji.
const NOT_OWNER = 'Ovim upravlja drugi igrac.';
const NOT_FOUND_OFFER = 'Ponuda nije pronadjena.';

async function ownsStateId(ctx, stateId) {
  return Number.isInteger(stateId) && stateId > 0 && (await findStatePlayer(ctx.simulationId, stateId)) === ctx.playerId;
}

// side: 'to' (prihvatanje i odbijanje) ili 'from' (povlacenje).
function paramOffer(side) {
  return async (ctx) => {
    const offer = await findOffer(ctx.simulationId, Number(ctx.params.offerId));
    if (!offer) return NOT_FOUND_OFFER;
    const stateId = side === 'from' ? offer.fromStateId : offer.toStateId;
    if (await ownsStateId(ctx, Number(stateId))) return null;
    return side === 'from' ? 'Ponudu povlaci samo drzava koja ju je poslala.' : 'Na ponudu odgovara samo drzava kojoj je upucena.';
  };
}

// Raskid najavljuje strana saveza; bez stateId u tijelu servis uzima prvu stranu, pa mora biti i ona moja.
async function paramTreaty(ctx) {
  const treaty = await findTreaty(ctx.simulationId, Number(ctx.params.treatyId));
  if (!treaty) return 'Sporazum nije pronadjen.';
  const byStateId = Number(ctx.body?.stateId ?? treaty.stateAId);
  if (![treaty.stateAId, treaty.stateBId].includes(byStateId)) return 'Raskid najavljuje strana sporazuma.';
  return (await ownsStateId(ctx, byStateId)) ? null : NOT_OWNER;
}

// Ujedinjenje (REQ-SW-643): prihvata i odbija drzava koja se pripaja, povlaci domacin.
function paramUnification(side) {
  return async (ctx) => {
    const offer = await findUnification(ctx.simulationId, Number(ctx.params.unificationId));
    if (!offer) return NOT_FOUND_OFFER;
    const stateId = side === 'from' ? offer.hostStateId : offer.absorbedStateId;
    return (await ownsStateId(ctx, stateId)) ? null : NOT_OWNER;
  };
}

export { paramOffer, paramTreaty, paramUnification };
