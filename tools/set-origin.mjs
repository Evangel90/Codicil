#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 The Codicil Authors
//
// Points the vault at the web address the app will be served from.
//
// A passkey signs the page's address (its origin), and the vault checks that
// signature inside a circuit, where every size is fixed. So the vault is
// compiled for one origin's length (docs/DECISIONS.md, D12). This script
// rewrites the three places that say which:
//
//   contracts/src/codicil_vault.compact   import "lib/WebAuthn"<short, long>
//   sdk/src/config.ts                     DEFAULT_ORIGIN, DEFAULT_RP_ID,
//                                         COMPILED_CLIENT_DATA_LENGTHS
//
// The repository stays on http://localhost:5173. Run this in a separate
// checkout made for the hosted build, then compile and build there:
//
//   node tools/set-origin.mjs https://use-codicil.vercel.app
//   npm run compile && npm run build
//
// The test fixtures recorded with a real Touch ID were made at
// localhost:5173, so the tests that replay them fail under any other origin.

import { readFileSync, writeFileSync } from 'node:fs';

const LOOPBACK = new Set(['localhost', '127.0.0.1']);

/** The origin and the two clientDataJSON lengths it gives (see contracts/src/lib/WebAuthn.compact). */
export function originSettings(text) {
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new Error(`not a web address: ${text}`);
  }
  if (url.origin !== text.replace(/\/+$/, '')) {
    throw new Error(`give the origin only, with no path: ${url.origin}`);
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOOPBACK.has(url.hostname))) {
    throw new Error('passkeys need https (or http on localhost)');
  }
  const short = 113 + Buffer.byteLength(url.origin);
  return { origin: url.origin, rpId: url.hostname, short, long: short + 109 };
}

/** Apply each [pattern, replacement] to `source`. Every pattern must match exactly once. */
export function rewrite(source, edits, name = 'the file') {
  let out = source;
  for (const [pattern, replacement] of edits) {
    const found = out.match(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`)) ?? [];
    if (found.length !== 1) throw new Error(`${name}: expected one match for ${pattern}, found ${found.length}`);
    out = out.replace(pattern, replacement);
  }
  return out;
}

export const vaultEdits = (s) => [
  [/^import "lib\/WebAuthn"<\d+, \d+>;$/m, `import "lib/WebAuthn"<${s.short}, ${s.long}>;`],
  [/^(\/\/ <113 \+ len\(origin\), 222 \+ len\(origin\)>\. ).* → <\d+, \d+>\.$/m, `$1${s.origin} → <${s.short}, ${s.long}>.`],
];

export const configEdits = (s) => [
  [/^export const DEFAULT_ORIGIN = '[^']*';$/m, `export const DEFAULT_ORIGIN = '${s.origin}';`],
  [/^export const DEFAULT_RP_ID = '[^']*';$/m, `export const DEFAULT_RP_ID = '${s.rpId}';`],
  [
    /^export const COMPILED_CLIENT_DATA_LENGTHS = \{ short: \d+, long: \d+ \} as const;$/m,
    `export const COMPILED_CLIENT_DATA_LENGTHS = { short: ${s.short}, long: ${s.long} } as const;`,
  ],
];

function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error('usage: node tools/set-origin.mjs <origin>   e.g. https://use-codicil.vercel.app');
    process.exit(2);
  }
  const s = originSettings(arg);
  const files = [
    [new URL('../contracts/src/codicil_vault.compact', import.meta.url), vaultEdits(s)],
    [new URL('../sdk/src/config.ts', import.meta.url), configEdits(s)],
  ];
  // Work out every file before writing any, so a mismatch changes nothing.
  const results = files.map(([file, edits]) => [file, rewrite(readFileSync(file, 'utf8'), edits, file.pathname)]);
  for (const [file, text] of results) writeFileSync(file, text);
  console.log(`vault set to ${s.origin}: passkey lengths <${s.short}, ${s.long}>, relying party ${s.rpId}`);
  console.log('now compile the contracts and build the app');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    main();
  } catch (e) {
    console.error(`set-origin: ${e.message}`);
    process.exit(1);
  }
}
