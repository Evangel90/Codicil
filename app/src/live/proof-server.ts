// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 The Codicil Authors
//
// Where this browser's proofs are made.
//
// A proof server is given each proof's private inputs: passkey signatures,
// salts, the heirs' and guardians' secrets. One on the person's own computer
// keeps them there, which is why it is the default and Midnight's
// convention. A hosted one saves installing Docker, at the price of trusting
// whoever runs it; `deploy/proof-server` is how to run one. The person chooses,
// and the app says what the choice means.

import { LOCAL_PROOF_SERVER } from './wallet.js';

export type ProofServerChoice =
  /** What the wallet names, or this computer's if it names none. */
  | { kind: 'local' }
  /** The one this copy of the app was built to offer (`VITE_HOSTED_PROOF_SERVER`). */
  | { kind: 'hosted' }
  | { kind: 'custom'; url: string };

export const PROOF_SERVER_KEY = 'codicil.proofServer';

/** The hosted proof server this build offers, if any. */
export const HOSTED_PROOF_SERVER: string | undefined = (() => {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  const url = env?.VITE_HOSTED_PROOF_SERVER?.trim();
  return url ? url.replace(/\/+$/, '') : undefined;
})();

interface KeyValue { getItem(k: string): string | null; setItem(k: string, v: string): void }

const storage = (): KeyValue | undefined => {
  try { return globalThis.localStorage; } catch { return undefined; }
};

export function loadProofServerChoice(store: KeyValue | undefined = storage(), hosted = HOSTED_PROOF_SERVER): ProofServerChoice {
  let raw: string | null = null;
  try { raw = store?.getItem(PROOF_SERVER_KEY) ?? null; } catch { /* storage is off */ }
  if (!raw) return { kind: 'local' };
  try {
    const c = JSON.parse(raw) as ProofServerChoice;
    if (c.kind === 'hosted') return hosted ? c : { kind: 'local' };
    if (c.kind === 'custom' && typeof c.url === 'string') return { kind: 'custom', url: proofServerUrl(c.url) };
  } catch { /* a choice this version cannot read: fall back to the default */ }
  return { kind: 'local' };
}

export function saveProofServerChoice(choice: ProofServerChoice, store: KeyValue | undefined = storage()): void {
  try { store?.setItem(PROOF_SERVER_KEY, JSON.stringify(choice)); } catch { /* storage is off: the choice lasts this visit */ }
}

/** The address proofs go to. */
export function resolveProofServer(choice: ProofServerChoice, walletUri: string | undefined, hosted = HOSTED_PROOF_SERVER): string {
  if (choice.kind === 'custom') return choice.url;
  if (choice.kind === 'hosted' && hosted) return hosted;
  return walletUri ?? LOCAL_PROOF_SERVER;
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * A proof server address someone typed, checked. It must be https, because a
 * page served over https may not call http (and the private inputs should
 * not cross the internet in the clear); this computer's may be http.
 */
export function proofServerUrl(text: string): string {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    throw new Error('That is not a web address. It should look like https://prover.example.com');
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOOPBACK.has(url.hostname))) {
    throw new Error('A proof server on another computer must use https://. Only one on this computer (localhost) may use http://.');
  }
  if (url.search || url.hash) throw new Error('Leave out anything after the address: no ? or #.');
  return url.href.replace(/\/+$/, '');
}

/** "this computer", "Codicil's hosted proof server", or the server's host name. */
export function describeProofServer(url: string | undefined, hosted = HOSTED_PROOF_SERVER): string {
  if (!url) return 'this computer';
  if (hosted && url.replace(/\/+$/, '') === hosted) return "Codicil's hosted proof server";
  try {
    const host = new URL(url).hostname;
    return LOOPBACK.has(host) ? 'this computer' : host;
  } catch {
    return url;
  }
}

export const isLocalProofServer = (url: string | undefined): boolean => describeProofServer(url, undefined) === 'this computer';
