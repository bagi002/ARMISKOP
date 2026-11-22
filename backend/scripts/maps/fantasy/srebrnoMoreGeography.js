// Ručno nacrtana geografija kontinenta oko Srebrnog mora (REQ-SW-628). Koordinate su normalizovane: x 0 (zapad) - 1 (istok),
// y 0 (sjever) - 1 (jug). Obala i unutrasnje more su poligoni; granice drzava nastaju od rucno postavljenih
// "jezgara" (tacka, tezina) uz blago talasanje, pa izgledaju kao crtane rukom, a ne kao prave linije.

// Obala kontinenta, u smjeru kazaljke na satu od sjeverozapada: fjordovi Snježne Krajine na sjeveru, poluostrvo
// Svjetlogorje na zapadu, Pješčara na jugu, stepa Širokopolja na istoku i Zlatni Zaliv na jugoistoku.
const COASTLINE = [
  [0.12, 0.30], [0.17, 0.22], [0.24, 0.20], [0.27, 0.13], [0.30, 0.06], [0.35, 0.03], [0.40, 0.06], [0.38, 0.12],
  [0.43, 0.11], [0.47, 0.16], [0.53, 0.14], [0.60, 0.16], [0.66, 0.12], [0.73, 0.15], [0.80, 0.19], [0.86, 0.23],
  [0.92, 0.27], [0.96, 0.35], [0.95, 0.45], [0.92, 0.52], [0.88, 0.56], [0.84, 0.58], [0.79, 0.60], [0.74, 0.63],
  [0.75, 0.67], [0.80, 0.68], [0.84, 0.67], [0.88, 0.70], [0.90, 0.77], [0.87, 0.84], [0.80, 0.90], [0.72, 0.94], [0.63, 0.95],
  [0.55, 0.92], [0.48, 0.94], [0.42, 0.89], [0.37, 0.85], [0.30, 0.86], [0.24, 0.81], [0.21, 0.74], [0.24, 0.68],
  [0.19, 0.65], [0.12, 0.66], [0.06, 0.62], [0.03, 0.55], [0.05, 0.48], [0.11, 0.46], [0.16, 0.43], [0.13, 0.38],
  [0.10, 0.34]
];

// Unutrasnje more "Srebrno more" u srcu Carstva.
const INNER_SEAS = [
  [[0.44, 0.42], [0.50, 0.39], [0.57, 0.41], [0.59, 0.47], [0.54, 0.53], [0.47, 0.52], [0.42, 0.47]]
];

// Jezgra teritorija: kljuc rasporeda -> [[x, y, tezina]]; veca tezina = sira oblast.
const TERRITORY_CORES = {
  s0m0: [[0.51, 0.62, 1.05], [0.58, 0.68, 1], [0.64, 0.55, 0.95]], // Kraljevina Zlatograd (kruna Carstva)
  s0m1: [[0.27, 0.50, 1], [0.31, 0.42, 0.95], [0.36, 0.55, 0.9]], // Kraljevina Primorje
  s0m2: [[0.42, 0.31, 1], [0.47, 0.35, 0.9], [0.37, 0.38, 0.9]], // Kraljevina Podgorje
  s0m3: [[0.33, 0.70, 1], [0.39, 0.79, 0.95], [0.29, 0.79, 0.9]], // Kraljevina Dubrava
  s1: [[0.33, 0.09, 1], [0.28, 0.20, 1.05], [0.19, 0.28, 1]], // Snježna Krajina
  s2: [[0.08, 0.55, 1.1], [0.15, 0.52, 1], [0.17, 0.61, 0.95]], // Teokratija Svjetlogorje
  s3: [[0.53, 0.21, 1], [0.62, 0.22, 1.05], [0.58, 0.31, 0.9]], // Kneževina Gvozdena Gora
  s4: [[0.81, 0.27, 1.05], [0.89, 0.37, 1.05], [0.78, 0.43, 0.95]], // Kaganat Širokopolje
  s5: [[0.85, 0.63, 0.95], [0.86, 0.75, 1], [0.76, 0.72, 0.85]], // Republika Zlatni Zaliv
  s6: [[0.60, 0.88, 1.05], [0.71, 0.86, 1], [0.49, 0.87, 0.95]] // Sultanat Pješčara
};

// Rijeke: ime i tacke (od izvora do usca); dio preko mora se odbacuje pri crtanju.
const RIVERS = [
  { name: 'Srebrna', points: [[0.57, 0.24], [0.56, 0.29], [0.53, 0.33], [0.52, 0.37], [0.51, 0.40]] },
  { name: 'Zlatica', points: [[0.52, 0.53], [0.53, 0.58], [0.55, 0.64], [0.54, 0.71], [0.56, 0.78], [0.53, 0.85], [0.50, 0.92], [0.49, 0.96]] },
  { name: 'Hladna', points: [[0.34, 0.12], [0.30, 0.17], [0.26, 0.22], [0.20, 0.26], [0.15, 0.30], [0.11, 0.32]] },
  { name: 'Vranja', points: [[0.38, 0.46], [0.33, 0.47], [0.28, 0.45], [0.22, 0.46], [0.17, 0.44], [0.13, 0.45]] },
  { name: 'Široka', points: [[0.72, 0.28], [0.77, 0.33], [0.83, 0.38], [0.89, 0.42], [0.94, 0.44], [0.98, 0.45]] },
  { name: 'Hrastova', points: [[0.42, 0.63], [0.39, 0.68], [0.35, 0.73], [0.30, 0.77], [0.25, 0.80], [0.21, 0.82]] },
  { name: 'Lučka', points: [[0.68, 0.47], [0.70, 0.52], [0.72, 0.57], [0.74, 0.62], [0.76, 0.66]] },
  { name: 'Kamena', points: [[0.64, 0.20], [0.67, 0.25], [0.69, 0.31], [0.72, 0.37], [0.74, 0.42]] },
  { name: 'Svetica', points: [[0.20, 0.57], [0.15, 0.58], [0.10, 0.59], [0.04, 0.58]] }
];

// Jezera: centar i velicina (u jedinicama mape, 0.4-3).
const LAKES = [
  { x: 0.64, y: 0.27, size: 1.6 }, // Gorsko jezero (Gvozdena Gora)
  { x: 0.30, y: 0.62, size: 1.2 }, // Tiho jezero (Primorje / Dubrava)
  { x: 0.66, y: 0.83, size: 0.8 }, // Oaza Pješčare
  { x: 0.31, y: 0.11, size: 1 } // Ledeno jezero (Snježna Krajina)
];

export { COASTLINE, INNER_SEAS, LAKES, RIVERS, TERRITORY_CORES };
