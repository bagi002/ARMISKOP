const armoredVehicleFamilies = [
  {
    key: 'universal_carrier', profile: { attack: -0.08, defense: -0.03, health: -0.02 },
    variants: [
      { name: 'Univerzalni transporter Mk I', year: 1939 }, { name: 'Univerzalni transporter Mk II', year: 1941 },
      { name: 'Univerzalni transporter Mk III', year: 1943 }, { name: 'Vindzor transporter Mk IV', year: 1944 }
    ]
  },
  {
    key: 'm3_half_track', profile: { attack: -0.04, defense: -0.01, health: 0.01 },
    variants: [
      { name: 'M2 polugusenicno vozilo', year: 1940 }, { name: 'M3 polugusenicar', year: 1941 },
      { name: 'M3A1 polugusenicar', year: 1943 }, { name: 'M5A1 polugusenicar', year: 1944 }
    ]
  },
  {
    key: 'btr', profile: { attack: -0.02, defense: 0.01, health: 0 },
    variants: [
      { name: 'BTR-40', year: 1950 }, { name: 'BTR-60PB', year: 1966 },
      { name: 'BTR-80', year: 1986 }, { name: 'BTR-82A', year: 2013 }
    ]
  },
  {
    key: 'm113', profile: { attack: -0.05, defense: 0.02, health: 0.04 },
    variants: [
      { name: 'M113 oklopni transporter', year: 1960 }, { name: 'M113A1', year: 1964 },
      { name: 'M113A2', year: 1979 }, { name: 'M113A3', year: 1987 }
    ]
  },
  {
    key: 'bmp', profile: { attack: 0.05, defense: -0.01, health: 0.01 },
    variants: [
      { name: 'BMP-1', year: 1966 }, { name: 'BMP-2', year: 1980 },
      { name: 'BMP-3', year: 1987 }, { name: 'Kurganec-25 BVP', year: 2025 }
    ]
  },
  {
    key: 'bradley', profile: { attack: 0.04, defense: 0.04, health: 0.02 },
    variants: [
      { name: 'M2 Bredli', year: 1981 }, { name: 'M2A2 ODS Bredli', year: 1996 },
      { name: 'M2A3 Bredli', year: 2000 }, { name: 'M2A4 Bredli', year: 2022 }
    ]
  },
  {
    key: 'lav', profile: { attack: 0.02, defense: -0.02, health: 0.03 },
    variants: [
      { name: 'LAV-25', year: 1983 }, { name: 'LAV-25A1', year: 1996 },
      { name: 'LAV-25A2', year: 2007 }, { name: 'Strajker Dragun', year: 2018 }
    ]
  },
  {
    key: 'piranha', profile: { attack: 0, defense: 0.02, health: 0.04 },
    variants: [
      { name: 'Pirana I', year: 1972 }, { name: 'Pirana IIIH', year: 1996 },
      { name: 'Pirana V', year: 2015 }, { name: 'Pirana V teski BVP', year: 2028 }
    ]
  },
  {
    key: 'cv90', profile: { attack: 0.05, defense: 0.03, health: 0.02 },
    variants: [
      { name: 'CV9040A', year: 1991 }, { name: 'CV9040B', year: 1997 },
      { name: 'CV9035 Mk III', year: 2007 }, { name: 'CV90 Mk IV', year: 2023 }
    ]
  },
  {
    key: 'boxer', profile: { attack: 0.03, defense: 0.05, health: 0.05 },
    variants: [
      { name: 'Bokser A1', year: 2009 }, { name: 'Bokser A2', year: 2015 },
      { name: 'Bokser izvidjacki blok II', year: 2023 }, { name: 'Bokser RCT30', year: 2027 }
    ]
  },
  {
    key: 'patria_amv', profile: { attack: 0.02, defense: 0.03, health: 0.06 },
    variants: [
      { name: 'Patria XA-180', year: 1983 }, { name: 'Patria XA-203', year: 1990 },
      { name: 'Patria AMV', year: 2004 }, { name: 'Patria AMV XP', year: 2017 }
    ]
  },
  {
    key: 'fv_series', profile: { attack: 0.01, defense: 0.03, health: 0.02 },
    variants: [
      { name: 'FV432 Trojan', year: 1963 }, { name: 'FV510 Vorior', year: 1988 },
      { name: 'Ajaks', year: 2020 }, { name: 'Ajaks Mk 2', year: 2031 }
    ]
  },
  {
    key: 'yugo_apc', profile: { attack: 0.01, defense: 0.02, health: 0.02 },
    variants: [
      { name: 'M-60P', year: 1965 }, { name: 'BOV-VP', year: 1983 },
      { name: 'BVP M-80A', year: 1985 }, { name: 'Lazar 3', year: 2017 }
    ]
  },
  {
    key: 'marder', profile: { attack: 0.03, defense: 0.04, health: 0.03 },
    variants: [
      { name: 'Marder 1A1', year: 1971 }, { name: 'Marder 1A3', year: 1989 },
      { name: 'Puma IFV', year: 2015 }, { name: 'Puma S1', year: 2027 }
    ]
  },
  {
    key: 'chinese_apc', profile: { attack: 0.02, defense: 0.02, health: 0.03 },
    variants: [
      { name: 'Tip 63 transporter', year: 1963 }, { name: 'Tip 89 transporter', year: 1990 },
      { name: 'ZBD-04', year: 2006 }, { name: 'ZBD-04A', year: 2015 }
    ]
  },
  {
    key: 'mrap', profile: { attack: -0.02, defense: 0.06, health: 0.03 },
    variants: [
      { name: 'Kasper MRAP', year: 1980 }, { name: 'RG-31 Nijala', year: 1996 },
      { name: 'MaxxPro MRAP', year: 2007 }, { name: 'Oskoss M-ATV', year: 2013 }
    ]
  },
];

export { armoredVehicleFamilies };
