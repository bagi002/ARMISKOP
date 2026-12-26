import { family } from './familyEntry.js';

// Stvarne oznake helikoptera po stilu, od starijih ka novijim, sa ulogom i godinom pojave (REQ-SW-1488).
const HELICOPTER_NAMES = Object.freeze({
  eastern: [
    family('Mi-1', 'utility', 1950),
    family('Mi-4', 'transport', { 'Mi-4': 1952, 'Mi-4A': 1955 }),
    family('Mi-2', 'utility', { 'Mi-2': 1965, 'Mi-2URP': 1976 }),
    family('Mi-8', 'transport', { 'Mi-8T': 1967, 'Mi-8MT': 1977, 'Mi-8AMTSh': 1996 }),
    family('Mi-24', 'attack', { 'Mi-24A': 1970, 'Mi-24D': 1973, 'Mi-24V': 1976, 'Mi-24P': 1981 }),
    family('Mi-17', 'transport', { 'Mi-17': 1981, 'Mi-17V-5': 1999 }),
    family('Ka-29', 'transport', 1985),
    family('Mi-35', 'attack', { 'Mi-35': 1986, 'Mi-35M': 2005 }),
    family('Ka-50', 'attack', 1995),
    family('Mi-28', 'attack', { 'Mi-28': 1996, 'Mi-28N': 2009, 'Mi-28NM': 2019 }),
    family('Ka-52', 'attack', { 'Ka-52': 2011, 'Ka-52M': 2022 })
  ],
  western: [
    family('R-4', 'utility', 1944),
    family('R-5', 'utility', 1945),
    family('Bell 47', 'scout', { 'Bell 47': 1946, 'Bell 47G': 1953 }),
    family('H-19 Chickasaw', 'transport', 1950),
    family('H-34 Choctaw', 'transport', 1955),
    family('UH-1 Iroquois', 'utility', { 'UH-1B Iroquois': 1961, 'UH-1H Iroquois': 1967, 'UH-1Y Venom': 2008 }),
    family('AH-1 Cobra', 'attack', { 'AH-1G Cobra': 1967, 'AH-1W SuperCobra': 1986, 'AH-1Z Viper': 2010 }),
    family('CH-47 Chinook', 'transport', { 'CH-47C Chinook': 1968, 'CH-47D Chinook': 1982, 'CH-47F Chinook': 2007 }),
    family('OH-58 Kiowa', 'scout', { 'OH-58A Kiowa': 1969, 'OH-58D Kiowa Warrior': 1985 }),
    family('UH-60 Black Hawk', 'utility', { 'UH-60A Black Hawk': 1979, 'UH-60L Black Hawk': 1989, 'UH-60M Black Hawk': 2006 }),
    family('MH-6', 'scout', { 'MH-6': 1980, 'AH-6M': 2005 }),
    family('Bell 412', 'utility', { 'Bell 412': 1981, 'Bell 412EP': 1991, 'Bell 412EPI': 2013 }),
    family('AH-64 Apache', 'attack', { 'AH-64A Apache': 1986, 'AH-64D Apache': 1997, 'AH-64E Apache': 2011 })
  ],
  european: [
    family('Fl 282', 'scout', 1942),
    family('Fa 223', 'transport', 1943),
    family('Dragonfly', 'utility', 1949),
    family('Sycamore', 'utility', 1951),
    family('Whirlwind', 'transport', 1954),
    family('Alouette II', 'utility', 1956),
    family('Alouette III', 'utility', { 'Alouette III': 1960, 'SA 319B Alouette III': 1968 }),
    family('Wessex', 'transport', 1961),
    family('Westland Scout', 'scout', 1963),
    family('Puma', 'transport', { 'SA 330 Puma': 1969, 'IAR 330 Puma': 1975 }),
    family('Bo 105', 'scout', { 'Bo 105': 1970, 'Bo 105 PAH-1': 1980 }),
    family('Gazelle', 'scout', { 'SA 341 Gazelle': 1973, 'SA 342 Gazelle': 1976 }),
    family('Lynx', 'attack', { 'Lynx AH.1': 1978, 'Lynx AH.7': 1988 }),
    family('Super Puma', 'transport', 1980),
    family('Cougar', 'transport', { 'AS 532 Cougar': 1990, 'AS 532AL Cougar': 1993 }),
    family('A129 Mangusta', 'attack', { 'A129 Mangusta': 1990, 'A129D Mangusta': 2002 }),
    family('Tiger', 'attack', { 'Tiger UHT': 2005, 'Tiger HAP': 2005, 'Tiger HAD': 2013 }),
    family('NH90', 'transport', { 'NH90 TTH': 2007, 'NH90 NFH': 2010 }),
    family('T129 ATAK', 'attack', { 'T129A ATAK': 2014, 'T129B ATAK': 2015 }),
    family('AW149', 'transport', 2014),
    family('H145M', 'utility', 2015)
  ]
});

export { HELICOPTER_NAMES };
