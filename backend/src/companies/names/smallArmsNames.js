import { family } from './familyEntry.js';

// Stvarne oznake pusaka po stilu, od starijih ka novijim (REQ-SW-321), sa ulogom i godinom pojave (REQ-SW-1488).
const SMALL_ARMS_NAMES = Object.freeze({
  eastern: [
    family('Mosin', 'rifle', { 'Mosin M91/30': 1930, 'Mosin M44': 1944 }),
    family('SVT-40', 'rifle', 1940),
    family('SKS', 'carbine', { SKS: 1945, M59: 1959, 'M59/66': 1966 }),
    family('AK-47', 'assault', { 'AK-47': 1949, AKM: 1959, AKMS: 1959 }),
    family('M48', 'rifle', { M48: 1950, M48A: 1952, M48B: 1956 }),
    family('M70', 'assault', { M70: 1970, M70A: 1974, M70AB2: 1980, M70B1: 1980 }),
    family('AK-74', 'assault', { 'AK-74': 1974, 'AKS-74': 1974, 'AK-74M': 1991 }),
    family('M21', 'assault', { M21: 2004, M21A: 2008, M21S: 2010 }),
    family('AK-12', 'assault', { 'AK-12': 2018, 'AK-15': 2018 })
  ],
  western: [
    family('M1 Garand', 'rifle', 1936),
    family('M1 Carbine', 'carbine', { 'M1 Carbine': 1942, 'M2 Carbine': 1944 }),
    family('M14', 'rifle', { M14: 1959, M14E2: 1963 }),
    family('M16', 'assault', { M16: 1964, M16A1: 1967, M16A2: 1983, M16A4: 1998 }),
    family('M4', 'carbine', { M4: 1994, M4A1: 1994 }),
    family('SCAR', 'assault', { 'SCAR-L': 2009, 'SCAR-H': 2009 }),
    family('XM7', 'rifle', 2023)
  ],
  european: [
    family('MAS-36', 'rifle', 1936),
    family('Lee-Enfield', 'rifle', { 'Lee-Enfield No. 4': 1941, 'Lee-Enfield No. 5': 1944 }),
    family('MAS-49', 'rifle', { 'MAS-49': 1949, 'MAS-49/56': 1957 }),
    family('FAL', 'rifle', { FAL: 1953, 'FAL 50.00': 1958, 'FAL 50.63': 1964 }),
    family('Vz. 58', 'assault', 1958),
    family('G3', 'rifle', { G3: 1959, G3A3: 1964, G3A4: 1964 }),
    family('HK33', 'carbine', { HK33: 1968, HK33E: 1975 }),
    family('AUG', 'assault', { AUG: 1977, 'AUG A1': 1982, 'AUG A3': 2005 }),
    family('FAMAS', 'assault', { 'FAMAS F1': 1979, 'FAMAS G2': 1995 }),
    family('G36', 'assault', { G36: 1997, G36K: 1997, G36A2: 2010 }),
    family('HK416', 'carbine', { HK416: 2004, HK416A5: 2012 }),
    family('VHS', 'assault', { VHS: 2009, 'VHS-2': 2013 })
  ]
});

export { SMALL_ARMS_NAMES };
