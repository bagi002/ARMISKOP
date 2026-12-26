import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { ROOT } from './alati/fajlovi.mjs';

const files = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const eslint = new ESLint({
  cwd: ROOT, overrideConfigFile: fileURLToPath(new URL('./eslint.config.mjs', import.meta.url)), warnIgnored: false
});
const results = ESLint.getErrorResults(await eslint.lintFiles(files));
const formatter = await eslint.loadFormatter('stylish');
console.log((await formatter.format(results)) || 'Bez grešaka.');
if (process.env.GITHUB_ACTIONS) {
  for (const { filePath, messages } of results) {
    for (const { line, message, ruleId } of messages) {
      console.log(`::error file=${filePath.slice(ROOT.length + 1)},line=${line},title=${ruleId ?? 'eslint'}::${message.replaceAll('\n', ' ')}`);
    }
  }
}
if (results.length) process.exitCode = 1;
