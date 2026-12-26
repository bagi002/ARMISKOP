import { family } from './familyEntry.js';

// Stvarne oznake artiljerije po stilu, od starijih ka novijim, sa ulogom i godinom pojave (REQ-SW-1488).
const ARTILLERY_NAMES = Object.freeze({
  eastern: [
    family('ML-20', 'towed', 1937),
    family('M-30', 'towed', 1939),
    family('BM-13 Katjuša', 'rocket', { 'BM-13 Katjuša': 1941, 'BM-13N Katjuša': 1943 }),
    family('ZiS-3', 'towed', 1942),
    family('D-1', 'towed', 1943),
    family('BM-14', 'rocket', 1952),
    family('M-46', 'towed', { 'M-46': 1954, 'M-46S': 1985 }),
    family('D-20', 'towed', 1955),
    family('M-56', 'towed', { 'M-56': 1956, 'M-56A1': 1975 }),
    family('D-30', 'towed', { 'D-30': 1963, 'D-30A': 1978 }),
    family('M-63 Plamen', 'rocket', { 'M-63 Plamen': 1963, 'M-94 Plamen-S': 1994 }),
    family('BM-21 Grad', 'rocket', { 'BM-21 Grad': 1963, 'BM-21M Grad': 1998 }),
    family('2S3 Akacija', 'self_propelled', { '2S3 Akacija': 1971, '2S3M Akacija': 1975 }),
    family('2S1 Gvozdika', 'self_propelled', { '2S1 Gvozdika': 1972, '2S1M Gvozdika': 2003 }),
    family('2S7 Pion', 'self_propelled', { '2S7 Pion': 1976, '2S7M Malka': 1983 }),
    family('BM-27 Uragan', 'rocket', 1976),
    family('M-77 Oganj', 'rocket', { 'M-77 Oganj': 1977, 'M-17 Oganj': 2017 }),
    family('2S5 Giacint', 'self_propelled', 1978),
    family('M-87 Orkan', 'rocket', { 'M-87 Orkan': 1988, 'Orkan II': 1994 }),
    family('BM-30 Smerch', 'rocket', 1989),
    family('2S19 Msta', 'self_propelled', { '2S19 Msta': 1989, '2S19M1 Msta': 2000, '2S19M2 Msta': 2013 }),
    family('Nora B-52', 'self_propelled', { 'Nora B-52 K0': 2006, 'Nora B-52 K1': 2010, 'Nora B-52 M21': 2018 }),
    family('2S35 Koalitsiya', 'self_propelled', 2016)
  ],
  western: [
    family('M115', 'towed', 1940),
    family('M101', 'towed', { M101: 1941, M101A1: 1953 }),
    family('M114', 'towed', { M114: 1942, M114A1: 1955 }),
    family('M7 Priest', 'self_propelled', { 'M7 Priest': 1942, 'M7B1 Priest': 1944 }),
    family('M41 HMC', 'self_propelled', 1945),
    family('M52', 'self_propelled', 1951),
    family('M44', 'self_propelled', 1953),
    family('M107', 'self_propelled', 1962),
    family('M109', 'self_propelled', { M109: 1963, M109A1: 1973, M109A2: 1979, M109A5: 1990, M109A6: 1994, M109A7: 2014 }),
    family('M110', 'self_propelled', { M110: 1963, M110A2: 1977 }),
    family('M102', 'towed', 1964),
    family('M198', 'towed', 1979),
    family('M270 MLRS', 'rocket', { 'M270 MLRS': 1983, 'M270A1 MLRS': 2002, 'M270A2 MLRS': 2022 }),
    family('M119', 'towed', 1989),
    family('M777', 'towed', { M777: 2005, M777A2: 2008 }),
    family('M142 HIMARS', 'rocket', 2005)
  ],
  european: [
    family('25-pounder', 'towed', 1940),
    family('BL 5.5', 'towed', 1942),
    family('BF-50', 'towed', 1952),
    family('AMX-105', 'self_propelled', 1952),
    family('OTO Melara 56', 'towed', 1957),
    family('Abbot', 'self_propelled', 1965),
    family('Bkan 1', 'self_propelled', 1967),
    family('LARS', 'rocket', 1969),
    family('RM-70', 'rocket', 1972),
    family('FH70', 'towed', 1978),
    family('AMX AuF1', 'self_propelled', { 'AMX AuF1': 1979, 'AMX AuF1T': 1992 }),
    family('Dana', 'self_propelled', 1981),
    family('AS90', 'self_propelled', 1992),
    family('Zuzana', 'self_propelled', 1998),
    family('PzH 2000', 'self_propelled', { 'PzH 2000': 1998, 'PzH 2000 A1': 2007 }),
    family('ATMOS', 'self_propelled', 2003),
    family('CAESAR', 'self_propelled', 2008),
    family('Archer', 'self_propelled', 2013)
  ]
});

export { ARTILLERY_NAMES };
