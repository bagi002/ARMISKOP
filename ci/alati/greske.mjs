import path from 'node:path';
import { ROOT } from './fajlovi.mjs';

const escapeMessage = (text) => text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');

// U CI-ju ispisuje samo pale testove: čitljiv razlog i napomenu na liniji u PR-u.
export default async function* reportFailures(source) {
  for await (const { type, data } of source) {
    if (type === 'test:stderr') yield data.message;
    if (type !== 'test:fail' || data.todo || data.details?.error?.failureType === 'subtestsFailed') continue;
    const file = data.file ? path.relative(ROOT, data.file) : '';
    const cause = data.details?.error?.cause ?? data.details?.error;
    const message = String(cause?.stack ?? cause ?? 'nepoznata greška');
    yield `\n✖ ${data.name}\n  ${file}:${data.line}\n${message}\n`;
    yield `::error file=${file},line=${data.line ?? 1},title=Test je pao::${escapeMessage(`${data.name}\n${message.slice(0, 800)}`)}\n`;
  }
}
