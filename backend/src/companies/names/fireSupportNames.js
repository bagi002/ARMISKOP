// Stvarne oznake artiljerije i PVO po stilu, od starijih ka novijim (plan Dodatak C).
const ARTILLERY_NAMES = Object.freeze({
  eastern: [
    { root: 'M-56', versions: ['M-56', 'M-56A1'] },
    'D-20',
    { root: 'D-30', versions: ['D-30', 'D-30A'] },
    { root: 'M-46', versions: ['M-46', 'M-46S'] },
    { root: 'M-63 Plamen', versions: ['M-63 Plamen', 'M-94 Plamen-S'] },
    { root: '2S1 Gvozdika', versions: ['2S1 Gvozdika', '2S1M Gvozdika'] },
    { root: '2S3 Akacija', versions: ['2S3 Akacija', '2S3M Akacija'] },
    { root: 'BM-21 Grad', versions: ['BM-21 Grad', 'BM-21M Grad'] },
    { root: 'M-77 Oganj', versions: ['M-77 Oganj', 'M-17 Oganj'] },
    '2S5 Giacint',
    { root: '2S7 Pion', versions: ['2S7 Pion', '2S7M Malka'] },
    { root: '2S19 Msta', versions: ['2S19 Msta', '2S19M1 Msta', '2S19M2 Msta'] },
    'BM-27 Uragan',
    { root: 'M-87 Orkan', versions: ['M-87 Orkan', 'Orkan II'] },
    'BM-30 Smerch',
    { root: 'Nora B-52', versions: ['Nora B-52 K0', 'Nora B-52 K1', 'Nora B-52 M21'] },
    '2S35 Koalitsiya'
  ],
  western: [
    { root: 'M101', versions: ['M101', 'M101A1'] },
    { root: 'M114', versions: ['M114', 'M114A1'] },
    'M102',
    { root: 'M109', versions: ['M109', 'M109A1', 'M109A2', 'M109A5', 'M109A6', 'M109A7'] },
    { root: 'M110', versions: ['M110', 'M110A2'] },
    'M107',
    { root: 'M198', versions: ['M198'] },
    'M119',
    { root: 'M270 MLRS', versions: ['M270 MLRS', 'M270A1 MLRS', 'M270A2 MLRS'] },
    { root: 'M777', versions: ['M777', 'M777A2'] },
    'M142 HIMARS'
  ],
  european: [
    'FH70',
    { root: 'AMX AuF1', versions: ['AMX AuF1', 'AMX AuF1T'] },
    'LARS',
    'RM-70',
    'Dana',
    'AS90',
    'Zuzana',
    { root: 'PzH 2000', versions: ['PzH 2000', 'PzH 2000 A1'] },
    'CAESAR',
    'Archer',
    'ATMOS'
  ]
});

const AIR_DEFENSE_NAMES = Object.freeze({
  eastern: [
    { root: 'S-75 Dvina', versions: ['S-75 Dvina', 'S-75M Volkhov'] },
    { root: 'S-125 Neva', versions: ['S-125 Neva', 'S-125M1 Neva-M1'] },
    '9K31 Strela-1',
    { root: '9K32 Strela-2', versions: ['9K32 Strela-2', '9K32M Strela-2M'] },
    { root: '2K12 Kub', versions: ['2K12 Kub', '2K12 Kub-M', '2K12 Kub-M3'] },
    { root: '9K33 Osa', versions: ['9K33 Osa', '9K33 Osa-AK', '9K33 Osa-AKM'] },
    { root: 'ZSU-23-4 Shilka', versions: ['ZSU-23-4 Shilka', 'ZSU-23-4M4 Shilka'] },
    { root: '9K35 Strela-10', versions: ['9K35 Strela-10', '9K35M Strela-10M'] },
    { root: 'S-200 Vega', versions: ['S-200 Angara', 'S-200V Vega'] },
    { root: 'S-300', versions: ['S-300P', 'S-300PMU', 'S-300PMU-1', 'S-300PMU-2'] },
    { root: '9K37 Buk', versions: ['9K37 Buk', '9K37M1 Buk-M1', '9K317 Buk-M2'] },
    { root: '9K330 Tor', versions: ['9K330 Tor', '9K331 Tor-M1', '9K332 Tor-M2'] },
    { root: '2K22 Tunguska', versions: ['2K22 Tunguska', '2K22M Tunguska-M'] },
    { root: '9K38 Igla', versions: ['9K310 Igla-1', '9K38 Igla', '9K338 Igla-S'] },
    'FK-3',
    { root: 'Pantsir-S1', versions: ['Pantsir-S1', 'Pantsir-SM'] },
    'S-400 Triumf'
  ],
  western: [
    'M42 Duster',
    { root: 'MIM-23 Hawk', versions: ['MIM-23A Hawk', 'MIM-23B I-Hawk'] },
    { root: 'MIM-72 Chaparral', versions: ['MIM-72A Chaparral', 'MIM-72G Chaparral'] },
    'M163 VADS',
    { root: 'MIM-104 Patriot', versions: ['MIM-104A Patriot', 'MIM-104C Patriot', 'MIM-104F Patriot'] },
    'M1097 Avenger',
    'NASAMS',
    'THAAD'
  ],
  european: [
    { root: 'Bofors L/70', versions: ['Bofors L/70', 'Bofors L/70 BOFI'] },
    'Rapier',
    'Roland',
    { root: 'Crotale', versions: ['Crotale', 'Crotale NG'] },
    'Gepard',
    'Skyguard',
    { root: 'RBS 70', versions: ['RBS 70', 'RBS 70 NG'] },
    { root: 'Mistral', versions: ['Mistral 1', 'Mistral 2', 'Mistral 3'] },
    'PASARS',
    'Hisar',
    'SAMP/T',
    { root: 'IRIS-T SLM', versions: ['IRIS-T SLS', 'IRIS-T SLM', 'IRIS-T SLX'] },
    'VL MICA'
  ]
});

export { AIR_DEFENSE_NAMES, ARTILLERY_NAMES };
