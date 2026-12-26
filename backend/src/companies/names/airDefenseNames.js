import { family } from './familyEntry.js';

// Stvarne oznake PVO po stilu, od starijih ka novijim, sa ulogom i godinom pojave (REQ-SW-1488).
const AIR_DEFENSE_NAMES = Object.freeze({
  eastern: [
    family('61-K', 'aa_gun', 1939),
    family('72-K', 'aa_gun', 1940),
    family('KS-18', 'aa_gun', 1944),
    family('KS-19', 'aa_gun', 1948),
    family('ZPU-4', 'aa_gun', 1949),
    family('S-60', 'aa_gun', 1950),
    family('ZSU-57-2', 'aa_gun', 1955),
    family('S-25 Berkut', 'long_range', 1955),
    family('S-75 Dvina', 'long_range', { 'S-75 Dvina': 1957, 'S-75M Volkhov': 1961 }),
    family('ZU-23-2', 'aa_gun', 1960),
    family('S-125 Neva', 'medium_range', { 'S-125 Neva': 1961, 'S-125M1 Neva-M1': 1978 }),
    family('ZSU-23-4 Shilka', 'aa_gun', { 'ZSU-23-4 Shilka': 1965, 'ZSU-23-4M4 Shilka': 1999 }),
    family('2K12 Kub', 'medium_range', { '2K12 Kub': 1967, '2K12 Kub-M': 1973, '2K12 Kub-M3': 1976 }),
    family('S-200 Vega', 'long_range', { 'S-200 Angara': 1967, 'S-200V Vega': 1970 }),
    family('9K31 Strela-1', 'short_range', 1968),
    family('9K32 Strela-2', 'short_range', { '9K32 Strela-2': 1968, '9K32M Strela-2M': 1970 }),
    family('9K33 Osa', 'short_range', { '9K33 Osa': 1971, '9K33 Osa-AK': 1975, '9K33 Osa-AKM': 1980 }),
    family('9K35 Strela-10', 'short_range', { '9K35 Strela-10': 1976, '9K35M Strela-10M': 1979 }),
    family('S-300', 'long_range', { 'S-300P': 1978, 'S-300PMU': 1985, 'S-300PMU-1': 1993, 'S-300PMU-2': 1997 }),
    family('9K37 Buk', 'medium_range', { '9K37 Buk': 1980, '9K37M1 Buk-M1': 1983, '9K317 Buk-M2': 2008 }),
    family('9K38 Igla', 'short_range', { '9K310 Igla-1': 1981, '9K38 Igla': 1983, '9K338 Igla-S': 2002 }),
    family('2K22 Tunguska', 'aa_gun', { '2K22 Tunguska': 1982, '2K22M Tunguska-M': 1990 }),
    family('9K330 Tor', 'short_range', { '9K330 Tor': 1986, '9K331 Tor-M1': 1991, '9K332 Tor-M2': 2008 }),
    family('S-400 Triumf', 'long_range', 2007),
    family('Pantsir-S1', 'short_range', { 'Pantsir-S1': 2012, 'Pantsir-SM': 2019 }),
    family('FK-3', 'long_range', 2022)
  ],
  western: [
    family('M1 Bofors', 'aa_gun', 1941),
    family('M16 MGMC', 'aa_gun', 1943),
    family('M51 Skysweeper', 'aa_gun', 1952),
    family('M42 Duster', 'aa_gun', 1953),
    family('MIM-3 Nike Ajax', 'long_range', 1954),
    family('MIM-14 Nike Hercules', 'long_range', 1958),
    family('MIM-23 Hawk', 'medium_range', { 'MIM-23A Hawk': 1960, 'MIM-23B I-Hawk': 1971 }),
    family('MIM-72 Chaparral', 'short_range', { 'MIM-72A Chaparral': 1969, 'MIM-72G Chaparral': 1982 }),
    family('M163 VADS', 'aa_gun', 1969),
    family('MIM-104 Patriot', 'long_range', { 'MIM-104A Patriot': 1984, 'MIM-104C Patriot': 1990, 'MIM-104F Patriot': 2001 }),
    family('M1097 Avenger', 'short_range', 1989),
    family('NASAMS', 'medium_range', 1998),
    family('THAAD', 'long_range', 2008)
  ],
  european: [
    family('Bofors L/60', 'aa_gun', 1936),
    family('QF 3.7', 'aa_gun', 1938),
    family('Bofors L/70', 'aa_gun', { 'Bofors L/70': 1952, 'Bofors L/70 BOFI': 1985 }),
    family('Bloodhound', 'long_range', 1958),
    family('Oerlikon GDF', 'aa_gun', 1959),
    family('Rapier', 'short_range', 1971),
    family('Crotale', 'short_range', { Crotale: 1971, 'Crotale NG': 1990 }),
    family('Skyguard', 'aa_gun', 1975),
    family('Gepard', 'aa_gun', 1976),
    family('Roland', 'short_range', 1977),
    family('RBS 70', 'short_range', { 'RBS 70': 1977, 'RBS 70 NG': 2011 }),
    family('Mistral', 'short_range', { 'Mistral 1': 1989, 'Mistral 2': 2000, 'Mistral 3': 2018 }),
    family('VL MICA', 'medium_range', 2009),
    family('SAMP/T', 'long_range', 2011),
    family('PASARS', 'aa_gun', 2018),
    family('IRIS-T SLM', 'medium_range', { 'IRIS-T SLS': 2019, 'IRIS-T SLM': 2022, 'IRIS-T SLX': 2026 }),
    family('Hisar', 'medium_range', 2021)
  ]
});

export { AIR_DEFENSE_NAMES };
