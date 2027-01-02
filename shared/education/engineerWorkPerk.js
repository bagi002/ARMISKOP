// Ima li inženjer izabran perk; zaseban modul da formule vještina i katalog ne zavise jedni od drugih.
const hasWorkPerk = (engineer, key) => Boolean(engineer?.workPerks?.some((entry) => entry.key === key));

export { hasWorkPerk };
