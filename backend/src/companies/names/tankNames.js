import { family } from './familyEntry.js';

// Stvarne oznake tenkova po stilu, od starijih ka novijim, sa ulogom i godinom pojave (REQ-SW-1488).
const TANK_NAMES = Object.freeze({
  eastern: [
    family('T-34', 'medium', { 'T-34': 1940, 'T-34-85': 1944 }),
    family('T-70', 'light', 1942),
    family('IS-2', 'heavy', { 'IS-2': 1943, 'IS-2M': 1957 }),
    family('T-44', 'medium', { 'T-44': 1944, 'T-44M': 1961 }),
    family('IS-3', 'heavy', { 'IS-3': 1945, 'IS-3M': 1960 }),
    family('T-54', 'medium', { 'T-54': 1947, 'T-54A': 1955, 'T-54B': 1957 }),
    family('PT-76', 'light', { 'PT-76': 1952, 'PT-76B': 1959 }),
    family('T-10', 'heavy', { 'T-10': 1953, 'T-10M': 1957 }),
    family('T-55', 'medium', { 'T-55': 1958, 'T-55A': 1963, 'T-55AM': 1983 }),
    family('Type 59', 'medium', { 'Type 59': 1959, 'Type 59-II': 1982 }),
    family('T-62', 'main_battle', { 'T-62': 1961, 'T-62M': 1983 }),
    family('T-64', 'main_battle', { 'T-64': 1966, 'T-64A': 1969, 'T-64B': 1976, 'T-64BV': 1985 }),
    family('T-72', 'main_battle', { 'T-72': 1973, 'T-72A': 1979, 'T-72B': 1985, 'T-72B3': 2011 }),
    family('T-80', 'main_battle', { 'T-80': 1976, 'T-80B': 1978, 'T-80U': 1985, 'T-80BVM': 2017 }),
    family('M-84', 'main_battle', { 'M-84': 1984, 'M-84A': 1988, 'M-84AS': 2004 }),
    family('TR-85', 'main_battle', { 'TR-85': 1986, 'TR-85M1': 1999 }),
    family('T-90', 'main_battle', { 'T-90': 1993, 'T-90A': 2004, 'T-90M': 2019 }),
    family('PT-91', 'main_battle', { 'PT-91': 1993, 'PT-91M': 2009 }),
    family('T-84', 'main_battle', { 'T-84': 1994, 'T-84 Oplot': 2000 }),
    family('T-14 Armata', 'heavy', 2015)
  ],
  western: [
    family('M4 Sherman', 'medium', { 'M4 Sherman': 1942, 'M4A3 Sherman': 1943, 'M4A3E8 Sherman': 1944 }),
    family('M5 Stuart', 'light', 1942),
    family('M24 Chaffee', 'light', 1944),
    family('M26 Pershing', 'heavy', 1945),
    family('M46 Patton', 'medium', 1949),
    family('M41 Walker Bulldog', 'light', 1951),
    family('M47 Patton', 'medium', 1951),
    family('M48 Patton', 'medium', { 'M48 Patton': 1953, 'M48A1 Patton': 1954, 'M48A3 Patton': 1967, 'M48A5 Patton': 1975 }),
    family('M103', 'heavy', 1957),
    family('M60', 'main_battle', { M60: 1960, M60A1: 1962, M60A3: 1978 }),
    family('M551 Sheridan', 'light', 1969),
    family('M1 Abrams', 'main_battle', { 'M1 Abrams': 1980, 'M1A1 Abrams': 1985, 'M1A2 Abrams': 1992, 'M1A2 SEP Abrams': 1999 }),
    family('K1', 'main_battle', { K1: 1987, K1A1: 2001, K1A2: 2013 }),
    family('M8 AGS', 'light', 1995),
    family('K2 Black Panther', 'main_battle', 2014),
    family('M10 Booker', 'light', 2024)
  ],
  european: [
    family('Cromwell', 'medium', 1944),
    family('Comet', 'medium', 1944),
    family('Centurion', 'medium', 1946),
    family('AMX-13', 'light', { 'AMX-13': 1952, 'AMX-13/90': 1966 }),
    family('Conqueror', 'heavy', 1955),
    family('Leopard 1', 'main_battle', { 'Leopard 1': 1965, 'Leopard 1A1': 1969, 'Leopard 1A3': 1973, 'Leopard 1A4': 1974, 'Leopard 1A5': 1987 }),
    family('AMX-30', 'main_battle', { 'AMX-30': 1966, 'AMX-30B2': 1982 }),
    family('Chieftain', 'heavy', 1966),
    family('Strv 103', 'main_battle', { 'Strv 103A': 1967, 'Strv 103B': 1969, 'Strv 103C': 1987 }),
    family('Leopard 2', 'main_battle', { 'Leopard 2': 1979, 'Leopard 2A4': 1985, 'Leopard 2A5': 1995, 'Leopard 2A6': 2001, 'Leopard 2A7': 2014, 'Leopard 2A8': 2024 }),
    family('Challenger 1', 'heavy', 1983),
    family('Leclerc', 'main_battle', { Leclerc: 1992, 'Leclerc XLR': 2021 }),
    family('Ariete', 'main_battle', 1995),
    family('Strv 122', 'main_battle', { 'Strv 122': 1997, 'Strv 122B': 2018 }),
    family('Challenger 2', 'heavy', 1998),
    family('M-55S', 'medium', { 'M-55S': 1999, 'M-55S1': 2001 })
  ]
});

export { TANK_NAMES };
