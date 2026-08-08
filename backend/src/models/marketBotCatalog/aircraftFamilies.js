const aircraftFamilies = [
  {
    key: 'meteor', profile: { attack: -0.03, defense: -0.02, health: 0.01 },
    variants: [
      { name: 'Gloster Meteor F.3', year: 1944 }, { name: 'Gloster Meteor F.4', year: 1946 },
      { name: 'Gloster Meteor F.8', year: 1950 }, { name: 'Gloster Meteor NF.14', year: 1954 }
    ]
  },
  {
    key: 'sabre', profile: { attack: 0.01, defense: 0, health: -0.01 },
    variants: [
      { name: 'F-86A Sablja', year: 1949 }, { name: 'F-86E Sablja', year: 1951 },
      { name: 'F-86F Sablja', year: 1952 }, { name: 'F-100D Super sablja', year: 1957 }
    ]
  },
  {
    key: 'mig', profile: { attack: 0.05, defense: -0.01, health: -0.02 },
    variants: [
      { name: 'MiG-15bis', year: 1950 }, { name: 'MiG-17F', year: 1952 },
      { name: 'MiG-21bis', year: 1972 }, { name: 'MiG-29SMT', year: 1998 },
      { name: 'MiG-35S', year: 2019 }
    ]
  },
  {
    key: 'phantom', profile: { attack: 0.06, defense: -0.01, health: 0.03 },
    variants: [
      { name: 'F-4B Fantom II', year: 1961 }, { name: 'F-4C Fantom II', year: 1963 },
      { name: 'F-4E Fantom II', year: 1967 }, { name: 'F-4EJ Kai Fantom II', year: 1989 }
    ]
  },
  {
    key: 'f16', profile: { attack: 0.07, defense: 0.01, health: -0.02 },
    variants: [
      { name: 'F-16A Borbeni soko', year: 1978 }, { name: 'F-16C Blok 30', year: 1987 },
      { name: 'F-16C Blok 50', year: 1991 }, { name: 'F-16V Blok 70', year: 2023 },
      { name: 'F-16X Blok 80', year: 2030 }
    ]
  },
  {
    key: 'flanker', profile: { attack: 0.08, defense: 0.01, health: 0.02 },
    variants: [
      { name: 'Su-27S', year: 1985 }, { name: 'Su-30SM', year: 2012 },
      { name: 'Su-35S', year: 2014 }, { name: 'Su-57', year: 2020 }
    ]
  },
  {
    key: 'mirage', profile: { attack: 0.05, defense: 0.01, health: -0.03 },
    variants: [
      { name: 'Miraz IIIE', year: 1964 }, { name: 'Miraz F1C', year: 1973 },
      { name: 'Miraz 2000-5', year: 1997 }, { name: 'Rafal F4', year: 2023 }
    ]
  },
  {
    key: 'hornet', profile: { attack: 0.06, defense: 0.02, health: 0 },
    variants: [
      { name: 'F/A-18A Strsljen', year: 1983 }, { name: 'F/A-18C Strsljen', year: 1987 },
      { name: 'F/A-18E Super strsljen', year: 2001 }, { name: 'F/A-18F Blok III', year: 2021 }
    ]
  },
  {
    key: 'f15', profile: { attack: 0.08, defense: 0.02, health: 0.02 },
    variants: [
      { name: 'F-15A Orao', year: 1976 }, { name: 'F-15C Orao', year: 1979 },
      { name: 'F-15E Udarni orao', year: 1989 }, { name: 'F-15EX Orao II', year: 2021 }
    ]
  },
  {
    key: 'gripen', profile: { attack: 0.05, defense: 0.03, health: -0.03 },
    variants: [
      { name: 'JAS 39A Gripen', year: 1996 }, { name: 'JAS 39C Gripen', year: 2002 },
      { name: 'JAS 39E Gripen', year: 2019 }, { name: 'JAS 39F Gripen', year: 2027 }
    ]
  },
  {
    key: 'eurofighter', profile: { attack: 0.07, defense: 0.03, health: -0.01 },
    variants: [
      { name: 'Jurofajter Tajfun serija 1', year: 2003 }, { name: 'Tajfun serija 2', year: 2008 },
      { name: 'Tajfun serija 3A', year: 2014 }, { name: 'Tajfun serija 4', year: 2027 }
    ]
  },
  {
    key: 'century_jets', profile: { attack: 0.03, defense: -0.04, health: -0.03 },
    variants: [
      { name: 'F-84G Tanderdzet', year: 1952 }, { name: 'F-89 Skorpion', year: 1954 },
      { name: 'F-101 Vudu', year: 1957 }, { name: 'F-105 Gromovnik', year: 1960 }
    ]
  },
  {
    key: 'sukhoi_strike', profile: { attack: 0.08, defense: -0.01, health: 0.03 },
    variants: [
      { name: 'Su-7B', year: 1959 }, { name: 'Su-17M', year: 1972 },
      { name: 'Su-24M', year: 1983 }, { name: 'Su-34', year: 2014 }
    ]
  },
  {
    key: 'harrier', profile: { attack: 0.04, defense: 0.01, health: 0.01 },
    variants: [
      { name: 'Hoker Hanter F.6', year: 1956 }, { name: 'Herijer GR.1', year: 1969 },
      { name: 'Si Herijer FRS.1', year: 1980 }, { name: 'Herijer II GR.9', year: 2003 }
    ]
  },
  {
    key: 'tornado', profile: { attack: 0.07, defense: 0.01, health: 0.02 },
    variants: [
      { name: 'Tornado IDS', year: 1979 }, { name: 'Tornado ADV', year: 1986 },
      { name: 'Tornado GR4', year: 1998 }, { name: 'Tornado ECR', year: 2005 }
    ]
  },
  {
    key: 'yugo_jets', profile: { attack: 0.03, defense: -0.02, health: 0 },
    variants: [
      { name: 'G-2 Galeb', year: 1965 }, { name: 'J-21 Jastreb', year: 1968 },
      { name: 'J-22 Orao', year: 1978 }, { name: 'G-4 Super Galeb', year: 1983 }
    ]
  },
];

export { aircraftFamilies };
