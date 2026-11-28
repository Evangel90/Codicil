// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 The Codicil Authors
//
// Sealed messages and files in live mode (docs/DECISIONS.md D20, D21, D22),
// on the in-memory chain with a store in memory standing in for the test
// network's storage. The owner adds a seal register beside the vault, seals a
// file for an heir who made their own key, and sends follow-ups; after the
// release the guardians' apps hand over by themselves and the heir's app
// opens the file by itself. Every person is a store with its own keyring.

import { describe, expect, it } from 'vitest';
import { Phase } from '@codicil/contracts/vault';
import { BlobError, deriveFromRoot, keeperCommitment, memoryBlobStore, newRecoveryCode, recoveryCodeToText, sealOn, type BlobStore } from '@codicil/sdk';
import { hashVerifierKey } from '@midnight-ntwrk/midnight-js/types';
import { MemoryHost } from '../src/demo/chain.js';
import { keysByLocation, type KeySource } from '../src/live/prover.js';
import { approveWithPasskey, createDemoPasskey } from '../src/demo/passkey.js';
import { encodeJson, fromHex, toHex } from '../src/live/codec.js';
import { readWithCode } from '../src/live/keyring.js';
import { memoryStorage, type GuardianRecord, type HeirRecord, type OwnerRecord } from '../src/live/records.js';
import {
  DAY, LiveStore, type GuardianView, type HeirView, type InvitedView, type OwnerView, type VaultDraft,
} from '../src/live/store.js';

const T0 = 1_800_000_000;
const passkeys = { approve: approveWithPasskey };
const TIMERS = { every: 30 * DAY, window: 14 * DAY, grace: 0, testing: false };
const MAX = 64 * 1024;

/** The test network's storage, shared by everyone, with a way to lose a file as the sandbox does after three days. */
function sharedStore() {
  const inner = memoryBlobStore('arweave-sandbox');
  const purged = new Set<string>();
  const ids: string[] = [];
  const store: BlobStore = {
    name: inner.name,
    lasts: 'about three days',
    async put(bytes) { const id = await inner.put(bytes); ids.push(id); return id; },
    async get(id) {
      if (purged.has(id)) throw new BlobError('not found', 'This file is not on the test network. The test network deletes files after about three days.');
      return inner.get(id);
    },
  };
  return { store, ids, purge: (id: string) => purged.add(id) };
}

async function browser(host: MemoryHost, files: { store: BlobStore; maxBytes: number }) {
  const storage = memoryStorage();
  const store = new LiveStore({ storage, passkeys, rpId: 'localhost', files });
  const bytes = newRecoveryCode();
  await store.setUp({ code: bytes });
  await store.attach(host);
  return { store, storage, code: recoveryCodeToText(bytes) };
}

async function family() {
  const host = new MemoryHost(T0);
  const blobs = sharedStore();
  const files = { store: blobs.store, maxBytes: MAX };
  const owner = await browser(host, files);
  const people = {
    tunde: await browser(host, files), sade: await browser(host, files),
    bello: await browser(host, files), kemi: await browser(host, files), okon: await browser(host, files),
  };
  const ask = async (who: { store: LiveStore }, role: 'heir' | 'guardian', name: string) => {
    await who.store.join(owner.store.makeInvitation(role, name, 'Ngozi Adeyemi'));
    return (who.store.getSnapshot().active as InvitedView).reply;
  };
  const draft: VaultDraft = {
    ownerName: 'Ngozi Adeyemi', keys: 'theirs', timers: TIMERS, threshold: 2,
    heirs: [{ name: 'Tunde', sharePct: 60, reply: await ask(people.tunde, 'heir', 'Tunde') }, { name: 'Sade', sharePct: 40, reply: await ask(people.sade, 'heir', 'Sade') }],
    guardians: ['Dr. Bello', 'Aunt Kemi', 'Mr. Okon'],
    guardianReplies: [await ask(people.bello, 'guardian', 'Dr. Bello'), await ask(people.kemi, 'guardian', 'Aunt Kemi'), await ask(people.okon, 'guardian', 'Mr. Okon')],
  };
  expect(await owner.store.createVault(draft, createDemoPasskey())).toBe(true);
  const view = () => owner.store.getSnapshot().active as OwnerView;
  // Everyone gets their letter.
  await people.tunde.store.join(await owner.store.sealedLetter(view().heirs[0].id));
  await people.sade.store.join(await owner.store.sealedLetter(view().heirs[1].id));
  await people.bello.store.join(await owner.store.sealedLetter(view().guardians[0].id));
  await people.kemi.store.join(await owner.store.sealedLetter(view().guardians[1].id));
  await people.okon.store.join(await owner.store.sealedLetter(view().guardians[2].id));
  return { host, blobs, owner, people, view };
}

