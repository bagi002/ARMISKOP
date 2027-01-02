import { OFFER_KIND_LABELS, isTreatyKind } from './treatyPolicy.js';
import { describeForeignAutonomy, nextForeignAutonomy, foreignAutonomyAllows } from '../confederation/foreignAutonomyPolicy.js';

// Ko smije sklapati sporazume sa kim (REQ-SW-908 / REQ-SW-910, Issue #393).
// standing: { stateId, name, notYetEmerged, patronIds: number[], patronName, confederationId,
//   confederationName, foreignAutonomy }. notYetEmerged = vlada bez teritorije koja je nikad nije imala.
// patronIds = maticna drzava (osnivac vlade) i njena KF kada je maticna clanica konfederacije.
const RESTRICTED_OFFER_KINDS = Object.freeze(['non_aggression', 'passage', 'alliance', 'trade', 'ultimatum']);

function exileDenial(self, other) {
  if (!self?.notYetEmerged) return null;
  if (self.patronIds?.includes(Number(other?.stateId))) return null;
  const patron = self.patronName ? `sa matičnom državom ${self.patronName}` : 'sa matičnom državom (nema je)';
  return `${self.name} još nije stupila na scenu (vlada bez teritorije): sporazume sklapa samo ${patron}.`;
}

// Clanica i njena konfederacija (u bilo kom redu), REQ-SW-1540.
function isConfederationPair(left, right) {
  const isMemberOf = (member, confederation) => Boolean(member?.confederationId)
    && Number(member.confederationId) === Number(confederation?.stateId);
  return isMemberOf(left, right) || isMemberOf(right, left);
}

// Njihov odnos uredjuju prava i obaveze u konfederaciji, pa medjudrzavni sporazum nema smisla (Issue #1169).
function confederationDenial(kind, from, to) {
  if (!isTreatyKind(kind) || !isConfederationPair(from, to)) return null;
  const [member, confederation] = Number(from.confederationId) === Number(to.stateId) ? [from, to] : [to, from];
  return `${member.name} je članica konfederacije ${confederation.name}: njihov odnos uređuju prava i obaveze u konfederaciji, a ne sporazumi.`;
}

function sameConfederation(self, other) {
  const otherId = Number(other?.stateId);
  return otherId === Number(self.confederationId)
    || (other?.confederationId !== null && other?.confederationId !== undefined
      && Number(other.confederationId) === Number(self.confederationId));
}

function autonomyDenial(self, other, kind) {
  if (!self?.confederationId || sameConfederation(self, other)) return null;
  if (foreignAutonomyAllows(self.foreignAutonomy, kind)) return null;
  const level = describeForeignAutonomy(self.foreignAutonomy).label.toLowerCase();
  return `${self.confederationName ?? 'Konfederacija'} ne dozvoljava republici ${self.name} da sama `
    + `${kind === 'ultimatum' ? 'šalje ultimatum' : `sklopi: ${OFFER_KIND_LABELS[kind] ?? kind}`} državi van konfederacije `
    + `(autonomija u spoljnim poslovima: ${level}).`;
}

// Razlog zabrane ponude ili null. Ultimatum ogranicava samo posiljaoca; sporazum obje strane.
function resolveOfferDenial(kind, from, to) {
  if (!RESTRICTED_OFFER_KINDS.includes(kind) || !from || !to) return null;
  const internal = confederationDenial(kind, from, to);
  if (internal) return internal;
  const sender = exileDenial(from, to) ?? autonomyDenial(from, to, kind);
  if (sender || kind === 'ultimatum') return sender;
  return exileDenial(to, from) ?? autonomyDenial(to, from, kind);
}

// Kratak opis ogranicenja drzave za karticu Odnosi; null kada ih nema.
function describeDiplomacyStanding(standing) {
  if (!standing) return null;
  if (standing.notYetEmerged) {
    return `Vlada bez teritorije (još nije stupila na scenu): sporazume sklapa samo sa matičnom državom${standing.patronName ? ` ${standing.patronName}` : ''}.`;
  }
  if (standing.confederationId) {
    return `${standing.confederationName ?? 'Konfederacija'} odobrava autonomiju u spoljnim poslovima: `
      + `${describeForeignAutonomy(standing.foreignAutonomy).label}. Sporazumi sa drugim članicama su uvijek dozvoljeni, a odnos sa konfederacijom uređuju prava i obaveze.`
      + (nextForeignAutonomy(standing.foreignAutonomy) ? ' Viši nivo republika traži u predlogu uslova konfederaciji.' : '');
  }
  return null;
}

export { RESTRICTED_OFFER_KINDS, describeDiplomacyStanding, isConfederationPair, resolveOfferDenial };
