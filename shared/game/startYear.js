// Pocetna godina partije (REQ-SW-595): godina je kalendar igre (vrijeme se racuna relativno), pa mape
// mogu poceti i u davnoj proslosti (npr. fantasy svjetovi); gornja granica ostaje 2500.
const START_YEAR_MIN = 1;
const START_YEAR_MAX = 2500;
const START_YEAR_MESSAGE = `Početna godina mora biti cijeli broj između ${START_YEAR_MIN} i ${START_YEAR_MAX}.`;

function isValidStartYear(value) {
  return Number.isInteger(value) && value >= START_YEAR_MIN && value <= START_YEAR_MAX;
}

export { START_YEAR_MAX, START_YEAR_MESSAGE, START_YEAR_MIN, isValidStartYear };
