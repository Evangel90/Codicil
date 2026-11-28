// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 The Codicil Authors
//
// Sealed messages and files in live mode: the owner adds a seal register and
// seals words or a file for one heir; the heir's app opens it after the
// release; a guardian's app hands its pieces over by itself.

import { useEffect, useMemo, useState } from 'react';
import { Phase } from '@codicil/contracts/vault';
import { HashChip, Icon, ICONS } from '../../components/ui.js';
import { fmtBytes, readPicked } from '../../demo/files.js';
import { kitLink } from '../../live/records.js';
import { live } from '../../live/session.js';
import { fmtWhen, MESSAGE_MAX, type GuardianView, type HeirView, type MessageView, type OwnerView } from '../../live/store.js';
import type { PlainFile } from '@codicil/sdk';
import { CopyLine, downloadText } from './parts.js';
import { sentence } from './LiveAccess.js';

/** The owner's part: add the register, seal something for an heir, and the follow-ups to send. */
export function OwnerSealed({ me, busy }: { me: OwnerView; busy: boolean }) {
  const reg = me.register;
  const released = me.vault?.phase === Phase.released;
  return (
    <section className="stack-16" aria-labelledby="sealed-h">
      <div className="stack-6">
        <h2 id="sealed-h" className="disp h-card">Sealed messages and files</h2>
        <p className="muted">
          Words or a file for one heir, that open only after your will is released. They are sealed on this device. Your heir holds
          half of the key and your guardians hold pieces of the other half, which they hand over after the release. The network
          records a fingerprint of each one, and nothing that says who it is for.
        </p>
      </div>
      {!reg || reg.state !== 'ready' || reg.provesOwner === false ? (
        <div className="card pad-24 stack-12">
          <p className="muted">
            {!reg
              ? 'First add a seal register beside your vault: a second contract that keeps the fingerprints, and takes your guardians\' pieces only once the vault has released. It takes one or two approvals in your wallet.'
              : reg.state !== 'ready'
                ? 'Adding the seal register was interrupted. It continues where it stopped.'
                : 'The register is in place, and the proof that it is yours has not been recorded yet. Until it is, readers are told it is not proven.'}
          </p>
          <div className="btn-row">
            <button type="button" className="btn btn-secondary" disabled={busy || (!reg && released)} onClick={() => void live.addRegister()}>
              {!reg ? 'Add a seal register' : reg.state !== 'ready' ? 'Finish adding the register' : 'Prove it is mine'}
            </button>
            {reg && <span className="small muted">Register <HashChip value={reg.address} /></span>}
          </div>
        </div>
      ) : (
        <>
          <span className="small muted">
            Register <HashChip value={reg.address} /> · {reg.provesOwner ? 'proven yours' : 'not proven yet'}
            {reg.seals !== undefined && ` · holds ${reg.seals} ${reg.seals === 1 ? 'fingerprint' : 'fingerprints'}`}
          </span>
          {me.sealProblem ? <p className="small muted">{me.sealProblem}</p> : <SealForm me={me} busy={busy} />}
        </>
      )}
      {me.sealed.length > 0 && <SealedList me={me} />}
    </section>
  );
}

