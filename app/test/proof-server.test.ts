// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import {
  describeProofServer, isLocalProofServer, loadProofServerChoice, PROOF_SERVER_KEY, proofServerUrl,
  resolveProofServer, saveProofServerChoice,
} from '../src/live/proof-server.js';
import { vaultArtifactsUrl } from '../src/live/zk-artifacts.js';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const HOSTED = 'https://prover.codicil.example';

describe('where proofs are made', () => {
  it('is this computer unless the person chose otherwise', () => {
    expect(loadProofServerChoice(memory(), HOSTED)).toEqual({ kind: 'local' });
    expect(resolveProofServer({ kind: 'local' }, undefined, HOSTED)).toBe('http://localhost:6300');
    expect(resolveProofServer({ kind: 'local' }, 'http://127.0.0.1:6301', HOSTED)).toBe('http://127.0.0.1:6301');
  });

  it('remembers a choice', () => {
    const s = memory();
    saveProofServerChoice({ kind: 'custom', url: 'https://p.example.org' }, s);
    expect(loadProofServerChoice(s, HOSTED)).toEqual({ kind: 'custom', url: 'https://p.example.org' });
    saveProofServerChoice({ kind: 'hosted' }, s);
    expect(resolveProofServer(loadProofServerChoice(s, HOSTED), 'http://localhost:6300', HOSTED)).toBe(HOSTED);
  });

  it('falls back to this computer when the hosted one is gone from the build, or the choice is unreadable', () => {
    const s = memory();
    saveProofServerChoice({ kind: 'hosted' }, s);
    expect(loadProofServerChoice(s, undefined)).toEqual({ kind: 'local' });
    s.setItem(PROOF_SERVER_KEY, '{nope');
    expect(loadProofServerChoice(s, HOSTED)).toEqual({ kind: 'local' });
    s.setItem(PROOF_SERVER_KEY, JSON.stringify({ kind: 'custom', url: 'http://evil.example' }));
    expect(loadProofServerChoice(s, HOSTED)).toEqual({ kind: 'local' });
  });

  it('accepts https anywhere and http only on this computer', () => {
    expect(proofServerUrl(' https://prover.example.com/ ')).toBe('https://prover.example.com');
    expect(proofServerUrl('https://example.com/prover/')).toBe('https://example.com/prover');
    expect(proofServerUrl('http://localhost:6300')).toBe('http://localhost:6300');
    expect(() => proofServerUrl('http://prover.example.com')).toThrow(/https/);
    expect(() => proofServerUrl('prover.example.com')).toThrow(/web address/);
    expect(() => proofServerUrl('https://p.example.com/?token=1')).toThrow(/\?/);
  });

  it('names the server in words', () => {
    expect(describeProofServer('http://localhost:6300', HOSTED)).toBe('this computer');
    expect(describeProofServer(`${HOSTED}/`, HOSTED)).toBe("Codicil's hosted proof server");
    expect(describeProofServer('https://p.example.org', HOSTED)).toBe('p.example.org');
    expect(isLocalProofServer('http://127.0.0.1:6300')).toBe(true);
    expect(isLocalProofServer(HOSTED)).toBe(false);
  });
});

describe('where the proving keys come from', () => {
  it('is beside the app unless the build names another address', () => {
    expect(vaultArtifactsUrl('http://localhost:5173', undefined)).toBe('http://localhost:5173/zk/codicil_vault');
    expect(vaultArtifactsUrl('https://app.example', 'https://keys.example/zk')).toBe('https://keys.example/zk/codicil_vault');
    expect(vaultArtifactsUrl('https://app.example', 'https://keys.example/zk/')).toBe('https://keys.example/zk/codicil_vault');
  });
});
