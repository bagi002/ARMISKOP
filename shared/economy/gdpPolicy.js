// BDP po stanovniku: bruto prihod drzave u jednom potezu podeljen brojem stanovnika drzave.
// Drzava bez stanovnika ili bez poznatog prihoda nema vrednost (null).
function resolveGdpPerCapita(turnIncome, population) {
  if (turnIncome === null || turnIncome === undefined) return null;
  const income = Number(turnIncome);
  const people = Number(population);
  if (!Number.isFinite(income) || !Number.isFinite(people) || people <= 0) return null;
  return income / people;
}

export { resolveGdpPerCapita };