const done = (s: LiveStore) => s.dismissTx();
const pdf = (n: number) => ({ name: 'deed.pdf', type: 'application/pdf', bytes: Uint8Array.from({ length: n }, (_, i) => (i * 31 + 7) % 251) });

/** Guardians vote, the challenge window passes, and someone releases the will. */
async function release(host: MemoryHost, people: Awaited<ReturnType<typeof family>>['people']) {
  for (const g of [people.bello, people.kemi]) {
    expect(await g.store.vote()).toBe(true);
    done(g.store);
  }
  host.advance(14 * DAY + 1);
  expect(await people.sade.store.release()).toBe(true);
  done(people.sade.store);
}

describe('a seal register beside a live vault', () => {
  it('is added by the owner, kept by a secret from the owner\'s root, and proved to be the owner\'s', async () => {
    const { host, owner, view } = await family();
    expect(view().register).toBeUndefined();
    expect(view().sealProblem).toMatch(/Add a seal register first/);
    expect(await owner.store.addRegister()).toBe(true);
    done(owner.store);
    const reg = view().register!;
    expect(reg).toMatchObject({ state: 'ready', provesOwner: true, seals: 0 });
    expect(view().sealProblem).toBeUndefined();
    expect(view().recipients.map((p) => p.name)).toEqual(['Tunde', 'Sade']);

    // The keeper secret is never stored: the register holds the commitment the root gives.
    await owner.store.saved();
    const [record] = (await readWithCode(owner.storage.text!, owner.code)).records as OwnerRecord[];
    expect(record.register?.deployment.complete).toBe(true);
    expect(encodeJson(record)).not.toContain('keeper');
    const root = (owner.store as unknown as { root: Uint8Array }).root;
    const register = await host.openRegister(reg.address, view().vault!.address);
    expect(toHex(register.ledger.keeperCommit)).toBe(toHex(keeperCommitment(deriveFromRoot(root, `keeper:${record.id}`))));

    // Adding it again does nothing new: it is finished.
    expect(await owner.store.addRegister()).toBe(true);
    done(owner.store);
    expect(view().register?.address).toBe(reg.address);
  });

  it('seals a file for an heir who joined by reply, and pieces for each guardian, and names nobody on the chain', async () => {
    const { host, owner, people, view, blobs } = await family();
    await owner.store.addRegister();
    done(owner.store);
    const file = pdf(20_000);
    expect(await owner.store.sealFor({ heirId: view().heirs[0].id, text: 'The deed is in the blue folder.', file })).toBe(true);
    done(owner.store);
    const [note] = view().sealed;
    expect(note).toMatchObject({ name: 'Tunde', textChars: 31, file: { name: 'deed.pdf', size: 20_000 } });
    expect(note.letters.map((l) => [l.to, l.name])).toEqual([['heir', 'Tunde'], ['guardian', 'Dr. Bello'], ['guardian', 'Aunt Kemi'], ['guardian', 'Mr. Okon']]);
    expect(blobs.ids).toHaveLength(1);

    // On the chain: two fingerprints and their commitments. No name, no box key, nothing of Tunde's.
    const register = await host.openRegister(view().register!.address, view().vault!.address);
    expect(register.ledger.seals.size()).toBe(2n);
    expect(register.ledger.pieceChecks.size()).toBe(6n);
    const fingerprints = (owner.store as unknown as { records: OwnerRecord[] }).records[0].sealed![0].fingerprints;
    expect(fingerprints.every((f) => sealOn(register.ledger, fromHex(f))?.needed === 2n)).toBe(true);

    // Each follow-up opens only for its person.
    await expect(people.sade.store.join(note.letters[0].text)).rejects.toThrow(/invitation this browser has not seen/);
    await expect(people.tunde.store.join(note.letters[1].text)).rejects.toThrow(/invitation this browser has not seen/);
    for (const [who, letter] of [[people.tunde, note.letters[0]], [people.bello, note.letters[1]], [people.kemi, note.letters[2]], [people.okon, note.letters[3]]] as const) {
      await who.store.join(letter.text);
    }
    // A second copy changes nothing.
    await people.tunde.store.join(note.letters[0].text);
    const tunde = people.tunde.store.getSnapshot().active as HeirView;
    expect(tunde.messages).toHaveLength(1);
    expect(tunde.messages[0]).toMatchObject({ state: 'sealed', hasText: true, hasFile: true, needed: 2 });
    expect((people.bello.store.getSnapshot().active as GuardianView).pieces).toEqual({ messages: 1, total: 2, handed: 0 });
    // A guardian holds pieces, not the heir's half: the follow-up they keep cannot open anything alone.
    await people.bello.store.saved();
    const [bello] = (await readWithCode(people.bello.storage.text!, people.bello.code)).records as GuardianRecord[];
    expect(bello.pieces).toHaveLength(2);
    expect(encodeJson(bello)).not.toContain('recipientHalf');
  });

  it('before the release: nothing opens, and a guardian\'s pieces are refused', async () => {
    const { host, owner, people, view } = await family();
    await owner.store.addRegister();
    done(owner.store);
    await owner.store.sealFor({ heirId: view().heirs[0].id, text: 'Not yet.' });
    done(owner.store);
    const [note] = view().sealed;
    await people.tunde.store.join(note.letters[0].text);
    await people.bello.store.join(note.letters[1].text);

    expect(await people.bello.store.autoHandOver()).toBe(false);
    expect(await people.bello.store.handOver()).toBe(false);
    expect(people.bello.store.getSnapshot().tx?.message).toMatch(/has not been released, so the register would refuse/);
    done(people.bello.store);

    // The register itself refuses too, even from a caller who skips the app's check.
    const register = await host.openRegister(view().register!.address, view().vault!.address);
    const [g] = (people.bello.store as unknown as { records: GuardianRecord[] }).records;
    await expect(register.call('handOver', {}, g.pieces![0].fingerprint, BigInt(g.pieces![0].x), g.pieces![0].y)).rejects.toThrow(/vault not released/);
    expect(register.ledger.handedOver.isEmpty()).toBe(true);

    await people.tunde.store.openMessages();
    expect((people.tunde.store.getSnapshot().active as HeirView).messages[0]).toMatchObject({ state: 'sealed' });
  });

  it('after the release, guardians\' apps hand over by themselves, once, and the heir\'s app opens the same bytes', async () => {
    const { host, owner, people, view } = await family();
    await owner.store.addRegister();
    done(owner.store);
    const file = pdf(30_001);
    await owner.store.sealFor({ heirId: view().heirs[0].id, text: 'With love, and the deed.', file });
    done(owner.store);
    const [note] = view().sealed;
    for (const [who, letter] of [[people.tunde, note.letters[0]], [people.bello, note.letters[1]], [people.kemi, note.letters[2]], [people.okon, note.letters[3]]] as const) {
      await who.store.join(letter.text);
    }
    await release(host, people);

    // Every guardian's app that is open notices the release on its own: one hand-over each, two pieces each.
    await people.bello.store.idle();
    await people.kemi.store.idle();
    await people.okon.store.idle();
    expect(people.bello.store.getSnapshot().tx).toMatchObject({ title: 'Handing over your pieces', status: 'done' });
    expect((people.bello.store.getSnapshot().active as GuardianView).pieces).toEqual({ messages: 1, total: 2, handed: 2 });
    expect((people.kemi.store.getSnapshot().active as GuardianView).pieces.handed).toBe(2);
    const register = await host.openRegister(view().register!.address, view().vault!.address);
    expect(register.ledger.handedOver.size()).toBe(6n);

    // Opened again, Bello's app does not send anything a second time.
    done(people.bello.store);
    await people.bello.store.select((people.bello.store.getSnapshot().activeId)!);
    await people.bello.store.idle();
    expect(await people.bello.store.autoHandOver()).toBe(false);
    expect(people.bello.store.getSnapshot().tx).toBeUndefined();
    expect(register.ledger.handedOver.size()).toBe(6n);

    // Tunde's app collects the pieces, fetches the body, checks it and opens it.
    await people.tunde.store.openMessages();
    await people.tunde.store.idle();
    const [m] = (people.tunde.store.getSnapshot().active as HeirView).messages;
    expect(m).toMatchObject({ state: 'open', text: 'With love, and the deed.', have: 2, needed: 2 });
    expect(m.file?.name).toBe('deed.pdf');
    expect(m.file?.type).toBe('application/pdf');
    expect(toHex(m.file!.bytes)).toBe(toHex(file.bytes));
    expect(view().vault?.phase).toBe(Phase.released);

    // And nothing new can be sealed now.
    expect(view().sealProblem).toMatch(/has been released/);
  });

  it('says plainly when the file was deleted from the test network', async () => {
    const { host, owner, people, view, blobs } = await family();
    await owner.store.addRegister();
    done(owner.store);
    await owner.store.sealFor({ heirId: view().heirs[1].id, file: pdf(5_000) });
    done(owner.store);
    const [note] = view().sealed;
    for (const [who, letter] of [[people.sade, note.letters[0]], [people.bello, note.letters[1]], [people.kemi, note.letters[2]]] as const) {
      await who.store.join(letter.text);
    }
    blobs.purge(blobs.ids[0]);
    await release(host, people);
    await people.bello.store.idle();
    await people.kemi.store.idle();
    await people.sade.store.openMessages();
    const [m] = (people.sade.store.getSnapshot().active as HeirView).messages;
    expect(m.state).toBe('gone');
    expect(m.problem).toMatch(/deletes files after about three days/);
  });

  it('refuses a file larger than the storage takes, and says why, before anything is sent', async () => {
    const { owner, view, blobs, host } = await family();
    await owner.store.addRegister();
    done(owner.store);
    expect(await owner.store.sealFor({ heirId: view().heirs[0].id, file: pdf(MAX) })).toBe(false);
    expect(owner.store.getSnapshot().tx?.message).toMatch(/once sealed. The test network's free storage takes files up to 64 KB/);
    done(owner.store);
    expect(blobs.ids).toHaveLength(0);
    const register = await host.openRegister(view().register!.address, view().vault!.address);
    expect(register.ledger.seals.isEmpty()).toBe(true);
    expect(view().sealed).toEqual([]);
  });

  it('a follow-up that arrives before the letter is kept and moves to the heir\'s record', async () => {
    const host = new MemoryHost(T0);
    const files = { store: sharedStore().store, maxBytes: MAX };
    const owner = await browser(host, files);
    const tunde = await browser(host, files);
    const kemi = await browser(host, files);
    const reply = async (who: { store: LiveStore }, role: 'heir' | 'guardian', name: string) => {
      await who.store.join(owner.store.makeInvitation(role, name, 'Ngozi'));
      return (who.store.getSnapshot().active as InvitedView).reply;
    };
    await owner.store.createVault({
      ownerName: 'Ngozi', keys: 'theirs', timers: TIMERS, threshold: 1,
      heirs: [{ name: 'Tunde', sharePct: 100, reply: await reply(tunde, 'heir', 'Tunde') }],
      guardians: ['Aunt Kemi'], guardianReplies: [await reply(kemi, 'guardian', 'Aunt Kemi')],
    }, createDemoPasskey());
    const view = () => owner.store.getSnapshot().active as OwnerView;
    await owner.store.addRegister();
    done(owner.store);
    await owner.store.sealFor({ heirId: view().heirs[0].id, text: 'Early.' });
    done(owner.store);
    await tunde.store.join(view().sealed[0].letters[0].text);
    expect(tunde.store.getSnapshot().active?.role).toBe('invited');
    await tunde.store.join(await owner.store.sealedLetter(view().heirs[0].id));
    await tunde.store.saved();
    const [record] = (await readWithCode(tunde.storage.text!, tunde.code)).records as HeirRecord[];
    expect(record.role).toBe('heir');
    expect(record.messages).toHaveLength(1);
  });
});

describe('circuit files for two contracts', () => {
  const source = (name: string, circuits: string[]): KeySource & { asked: string[] } => {
    const asked: string[] = [];
    const has = (c: string) => { if (!circuits.includes(c)) throw new Error(`${name} has no ${c}`); };
    return {
      asked,
      getVerifierKey: async (c) => { has(c); return new TextEncoder().encode(`${name}:${c}:vk`); },
      getProverKey: async (c) => { has(c); asked.push(c); return new TextEncoder().encode(`${name}:${c}:pk`); },
      getZKIR: async (c) => { has(c); return new TextEncoder().encode(`${name}:${c}:ir`); },
    };
  };
  const at = (address: string, circuit: string, vk: string) =>
    `contract:${address}/${circuit}?vk=${hashVerifierKey(new TextEncoder().encode(vk))}`;

  it('finds each proof\'s files by the key the transaction names, and takes a bare name as the vault\'s', async () => {
    const vault = source('vault', ['isReleasedForContract', 'deposit']);
    const seals = source('seals', ['handOver']);
    const keys = keysByLocation([vault, seals]);
    const text = (b: Uint8Array) => new TextDecoder().decode(b);
    expect(text(await keys.getProverKey(at('aa'.repeat(32), 'handOver', 'seals:handOver:vk')))).toBe('seals:handOver:pk');
    expect(text(await keys.getZKIR(at('bb'.repeat(32), 'isReleasedForContract', 'vault:isReleasedForContract:vk')))).toBe('vault:isReleasedForContract:ir');
    expect(text(await keys.getProverKey('deposit'))).toBe('vault:deposit:pk');
    await expect(keys.getProverKey(at('aa'.repeat(32), 'handOver', 'some other key'))).rejects.toThrow(/no circuit files for handOver/);
  });
});
