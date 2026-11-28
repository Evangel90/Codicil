// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 The Codicil Authors
//
// Small pieces the live screens share.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Phase } from '@codicil/contracts/vault';
import { Icon, ICONS } from '../../components/ui.js';
import type { Problem } from '../../live/problems.js';
import type { VaultFacts } from '../../live/store.js';
import { session, useConnection } from '../../live/session.js';
import {
  describeProofServer, HOSTED_PROOF_SERVER, isLocalProofServer, proofServerUrl, type ProofServerChoice,
} from '../../live/proof-server.js';
import { networkName } from '../../live/wallet.js';

/** Something went wrong, or something is missing: what, and what to do. */
export function ProblemCard({ problem, onRetry, retryLabel = 'Try again', children }: {
  problem: Problem; onRetry?: () => void; retryLabel?: string; children?: ReactNode;
}) {
  return (
    <section className="notice-card is-warn" role="alert">
      <span className="warn-ring" aria-hidden="true"><Icon d={ICONS.shield} size={18} stroke={1.6} /></span>
      <div className="alert-body">
        <h2>{problem.title}</h2>
        <p>{problem.body}</p>
        {problem.command && <CopyLine text={problem.command} label="Copy the command" />}
        {problem.detail && !problem.command && <p className="mono small muted live-detail">{problem.detail}</p>}
        <div className="btn-row">
          {problem.link && <a className="btn btn-secondary btn-sm" href={problem.link.href} target="_blank" rel="noreferrer">{problem.link.label}</a>}
          {onRetry && problem.retry && <button type="button" className="btn btn-primary btn-sm" onClick={onRetry}>{retryLabel}</button>}
          {children}
        </div>
      </div>
    </section>
  );
}

/** A line of text to copy: a command, an address, an invitation. */
export function CopyLine({ text, label = 'Copy', shown }: { text: string; label?: string; shown?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="live-copy">
      <code className="mono">{shown ?? text}</code>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        onClick={() => {
          void navigator.clipboard?.writeText(text).catch(() => undefined);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      >
        {copied ? 'Copied' : label}
      </button>
    </div>
  );
}

/** Save text as a file from the browser. */
export function downloadText(filename: string, text: string, type = 'text/plain'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const shortAddress = (a: string): string => (a.length > 24 ? `${a.slice(0, 16)}…${a.slice(-6)}` : a);

/** Where the vault lives, said plainly every time it matters. */
export function NetworkLine({ network }: { network?: string }) {
  return (
    <span className="net">
      <span className="dot tone-pending" aria-hidden="true" />
      {network ? `Midnight ${networkName(network)} · a test network` : 'Midnight test networks'}
    </span>
  );
}

const PHASE_WORDS = {
  [Phase.armed]: ['armed', 'Sealed. The owner is checking in.'],
  [Phase.pending]: ['pending', 'The switch has started. The owner can still cancel.'],
  [Phase.released]: ['released', 'Released. Heirs can claim.'],
} as const;

export function PhaseLine({ vault }: { vault: VaultFacts }) {
  const [tone, words] = PHASE_WORDS[vault.phase];
  return (
    <span className={`state-line tone-${tone}`}>
      <Icon d={ICONS.clock} size={14} stroke={2} />{words}
    </span>
  );
}

/**
 * The step anyone may take when it is time: start the switch after a missed
 * deadline, or release the will after the challenge window. Whoever presses
 * it pays the network fee from their own wallet.
 */
export function AnyoneCan({ vault, busy, onStart, onRelease, who }: {
  vault: VaultFacts; busy: boolean; onStart: () => void; onRelease: () => void; who: string;
}) {
  if (!vault.canStartSwitch && !vault.canRelease) return null;
  return (
    <section className="card pad-24 stack-12">
      <h2 className="disp h-card">{vault.canRelease ? 'The will can be released now' : 'The check-in deadline has passed'}</h2>
      <p className="muted">
        {vault.canRelease
          ? `The time ${who === 'you' ? 'you' : who} had to cancel is over. Releasing is one transaction that anyone may send. It moves no money by itself: it lets each heir claim their own share.`
          : `${who} has not checked in. Anyone may now start the switch. That does not release anything: it starts the waiting period in which the owner can still cancel.`}
      </p>
      <div className="btn-row">
        {vault.canRelease
          ? <button type="button" className="btn btn-primary" disabled={busy} onClick={onRelease}>Release the will</button>
          : <button type="button" className="btn btn-primary" disabled={busy} onClick={onStart}>Start the switch</button>}
        <span className="small muted">Your wallet pays the network fee, less than 1 DUST.</span>
      </div>
    </section>
  );
}

/** What a transaction needs besides tokens, when one of them is missing. */
export function ProofServerNote({ up, keys }: { up?: boolean; keys?: boolean }) {
  const c = useConnection();
  if (keys === false) {
    return (
      <ProblemCard problem={{
        kind: 'keys-missing', title: 'This copy of the app has no proving keys', retry: false,
        body: 'You can look at your vaults, but nothing can be sent: the files a proof is made from were not built. If you run Codicil from the source code, build them with the command below (about 4 minutes) and start the app again.',
        command: 'npm run compile:full',
      }} />
    );
  }
  if (up === false && !isLocalProofServer(c.proofServer)) {
    return (
      <ProblemCard
        onRetry={() => void session.refresh()}
        retryLabel="Check again"
        problem={{
          kind: 'proof-server', title: 'The proof server is not answering', retry: true,
          body: `You chose to make proofs on ${describeProofServer(c.proofServer)}, and it did not answer. It may be restarting: check again in a minute, or make proofs on this computer instead.`,
        }}
      >
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void session.useProofServer({ kind: 'local' })}>Use this computer</button>
      </ProblemCard>
    );
  }
  if (up === false) {
    return (
      <ProblemCard
        onRetry={() => void session.refresh()}
        retryLabel="Check again"
        problem={{
          kind: 'proof-server', title: 'Your proof server is not running', retry: true,
          body: 'You can look at your vaults, but every transaction needs a proof, and proofs are made on your own computer so your secrets never leave it. Start Docker, then run this. If you have run it before, run `docker start proof-server` instead.',
          command: 'docker run -d --name proof-server -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:9.0.2',
        }}
      >
        {HOSTED_PROOF_SERVER && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void session.useProofServer({ kind: 'hosted' })}>
            Use Codicil's hosted proof server
          </button>
        )}
      </ProblemCard>
    );
  }
  return null;
}

