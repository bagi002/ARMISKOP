#!/usr/bin/env node
// Dotjeruje tekst jednog Issue-a uz GitHub Copilot CLI (REQ-SW-1474): node ci/tiket.mjs BROJ
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildIssue, buildPrompt, parseReply, skipReason } from './alati/tiket.mjs';

const number = Number(process.argv[2]);
const { GITHUB_REPOSITORY: repo, GITHUB_TOKEN: token, COPILOT_GITHUB_TOKEN: copilotToken, COPILOT_MODEL: model } = process.env;
if (!Number.isInteger(number) || number < 1 || !repo || !token) throw new Error('Potrebni su broj Issue-a, GITHUB_REPOSITORY i GITHUB_TOKEN.');

async function github(method, body) {
  const response = await fetch(`https://api.github.com/repos/${repo}/issues/${number}`, {
    method, headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json' }, body: body && JSON.stringify(body)
  });
  if (!response.ok) throw new Error(`GitHub ${method} ${response.status}: ${await response.text()}`);
  const issue = await response.json();
  return { title: issue.title, body: issue.body ?? '', isPull: Boolean(issue.pull_request) };
}

// Copilot radi u praznom folderu, bez alata i bez tokena repozitorijuma; dobija samo tekst prijave.
function askCopilot(prompt) {
  const home = mkdtempSync(join(tmpdir(), 'tiket-'));
  return execFileSync('copilot', [
    '-p', prompt, '-s', '--no-color', '--no-ask-user', '--no-auto-update', '--no-custom-instructions', '--disable-builtin-mcps',
    '--deny-tool=shell', '--deny-tool=write', '--deny-tool=read', '--deny-tool=url', `--model=${model || 'auto'}`
  ], { cwd: home, env: { PATH: process.env.PATH, HOME: home, COPILOT_GITHUB_TOKEN: copilotToken }, encoding: 'utf8', timeout: 180_000 });
}

const issue = await github('GET');
const skip = issue.isPull ? 'ovo je PR' : skipReason(issue);
if (skip) {
  console.log(`Preskočeno: ${skip}.`);
} else {
  const next = buildIssue(issue, parseReply(askCopilot(buildPrompt(issue)), issue));
  const current = await github('GET');
  if (current.title !== issue.title || current.body !== issue.body) {
    console.log('Preskočeno: Issue je u međuvremenu izmijenjen.');
  } else {
    await github('PATCH', next);
    console.log(`Issue #${number} je dotjeran: ${next.title}`);
  }
}