function SealForm({ me, busy }: { me: OwnerView; busy: boolean }) {
  const [to, setTo] = useState(0);
  const [text, setText] = useState('');
  const [file, setFile] = useState<PlainFile | null>(null);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string>();
  const who = me.recipients[to] ?? me.recipients[0];
  const limit = me.files?.maxBytes;
  const pick = async (f?: File) => {
    if (!f) return;
    setProblem(undefined);
    if (limit !== undefined && f.size > limit) {
      setProblem(`That file is ${fmtBytes(f.size)}. The test network's free storage takes files up to ${fmtBytes(limit)} once sealed, so it cannot be sealed here. Choose a smaller file.`);
      return;
    }
    setReading(true);
    try {
      setFile(await readPicked(f));
    } catch (e) {
      setProblem(sentence(e));
    } finally {
      setReading(false);
    }
  };
  const seal = async () => {
    setProblem(undefined);
    if (await live.sealFor({ heirId: who.id, backup: who.backup, text, file: file ?? undefined })) {
      setText('');
      setFile(null);
    }
  };
  const over = text.length > MESSAGE_MAX;
  return (
    <div className="card pad-24 stack-12">
      <label className="field-label">
        For
        <select className="field" value={to} onChange={(e) => setTo(Number(e.target.value))}>
          {me.recipients.map((p, i) => <option key={`${p.id}:${p.backup}`} value={i}>{p.name}{p.backup ? ' (backup heir)' : ''}</option>)}
        </select>
      </label>
      <label className="field-label">
        Words, if any
        <textarea className="field letter-input" value={text} onChange={(e) => setText(e.target.value)} placeholder={`What ${who.name} should read after the release`} />
      </label>
      <span className={`small mono ${over ? 'msg-over' : 'muted'}`}>{text.length.toLocaleString()} / {MESSAGE_MAX.toLocaleString()}</span>
      {me.files ? (
        <div className="msg-attach">
          {file ? (
            <span className="msg-attached">
              <Icon d={ICONS.letter} size={16} stroke={2} />
              <span><strong>{file.name}</strong> <span className="muted">· {fmtBytes(file.bytes.length)}</span></span>
              <button type="button" className="linkish" onClick={() => setFile(null)}>Remove the file</button>
            </span>
          ) : (
            <label className="btn btn-secondary btn-sm msg-pick" aria-disabled={reading || undefined}>
              <input type="file" className="sr-only" aria-label="Attach a file" disabled={reading} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
              {reading ? 'Reading the file…' : 'Attach a file'}
            </label>
          )}
          <span className="small muted">
            Up to {fmtBytes(me.files.maxBytes)}. It is encrypted here, and only the encrypted copy is uploaded to the test
            network's storage. The test network deletes files after about three days, so a file sealed here is for trying
            Codicil out, not for keeping.
          </span>
        </div>
      ) : (
        <span className="small muted">Files cannot be sealed in this copy of the app: it has no file storage set up.</span>
      )}
      {problem && <p className="err-inline" role="alert">{problem}</p>}
      <div className="btn-row">
        <button type="button" className="btn btn-primary" disabled={busy || reading || over || (text.trim() === '' && !file)} onClick={() => void seal()}>
          Seal for {who.name}
        </button>
        <span className="small muted">{file ? 'One upload, then one approval in your wallet for each part.' : 'One approval in your wallet.'} Only fingerprints go to the network.</span>
      </div>
    </div>
  );
}

