const aircraftFamilies = [
  {
    key: 'air_f84', operators: ['Grčka', 'Turska', 'Jugoslavija'], serviceUntil: 1974,
    profile: { attack: -0.04, defense: -0.04, health: 0.01 },
    variants: [
      { name: 'F-84G Tanderdžet', year: 1953 }, { name: 'RF-84F Tandrfles', year: 1957 },
      { name: 'F-84F Tandrfles', year: 1959 }
    ]
  },
  {
    key: 'air_f86', operators: ['Grčka', 'Turska', 'Jugoslavija'], serviceUntil: 1978,
    profile: { attack: -0.02, defense: -0.01, health: -0.02 },
    variants: [
      { name: 'F-86E Sablja', year: 1954 }, { name: 'F-86D Sablja', year: 1958 },
      { name: 'F-86F Sablja', year: 1961 }
    ]
  },
  {
    key: 'air_mig15_17', operators: ['Albanija', 'Bugarska', 'Rumunija', 'Jugoslavija'], serviceUntil: 1986,
    profile: { attack: -0.01, defense: -0.03, health: -0.02 },
    variants: [
      { name: 'MiG-15bis', year: 1951 }, { name: 'MiG-17F', year: 1956 },
      { name: 'MiG-17PF', year: 1958 }
    ]
  },
  {
    key: 'air_f104', operators: ['Grčka', 'Turska'], serviceUntil: 1995,
    profile: { attack: 0.04, defense: -0.05, health: -0.04 },
    variants: [
      { name: 'F-104G Starfajter', year: 1964 }, { name: 'RF-104G Starfajter', year: 1965 },
      { name: 'F-104S Starfajter', year: 1980 }
    ]
  },
  {
    key: 'air_f5', operators: ['Grčka', 'Turska'], serviceUntil: null,
    profile: { attack: 0, defense: -0.01, health: -0.03 },
    variants: [
      { name: 'F-5A Fridom fajter', year: 1965 }, { name: 'NF-5A Fridom fajter', year: 1972 },
      { name: 'F-5-2000', year: 2003 }
    ]
  },
  {
    key: 'air_j21', operators: ['Jugoslavija'], serviceUntil: 1999,
    profile: { attack: -0.01, defense: -0.03, health: 0 },
    variants: [
      { name: 'J-21 Jastreb', year: 1968 }, { name: 'IJ-21 Jastreb', year: 1970 },
      { name: 'NJ-21 Jastreb', year: 1972 }
    ]
  },
  {
    key: 'air_mig21', operators: ['Albanija', 'Bugarska', 'Hrvatska', 'Rumunija', 'Srbija', 'Jugoslavija'], serviceUntil: 2024,
    profile: { attack: 0.03, defense: -0.02, health: -0.03 },
    variants: [
      { name: 'MiG-21F-13', year: 1962 }, { name: 'MiG-21PFM', year: 1968 },
      { name: 'MiG-21bis', year: 1975 }, { name: 'MiG-21 LanceR C', year: 1997 }
    ]
  },
  {
    key: 'air_f4', operators: ['Grčka', 'Turska'], serviceUntil: null,
    profile: { attack: 0.06, defense: 0, health: 0.03 },
    variants: [
      { name: 'F-4E Fantom II', year: 1974 }, { name: 'RF-4E Fantom II', year: 1978 },
      { name: 'F-4E 2020 Terminator', year: 2000 }, { name: 'F-4E AUP Fantom II', year: 2003 }
    ]
  },
  {
    key: 'air_mig23', operators: ['Bugarska', 'Rumunija'], serviceUntil: 2004,
    profile: { attack: 0.04, defense: -0.02, health: -0.01 },
    variants: [
      { name: 'MiG-23MF', year: 1978 }, { name: 'MiG-23BN', year: 1979 },
      { name: 'MiG-23MLD', year: 1984 }
    ]
  },
  {
    key: 'air_orao_iar93', operators: ['Rumunija', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.04, defense: -0.02, health: 0.02 },
    variants: [
      { name: 'IAR-93A Vultur', year: 1979 }, { name: 'J-22 Orao', year: 1980 },
      { name: 'J-22M Orao', year: 1992 }, { name: 'J-22 Orao 2.0', year: 2019 }
    ]
  },
  {
    key: 'air_mig29', operators: ['Bugarska', 'Rumunija', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.07, defense: 0.02, health: -0.01 },
    variants: [
      { name: 'MiG-29B', year: 1989 }, { name: 'MiG-29UB', year: 1989 },
      { name: 'MiG-29SM', year: 2008 }, { name: 'MiG-29SM Srbija', year: 2021 }
    ]
  },
  {
    key: 'air_su25', operators: ['Bugarska', 'Sjeverna Makedonija'], serviceUntil: null,
    profile: { attack: 0.07, defense: -0.02, health: 0.05 },
    variants: [
      { name: 'Su-25K', year: 1988 }, { name: 'Su-25UBK', year: 1988 },
      { name: 'Su-25K remontovani', year: 2022 }
    ]
  },
  {
    key: 'air_mirage_f1', operators: ['Grčka'], serviceUntil: 2003,
    profile: { attack: 0.04, defense: 0, health: -0.02 },
    variants: [
      { name: 'Miraz F1CG', year: 1975 }, { name: 'Miraz F1BG', year: 1980 }
    ]
  },
  {
    key: 'air_mirage2000', operators: ['Grčka'], serviceUntil: null,
    profile: { attack: 0.06, defense: 0.03, health: -0.02 },
    variants: [
      { name: 'Miraz 2000EGM', year: 1988 }, { name: 'Miraz 2000BGM', year: 1988 },
      { name: 'Miraz 2000-5 Mk2', year: 2007 }
    ]
  },
  {
    key: 'air_f16', operators: ['Bugarska', 'Grčka', 'Rumunija', 'Turska'], serviceUntil: null,
    profile: { attack: 0.07, defense: 0.02, health: -0.02 },
    variants: [
      { name: 'F-16C/D Blok 30', year: 1987 }, { name: 'F-16C/D Blok 50+', year: 1997 },
      { name: 'F-16AM/BM MLU M6.5.2', year: 2016 }, { name: 'F-16 Blok 70', year: 2025 }
    ]
  },
  {
    key: 'air_g4', operators: ['Crna Gora', 'Srbija', 'Jugoslavija'], serviceUntil: null,
    profile: { attack: 0.01, defense: -0.02, health: -0.01 },
    variants: [
      { name: 'G-4 Super Galeb', year: 1983 }, { name: 'G-4T Super Galeb', year: 1991 },
      { name: 'G-4MD Super Galeb', year: 2015 }
    ]
  },
  {
    key: 'air_iar99', operators: ['Rumunija'], serviceUntil: null,
    profile: { attack: 0.01, defense: -0.01, health: -0.02 },
    variants: [
      { name: 'IAR-99 Standard', year: 1987 }, { name: 'IAR-99 Soim', year: 1998 },
      { name: 'IAR-99 SM', year: 2024 }
    ]
  },
  {
    key: 'air_rafale', operators: ['Grčka', 'Hrvatska', 'Srbija'], serviceUntil: null,
    profile: { attack: 0.09, defense: 0.05, health: 0.01 },
    variants: [{ name: 'Rafal F3-R', year: 2021 }, { name: 'Rafal F4.1', year: 2028 }]
  },
  {
    key: 'air_eurofighter', operators: ['Turska'], serviceUntil: null,
    profile: { attack: 0.09, defense: 0.05, health: 0 },
    variants: [
      { name: 'Jurofajter Tajfun Tranša 1', year: 2026 },
      { name: 'Jurofajter Tajfun Tranša 4', year: 2028 }
    ]
  },
  {
    key: 'air_f35', operators: ['Grčka', 'Rumunija'], serviceUntil: null,
    profile: { attack: 0.1, defense: 0.08, health: 0.02 },
    variants: [{ name: 'F-35A Lajtning II Blok 4', year: 2030 }]
  }
];

export { aircraftFamilies };
