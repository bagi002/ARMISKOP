// Autonomija republike u spoljnim poslovima (REQ-SW-909, Issue #393).
// KF odobrava clanici nivo: none (bez samostalne spoljne politike), limited (samo trgovinski sporazum
// i pakt o nenapadanju) ili full (svi sporazumi i ultimatumi). Sporazumi sa sopstvenom KF i drugim
// clanicama iste KF su uvijek dozvoljeni; ogranicenje vazi prema drzavama van konfederacije.
const FOREIGN_AUTONOMY = Object.freeze({ NONE: 'none', LIMITED: 'limited', FULL: 'full' });
const FOREIGN_AUTONOMY_ORDER = Object.freeze([FOREIGN_AUTONOMY.NONE, FOREIGN_AUTONOMY.LIMITED, FOREIGN_AUTONOMY.FULL]);
// Podrazumijevani nivo koji KF (i AI KF) daje clanici, i za postojece clanstvo zive partije.
const DEFAULT_FOREIGN_AUTONOMY = FOREIGN_AUTONOMY.LIMITED;

const FOREIGN_AUTONOMY_LABELS = Object.freeze({
  none: { label: 'Bez samostalne spoljne politike', short: 'spoljne poslove vodi KF', tone: 'red' },
  limited: { label: 'Ogranicena (trgovina i nenapadanje)', short: 'spoljni poslovi: trgovina i nenapadanje', tone: 'gold' },
  full: { label: 'Puna autonomija', short: 'puna spoljna autonomija', tone: 'green' }
});

// Vrste ponuda koje clanica smije sama sklopiti/poslati drzavi van KF.
const FOREIGN_AUTONOMY_KINDS = Object.freeze({
  none: Object.freeze([]),
  limited: Object.freeze(['trade', 'non_aggression']),
  full: Object.freeze(['trade', 'non_aggression', 'passage', 'alliance', 'ultimatum'])
});

function isForeignAutonomy(value) {
  return FOREIGN_AUTONOMY_ORDER.includes(value);
}

function normalizeForeignAutonomy(value) {
  if (value === undefined || value === null || value === '') return { autonomy: undefined };
  if (!isForeignAutonomy(value)) return { error: 'Autonomija u spoljnim poslovima je none, limited ili full.' };
  return { autonomy: value };
}

function resolveForeignAutonomy(rules) {
  return isForeignAutonomy(rules?.foreignAutonomy) ? rules.foreignAutonomy : DEFAULT_FOREIGN_AUTONOMY;
}

function describeForeignAutonomy(value) {
  return FOREIGN_AUTONOMY_LABELS[isForeignAutonomy(value) ? value : DEFAULT_FOREIGN_AUTONOMY];
}

function foreignAutonomyAllows(value, kind) {
  return FOREIGN_AUTONOMY_KINDS[resolveForeignAutonomy({ foreignAutonomy: value })].includes(kind);
}

export {
  DEFAULT_FOREIGN_AUTONOMY,
  FOREIGN_AUTONOMY,
  FOREIGN_AUTONOMY_KINDS,
  FOREIGN_AUTONOMY_LABELS,
  FOREIGN_AUTONOMY_ORDER,
  describeForeignAutonomy,
  foreignAutonomyAllows,
  isForeignAutonomy,
  normalizeForeignAutonomy,
  resolveForeignAutonomy
};