/** What a proof server on someone else's computer can see, said once, wherever the choice is made. */
export const REMOTE_PROVER_NOTE = 'A proof server is given each proof\'s private inputs: your passkey signatures, salts, and your heirs\' and guardians\' secrets. It cannot move your funds or forge a proof, but whoever runs it could read those inputs. Use one on another computer only if you trust whoever runs it. A passkey check-in also uploads about 450 MB to it.';

/** Choose where proofs are made. */
export function ProofServerDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const c = useConnection();
  const [kind, setKind] = useState<ProofServerChoice['kind']>(c.proofServerChoice.kind);
  const [url, setUrl] = useState(c.proofServerChoice.kind === 'custom' ? c.proofServerChoice.url : '');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    d?.addEventListener('close', onClose);
    return () => d?.removeEventListener('close', onClose);
  }, [onClose]);

  const save = async () => {
    let choice: ProofServerChoice;
    try {
      choice = kind === 'custom' ? { kind, url: proofServerUrl(url) } : { kind };
    } catch (e) {
      setError((e as Error).message);
      return;
    }
    setBusy(true);
    await session.useProofServer(choice);
    setBusy(false);
    ref.current?.close();
  };

  const option = (k: ProofServerChoice['kind'], title: string, body: ReactNode) => (
    <label className={`prover-option${kind === k ? ' is-on' : ''}`}>
      <input type="radio" name="prover" checked={kind === k} onChange={() => { setKind(k); setError(undefined); }} />
      <span><strong>{title}</strong><span className="small muted">{body}</span></span>
    </label>
  );

  return (
    <dialog ref={ref} className="dialog live-dialog" aria-labelledby="ps-h">
      <h2 id="ps-h">Where proofs are made</h2>
      <p className="muted">
        Every transaction carries a zero-knowledge proof. Proofs are made now on {describeProofServer(c.proofServer)}.
      </p>
      <div className="prover-options" role="radiogroup" aria-label="Proof server">
        {option('local', 'This computer (recommended)', 'Your secrets never leave this computer. Needs Docker and about 8 GB of memory for it.')}
        {HOSTED_PROOF_SERVER && option('hosted', "Codicil's hosted proof server", 'Nothing to install. Run by the Codicil team on a server of its own.')}
        {option('custom', 'Another proof server', 'One you or your organisation runs. It must use https://.')}
      </div>
      {kind === 'custom' && (
        <label className="field-label">
          Its address
          <input className="field mono" placeholder="https://prover.example.com" autoComplete="off" spellCheck={false} value={url} onChange={(e) => { setUrl(e.target.value); setError(undefined); }} />
        </label>
      )}
      {kind !== 'local' && <p className="small prover-warn">{REMOTE_PROVER_NOTE}</p>}
      {error && <p className="err-inline" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" className="btn btn-ghost" onClick={() => ref.current?.close()}>Cancel</button>
        <button type="button" className="btn btn-primary" disabled={busy || (kind === 'custom' && !url.trim())} onClick={() => void save()}>
          {busy ? 'Connecting again' : 'Use this'}
        </button>
      </div>
    </dialog>
  );
}
