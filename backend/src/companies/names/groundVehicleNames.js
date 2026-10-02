// Stvarne oznake tenkova i oklopnih vozila po stilu, od starijih ka novijim (plan Dodatak C).
// Unos je korijen porodice ili { root, versions } sa stvarnim redoslijedom verzija.
const TANK_NAMES = Object.freeze({
  eastern: [
    { root: 'T-34', versions: ['T-34', 'T-34-85'] },
    { root: 'T-54', versions: ['T-54', 'T-54A', 'T-54B'] },
    { root: 'T-55', versions: ['T-55', 'T-55A', 'T-55AM'] },
    { root: 'PT-76', versions: ['PT-76', 'PT-76B'] },
    { root: 'T-62', versions: ['T-62', 'T-62M'] },
    { root: 'Type 59', versions: ['Type 59', 'Type 59-II'] },
    { root: 'M-84', versions: ['M-84', 'M-84A', 'M-84AS'] },
    { root: 'T-64', versions: ['T-64', 'T-64A', 'T-64B', 'T-64BV'] },
    { root: 'T-72', versions: ['T-72', 'T-72A', 'T-72B', 'T-72B3'] },
    { root: 'TR-85', versions: ['TR-85', 'TR-85M1'] },
    { root: 'T-80', versions: ['T-80', 'T-80B', 'T-80U', 'T-80BVM'] },
    { root: 'PT-91', versions: ['PT-91', 'PT-91M'] },
    { root: 'T-84', versions: ['T-84', 'T-84 Oplot'] },
    { root: 'T-90', versions: ['T-90', 'T-90A', 'T-90M'] },
    'T-14 Armata'
  ],
  western: [
    { root: 'M4 Sherman', versions: ['M4 Sherman', 'M4A3 Sherman', 'M4A3E8 Sherman'] },
    { root: 'M47 Patton', versions: ['M47 Patton'] },
    { root: 'M48 Patton', versions: ['M48 Patton', 'M48A1 Patton', 'M48A3 Patton', 'M48A5 Patton'] },
    { root: 'M60', versions: ['M60', 'M60A1', 'M60A3'] },
    'M551 Sheridan',
    { root: 'M1 Abrams', versions: ['M1 Abrams', 'M1A1 Abrams', 'M1A2 Abrams', 'M1A2 SEP Abrams'] },
    'M8 AGS',
    { root: 'K1', versions: ['K1', 'K1A1', 'K1A2'] },
    'M10 Booker',
    'K2 Black Panther'
  ],
  european: [
    'AMX-13',
    { root: 'AMX-30', versions: ['AMX-30', 'AMX-30B2'] },
    'Centurion',
    'Chieftain',
    { root: 'Leopard 1', versions: ['Leopard 1', 'Leopard 1A1', 'Leopard 1A3', 'Leopard 1A4', 'Leopard 1A5'] },
    { root: 'M-55S', versions: ['M-55S', 'M-55S1'] },
    { root: 'Strv 103', versions: ['Strv 103A', 'Strv 103B', 'Strv 103C'] },
    'Challenger 1',
    { root: 'Leopard 2', versions: ['Leopard 2', 'Leopard 2A4', 'Leopard 2A5', 'Leopard 2A6', 'Leopard 2A7', 'Leopard 2A8'] },
    'Ariete',
    { root: 'Leclerc', versions: ['Leclerc', 'Leclerc XLR'] },
    'Challenger 2',
    { root: 'Strv 122', versions: ['Strv 122', 'Strv 122B'] }
  ]
});

const ARMORED_VEHICLE_NAMES = Object.freeze({
  eastern: [
    { root: 'BTR-40', versions: ['BTR-40', 'BTR-40A', 'BTR-40B'] },
    { root: 'BTR-152', versions: ['BTR-152', 'BTR-152V', 'BTR-152K'] },
    { root: 'BTR-50', versions: ['BTR-50P', 'BTR-50PK'] },
    { root: 'BRDM-2', versions: ['BRDM-2', 'BRDM-2M'] },
    { root: 'BTR-60', versions: ['BTR-60P', 'BTR-60PB'] },
    'TAB-71',
    { root: 'OT M-60', versions: ['OT M-60P', 'OT M-60PB'] },
    { root: 'BMP-1', versions: ['BMP-1', 'BMP-1P'] },
    { root: 'BTR-70', versions: ['BTR-70', 'BTR-70M'] },
    { root: 'BMD-1', versions: ['BMD-1', 'BMD-1P'] },
    { root: 'BMP-2', versions: ['BMP-2', 'BMP-2D', 'BMP-2M'] },
    { root: 'BVP M-80', versions: ['BVP M-80', 'BVP M-80A', 'BVP M-80AB1'] },
    'MT-LB',
    { root: 'BTR-80', versions: ['BTR-80', 'BTR-80A'] },
    { root: 'BOV', versions: ['BOV', 'BOV-3', 'BOV-VP'] },
    { root: 'BMP-3', versions: ['BMP-3', 'BMP-3M'] },
    { root: 'BTR-82', versions: ['BTR-82', 'BTR-82A'] },
    { root: 'Lazar', versions: ['Lazar 1', 'Lazar 2', 'Lazar 3'] },
    'BMD-4'
  ],
  western: [
    { root: 'M113', versions: ['M113', 'M113A1', 'M113A2', 'M113A3'] },
    'LAV-25',
    { root: 'M2 Bradley', versions: ['M2 Bradley', 'M2A2 Bradley', 'M2A3 Bradley'] },
    'AAV-7',
    { root: 'HMMWV', versions: ['HMMWV M998', 'HMMWV M1114', 'HMMWV M1151'] },
    'M1117',
    { root: 'M1126 Stryker', versions: ['M1126 Stryker', 'M1296 Stryker Dragoon'] },
    'MaxxPro',
    'M-ATV',
    { root: 'JLTV', versions: ['JLTV M1278', 'JLTV M1280'] },
    'AMPV'
  ],
  european: [
    'VAB',
    'Fuchs',
    { root: 'Marder', versions: ['Marder 1', 'Marder 1A2', 'Marder 1A3'] },
    'Warrior',
    { root: 'Piranha', versions: ['Piranha II', 'Piranha III', 'Piranha V'] },
    { root: 'Pandur', versions: ['Pandur I', 'Pandur II'] },
    'Dardo',
    { root: 'CV90', versions: ['CV9030', 'CV9035', 'CV9040'] },
    { root: 'Leonidas', versions: ['Leonidas I', 'Leonidas II'] },
    { root: 'Patria AMV', versions: ['Patria AMV', 'Patria AMV XP'] },
    'VBCI',
    'Boxer',
    'Puma'
  ]
});

export { ARMORED_VEHICLE_NAMES, TANK_NAMES };
