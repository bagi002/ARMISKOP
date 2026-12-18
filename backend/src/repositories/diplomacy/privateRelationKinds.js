// Dogadjaji odnosa vezani za tajne razgovore oko nezavisnosti (Issue #374, REQ-SW-892): vide ih samo ucesnici,
// ne i ostali igraci u opstem pregledu diplomatije ni na stranici tudje drzave.
const PRIVATE_RELATION_KINDS = Object.freeze([
  'secession_coordination', 'secession_pact', 'secession_foreign_lobby', 'secession_lobby'
]);

export { PRIVATE_RELATION_KINDS };
