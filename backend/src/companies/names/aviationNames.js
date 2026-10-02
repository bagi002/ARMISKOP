// Stvarne oznake aviona i helikoptera po stilu, od starijih ka novijim (plan Dodatak C).
const AIRCRAFT_NAMES = Object.freeze({
  eastern: [
    { root: 'MiG-15', versions: ['MiG-15', 'MiG-15bis'] },
    { root: 'MiG-17', versions: ['MiG-17', 'MiG-17F', 'MiG-17PF'] },
    { root: 'J-21 Jastreb', versions: ['J-21 Jastreb', 'NJ-21 Jastreb'] },
    { root: 'MiG-21', versions: ['MiG-21F-13', 'MiG-21PFM', 'MiG-21MF', 'MiG-21bis'] },
    { root: 'Su-7', versions: ['Su-7B', 'Su-7BMK'] },
    { root: 'MiG-23', versions: ['MiG-23MF', 'MiG-23ML', 'MiG-23MLD'] },
    { root: 'Su-22', versions: ['Su-22', 'Su-22M4'] },
    { root: 'J-22 Orao', versions: ['J-22 Orao', 'J-22M Orao'] },
    { root: 'MiG-27', versions: ['MiG-27', 'MiG-27K'] },
    { root: 'Su-24', versions: ['Su-24', 'Su-24M'] },
    { root: 'Su-25', versions: ['Su-25', 'Su-25K', 'Su-25SM'] },
    { root: 'G-4 Super Galeb', versions: ['G-4 Super Galeb', 'G-4M Super Galeb'] },
    { root: 'MiG-29', versions: ['MiG-29', 'MiG-29S', 'MiG-29SM', 'MiG-29M'] },
    { root: 'Su-27', versions: ['Su-27', 'Su-27S', 'Su-27SM'] },
    { root: 'MiG-31', versions: ['MiG-31', 'MiG-31B', 'MiG-31BM'] },
    { root: 'Su-30', versions: ['Su-30', 'Su-30MK', 'Su-30SM'] },
    'Su-34',
    'Su-35',
    'Su-57'
  ],
  western: [
    { root: 'F-84', versions: ['F-84G', 'F-84F'] },
    { root: 'F-86', versions: ['F-86E', 'F-86F'] },
    { root: 'F-104', versions: ['F-104A', 'F-104G', 'F-104S'] },
    { root: 'F-5', versions: ['F-5A', 'F-5E', 'F-5F'] },
    { root: 'F-4', versions: ['F-4C', 'F-4D', 'F-4E'] },
    { root: 'A-4', versions: ['A-4E', 'A-4M'] },
    { root: 'A-7', versions: ['A-7D', 'A-7E'] },
    { root: 'F-14', versions: ['F-14A', 'F-14B', 'F-14D'] },
    { root: 'F-15', versions: ['F-15A', 'F-15C', 'F-15E', 'F-15EX'] },
    { root: 'F-16', versions: ['F-16A', 'F-16C', 'F-16V'] },
    { root: 'F/A-18', versions: ['F/A-18A', 'F/A-18C', 'F/A-18E'] },
    { root: 'A-10', versions: ['A-10A', 'A-10C'] },
    'F-22',
    { root: 'F-35', versions: ['F-35A', 'F-35B', 'F-35C'] }
  ],
  european: [
    { root: 'Mirage III', versions: ['Mirage IIIC', 'Mirage IIIE'] },
    'Draken',
    'Jaguar',
    { root: 'Harrier', versions: ['Harrier GR.1', 'Harrier GR.3'] },
    { root: 'Mirage F1', versions: ['Mirage F1C', 'Mirage F1CT'] },
    'Viggen',
    'Alpha Jet',
    'IAR-99',
    'Tornado',
    { root: 'Mirage 2000', versions: ['Mirage 2000C', 'Mirage 2000-5', 'Mirage 2000D'] },
    { root: 'Gripen', versions: ['Gripen A', 'Gripen C', 'Gripen E'] },
    { root: 'Rafale', versions: ['Rafale B', 'Rafale C', 'Rafale F4'] },
    'Typhoon'
  ]
});

const HELICOPTER_NAMES = Object.freeze({
  eastern: [
    { root: 'Mi-4', versions: ['Mi-4', 'Mi-4A'] },
    { root: 'Mi-2', versions: ['Mi-2', 'Mi-2URP'] },
    { root: 'Mi-8', versions: ['Mi-8T', 'Mi-8MT', 'Mi-8AMTSh'] },
    { root: 'Mi-24', versions: ['Mi-24A', 'Mi-24D', 'Mi-24V', 'Mi-24P'] },
    { root: 'Mi-17', versions: ['Mi-17', 'Mi-17V-5'] },
    'Ka-29',
    { root: 'Mi-28', versions: ['Mi-28', 'Mi-28N', 'Mi-28NM'] },
    'Ka-50',
    { root: 'Ka-52', versions: ['Ka-52', 'Ka-52M'] },
    { root: 'Mi-35', versions: ['Mi-35', 'Mi-35M'] }
  ],
  western: [
    { root: 'UH-1 Iroquois', versions: ['UH-1B Iroquois', 'UH-1H Iroquois', 'UH-1Y Venom'] },
    { root: 'AH-1 Cobra', versions: ['AH-1G Cobra', 'AH-1W SuperCobra', 'AH-1Z Viper'] },
    { root: 'OH-58 Kiowa', versions: ['OH-58A Kiowa', 'OH-58D Kiowa Warrior'] },
    { root: 'CH-47 Chinook', versions: ['CH-47C Chinook', 'CH-47D Chinook', 'CH-47F Chinook'] },
    { root: 'UH-60 Black Hawk', versions: ['UH-60A Black Hawk', 'UH-60L Black Hawk', 'UH-60M Black Hawk'] },
    { root: 'AH-64 Apache', versions: ['AH-64A Apache', 'AH-64D Apache', 'AH-64E Apache'] },
    { root: 'MH-6', versions: ['MH-6', 'AH-6M'] },
    { root: 'Bell 412', versions: ['Bell 412', 'Bell 412EP', 'Bell 412EPI'] }
  ],
  european: [
    { root: 'Alouette III', versions: ['Alouette III', 'SA 319B Alouette III'] },
    { root: 'Gazelle', versions: ['SA 341 Gazelle', 'SA 342 Gazelle'] },
    { root: 'Puma', versions: ['SA 330 Puma', 'IAR 330 Puma'] },
    { root: 'Lynx', versions: ['Lynx AH.1', 'Lynx AH.7'] },
    { root: 'Bo 105', versions: ['Bo 105', 'Bo 105 PAH-1'] },
    'Super Puma',
    { root: 'Cougar', versions: ['AS 532 Cougar', 'AS 532AL Cougar'] },
    { root: 'A129 Mangusta', versions: ['A129 Mangusta', 'A129D Mangusta'] },
    { root: 'Tiger', versions: ['Tiger HAP', 'Tiger HAD', 'Tiger UHT'] },
    { root: 'NH90', versions: ['NH90 TTH', 'NH90 NFH'] },
    'H145M',
    'AW149',
    { root: 'T129 ATAK', versions: ['T129A ATAK', 'T129B ATAK'] }
  ]
});

export { AIRCRAFT_NAMES, HELICOPTER_NAMES };