function SealedList({ me }: { me: OwnerView }) {
  const [open, setOpen] = useState<string>();
  return (
    <ul className="people">
      {me.sealed.map((n) => {
        const what = [n.textChars ? `${n.textChars.toLocaleString()} characters` : '', n.file ? `${n.file.name}, ${fmtBytes(n.file.size)}` : ''].filter(Boolean).join(' and ');
        return (
          <li key={n.id}>
            <span><span className="people-name">For {n.name}</span> <span className="small muted">{what} · sealed {fmtWhen(n.at)}</span></span>
            <button type="button" className="btn btn-secondary btn-sm" aria-expanded={open === n.id} onClick={() => setOpen(open === n.id ? undefined : n.id)}>
              {open === n.id ? 'Hide' : 'Show what to send'}
            </button>
            {open === n.id && (
              <div className="live-kit stack-12 fade-in">
                <p className="small muted">
                  Send each person their follow-up, any way you like. Each opens only in the browser of the person it is for. {n.name} pastes
                  theirs where they pasted their letter; each guardian pastes theirs the same way.
                </p>
                {n.letters.map((l) => (
                  <div key={`${l.to}:${l.id}`} className="stack-6">
                    <span className="small"><strong>{l.name}</strong> <span className="muted">· {l.to === 'heir' ? 'the sealed message' : 'their pieces of its key'}</span></span>
                    <CopyLine text={kitLink(window.location.origin, l.text)} shown={`${window.location.origin}/#/app/join/${l.text.slice(0, 32)}…`} label="Copy the link" />
                    <div>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => downloadText(`codicil-follow-up-${l.name.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.txt`, [
                        `Codicil follow-up for ${l.name}, from ${me.ownerName}.`, '',
                        `Only you can open this. Open ${window.location.origin}/#/app in the browser you answered the invitation in,`,
                        'and paste the line below where it asks for something the owner sent.', '', l.text, '',
                      ].join('\n'))}>Download as a file</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Paste a later letter from the owner: a sealed message, or a guardian's pieces. */
export function PasteFollowUp({ owner }: { owner: string }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const open = async () => {
    setError(undefined);
    try {
      await live.join(text);
      setText('');
    } catch (e) {
      setError(sentence(e));
    }
  };
  return (
    <section className="card pad-24 stack-12" aria-labelledby="follow-h">
      <h2 id="follow-h" className="disp h-card">Something else from {owner}?</h2>
      <p className="muted">If {owner} sent you a follow-up, paste it here. Only your browser can open it.</p>
      <label className="sr-only" htmlFor="follow">The follow-up from {owner}</label>
      <textarea id="follow" className="field mono letter-input" spellCheck={false} placeholder="codicil:letter:v1:… or the link you were sent" value={text} onChange={(e) => setText(e.target.value)} />
      {error && <p className="err-inline" role="alert">{error}</p>}
      <div><button type="button" className="btn btn-secondary" disabled={text.trim() === ''} onClick={() => void open()}>Open it</button></div>
    </section>
  );
}

/** What was sealed for this heir: shut until the release, then opened here by itself. */
export function HeirSealed({ me }: { me: HeirView }) {
  if (me.messages.length === 0) return null;
  return (
    <section className="stack-16" aria-labelledby="heir-sealed-h">
      <h2 id="heir-sealed-h" className="disp h-card">Sealed for you</h2>
      {me.messages.map((m) => <SealedItem key={m.id} m={m} owner={me.ownerName} />)}
    </section>
  );
}

function SealedItem({ m, owner }: { m: MessageView; owner: string }) {
  const file = m.file;
  const url = useMemo(() => (file ? URL.createObjectURL(new Blob([file.bytes as BlobPart], { type: file.type })) : undefined), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const what = m.hasFile ? (m.hasText ? 'A message and a file' : 'A file') : 'A message';
  return (
    <div className="card pad-24 stack-12">
      <span className="savings-label">{what} from {owner} · arrived {fmtWhen(m.at)}</span>
      {m.state === 'sealed' && (
        <p className="muted">
          It cannot be opened yet. It opens only after {owner}'s will is released, with pieces of its key that {owner}'s guardians
          hand over then. Your browser holds the other half of the key, so nobody can open it without you, and you cannot open it early.
        </p>
      )}
      {m.state === 'collecting' && (
        <p className="muted">
          The will is released. {m.have} of the {m.needed} pieces it needs have been handed over so far. Each guardian's app hands
          theirs over when they open it. This page opens it by itself as soon as enough are in.
        </p>
      )}
      {m.state === 'opening' && <p className="muted" aria-busy="true">Opening it: collecting the pieces, fetching the encrypted copy and checking it.</p>}
      {m.state === 'gone' && <p className="err-inline" role="alert">{m.problem}</p>}
      {m.state === 'problem' && <p className="err-inline" role="alert">It could not be opened: {m.problem}</p>}
      {m.state === 'open' && (
        <>
          {m.text !== undefined && <blockquote className="sealed-text">{m.text}</blockquote>}
          {file && url && (
            <div className="btn-row">
              <a className="btn btn-primary" href={url} download={file.name}>
                <Icon d={ICONS.down} size={16} stroke={2} />Download {file.name}
              </a>
              <span className="small muted">{fmtBytes(file.bytes.length)}. Opened on this device; nothing was sent anywhere to open it.</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** A guardian's pieces: kept until the release, then handed over by this app. */
export function GuardianPieces({ me, busy }: { me: GuardianView; busy: boolean }) {
  const p = me.pieces;
  if (p.total === 0) return null;
  const released = me.vault?.phase === Phase.released;
  const left = p.total - p.handed;
  return (
    <section className="card pad-24 stack-12" aria-labelledby="pieces-h">
      <h2 id="pieces-h" className="disp h-card">Pieces you hold</h2>
      <p className="muted">
        {me.ownerName} sealed {p.messages === 1 ? 'a message' : `${p.messages} messages`} for someone, and you hold {p.total === 1 ? 'a piece' : `${p.total} pieces`} of
        {p.messages === 1 ? ' its key' : ' their keys'}. A piece alone opens nothing, and it does not say who the message is for.
        {released
          ? left === 0 ? ' You have handed them all over. There is nothing more to do.' : ' The will is released: this app hands them over by itself.'
          : ' After the will is released, this app hands them over by itself the next time you open it. The register refuses them before then.'}
      </p>
      {released && left > 0 && (
        <div className="btn-row">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void live.handOver()}>Hand them over now</button>
          <span className="small muted">One transaction for each piece. Your wallet pays the fee, less than 1 DUST each.</span>
        </div>
      )}
    </section>
  );
}
