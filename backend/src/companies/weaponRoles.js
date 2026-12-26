// Uloga modela (REQ-SW-1489): odnos napada, odbrane i zdravlja oko istog nivoa. Zbir pomaka je nula, pa ukupna
// snaga i dalje zavisi od znanja firme. line povezuje uloge koje se prirodno nasljedjuju (srednji pa glavni borbeni tenk).
function role(label, line, attack, defense, health) {
  return Object.freeze({ label, line, bias: Object.freeze({ attack, defense, health }) });
}

const WEAPON_ROLES = Object.freeze({
  small_arms: {
    rifle: role('Bojna puška', 'rifle', 0.1, -0.05, -0.05),
    assault: role('Jurišna puška', 'rifle', 0, 0, 0),
    carbine: role('Karabin', 'rifle', -0.1, 0.1, 0)
  },
  tanks: {
    light: role('Laki', 'light', 0.15, -0.1, -0.05),
    medium: role('Srednji', 'battle', 0, 0, 0),
    heavy: role('Probojni', 'heavy', -0.1, 0.1, 0),
    main_battle: role('Glavni borbeni', 'battle', 0.05, 0, -0.05)
  },
  armored_vehicles: {
    recon: role('Izviđačko', 'recon', 0.1, -0.1, 0),
    protected: role('Zaštićeno od mina', 'recon', -0.15, 0.15, 0),
    carrier: role('Oklopni transporter', 'infantry', -0.15, 0, 0.15),
    infantry_fighting: role('Borbeno vozilo pješadije', 'infantry', 0.15, -0.05, -0.1)
  },
  artillery: {
    towed: role('Vučna', 'barrel', 0.05, -0.1, 0.05),
    self_propelled: role('Samohodna', 'barrel', -0.05, 0.1, -0.05),
    rocket: role('Raketna', 'rocket', 0.15, -0.1, -0.05)
  },
  pvo: {
    aa_gun: role('Protivavionski top', 'close', 0.1, -0.15, 0.05),
    short_range: role('Kratkog dometa', 'close', 0.05, 0, -0.05),
    medium_range: role('Srednjeg dometa', 'area', 0, 0.05, -0.05),
    long_range: role('Velikog dometa', 'area', 0, 0.15, -0.15)
  },
  helicopters: {
    attack: role('Jurišni', 'attack', 0.15, 0, -0.15),
    transport: role('Transportni', 'lift', -0.15, 0, 0.15),
    utility: role('Višenamjenski', 'lift', 0, 0, 0),
    scout: role('Izviđački', 'attack', -0.05, 0.1, -0.05)
  },
  aircraft: {
    fighter: role('Lovac', 'air', 0, 0.1, -0.1),
    interceptor: role('Presretač', 'air', -0.05, 0.15, -0.1),
    multirole: role('Višenamjenski', 'air', 0, 0, 0),
    strike: role('Jurišni', 'ground', 0.1, -0.15, 0.05),
    light_strike: role('Laki jurišni', 'ground', 0.05, -0.1, 0.05),
    bomber: role('Bombarder', 'ground', 0.15, -0.15, 0)
  }
});

// Porodica bez stvarnog imena (projekat firme) dobija najopstiju ulogu kategorije.
const DEFAULT_ROLES = Object.freeze({
  small_arms: 'assault', tanks: 'main_battle', armored_vehicles: 'infantry_fighting', artillery: 'self_propelled',
  pvo: 'medium_range', helicopters: 'utility', aircraft: 'multirole'
});
const NO_BIAS = Object.freeze({ attack: 0, defense: 0, health: 0 });

function findRole(category, key) {
  return WEAPON_ROLES[category]?.[key] ?? null;
}

function resolveRoleBias(category, key) {
  return findRole(category, key)?.bias ?? NO_BIAS;
}

function resolveRoleLabel(category, key) {
  return findRole(category, key)?.label ?? null;
}

function sharesRoleLine(category, left, right) {
  return findRole(category, left)?.line === findRole(category, right)?.line;
}

// Uloga kojoj odgovara profil modela ciljanog na uslove tendera: istice istu osobinu.
function matchesMix(category, key, mix) {
  const bias = resolveRoleBias(category, key);
  if (mix === 'balanced') return Object.values(bias).every((value) => Math.abs(value) <= 0.05);
  return Object.entries(bias).every(([stat, value]) => stat === mix ? value > 0 : value < bias[mix]);
}

export { DEFAULT_ROLES, WEAPON_ROLES, matchesMix, resolveRoleBias, resolveRoleLabel, sharesRoleLine };
