// Porodica naoruzanja (REQ-SW-1488): korijen naziva, uloga i verzije sa godinom pojave, od starije ka novijoj.
// versions je { naziv: godina } ili samo godina kad porodica ima jednu verziju sa nazivom korijena.
function family(root, role, versions) {
  const entries = typeof versions === 'number' ? { [root]: versions } : versions;
  return Object.freeze({ root, role, versions: Object.freeze(Object.keys(entries)), years: Object.freeze(Object.values(entries)) });
}

export { family };
