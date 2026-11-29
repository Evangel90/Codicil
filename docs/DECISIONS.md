# Design decisions

Short records of choices and their trade-offs, newest last.

## D1 — Track deposits in the ledger instead of reading `unshieldedBalance` (2026-11-23)

`unshieldedBalance(color)` fixes a transaction to the exact balance seen when it was built.
If any other transaction changes the balance first, `finalizeRelease` fails. Instead,
`deposit` adds to a public `estateTotal`, and `finalizeRelease` snapshots it.
**Trade-off:** tokens sent to the vault outside `deposit` are not counted. Deposits are
public in either design.

## D2 — Payout division via witness quotient (2026-11-23)

Compact has no `/` (see VALIDATION V9). The witness supplies `(q, r)`, and the circuit checks
`q·10000 + r = snapshot·bps` with `r < 10000`. Rounding always goes down, so the total paid
can never exceed the snapshot. Dust (< number of heirs) stays in the vault.

## D3 — Heir identity is a Curve25519 scalar proven with `ecMulGenerator` (2026-11-23)

To claim, an heir proves knowledge of `sk` such that `edKeyCommitment(sk·G, salt)` equals
the commitment in their leaf. They never sign anything, so a claim reveals nothing linking it
to a public key. The claim nullifier is `H("codicil:claim:v1", vault, leafHash)`. Outsiders
can't link it to a leaf, because leaves are salted.

## D4 — Known leak: unshielded payouts reveal the share (2026-11-23)

With unshielded payouts, the claimed amount is public, so `amount / snapshot` reveals that
heir's basis points (not their identity). An heir's unlock date is also disclosed at claim
time, because block-time comparisons are public kernel operations. Shielded payouts (V11)
would remove the first leak. This is stated honestly in the README.

## D5 — Liveness digests are bound to the vault address and a nonce (2026-11-23)

`aliveDigest = H("codicil:alive:v1", vaultAddress, nextDeadline, nonce)`. Binding the
address stops a signature for one vault being replayed on another. The nonce stops a
signature being replayed on the same vault.

## D6: One guardian vote per transaction (2026-11-23)

V5 shows 2 P-256 checks fit in the same circuit size as 1, but 3 double the prover key
(164 MB → 328 MB). Guardians therefore vote one per transaction, counted with nullifiers.
This keeps every guardian's proof as small as possible, and the threshold k is not limited
by circuit size.

## D7: Simulator tests also check the ZK circuit (2026-11-23)

The JavaScript that the compiler generates can, in principle, accept a call that the ZK
circuit would reject. To rule this out, the test harness runs `@midnightntwrk/zkir-v3`'s
`check` on every successful call, as the Compact compiler's own tests do. It costs well under a
second for the whole suite.

## D8: Payouts: shielded where the wallet flow allows, amount leak declared (2026-11-23)

V11 shows a contract-held shielded coin can pay an heir without publishing the heir's key, which
beats unshielded payouts, where the recipient address is public. But a contract's coin lives in
public ledger state, so the paid amount is still derivable from the change.
**Plan:** use shielded payouts in v1 if V14 confirms the heir's wallet sees the coin; otherwise
use unshielded payouts to a fresh address. Either way the README states that per-heir *amounts*
are not hidden today. Roadmap ideas: pay every heir from separate pre-split coins, or batch
claims so amounts cannot be attributed.

## D9: The check-in limit is measured from now, not from the old deadline (2026-11-24)

The brief specified `next ≤ deadline + maxPeriod`. A property test (`contracts/test/properties.test.ts`)
found two problems with it:

1. **The veto could become impossible.** While the vault is pending, the old deadline is already in
   the past. If the challenge window is longer than `maxPeriod`, then late in the window no valid
   `next` exists and the owner can no longer cancel a false trigger.
2. **The limit could be bypassed.** Several check-ins in a row could each add `maxPeriod`, pushing
   the deadline arbitrarily far into the future. The limit exists to stop exactly that, for example
   a coerced owner setting the switch decades ahead.

**Decision:** `next ≤ now + maxPeriod`, written as `blockTimeGte(next − maxPeriod)` because Compact
can compare against block time but not read it. The subtraction is guarded for `maxPeriod > next`.
A test covers that case under the ZK constraint check. The veto property now holds for any
challenge window, which is tested.

## D10: Owner approvals are signed first, then proven (2026-11-24)

Witnesses run synchronously inside proof generation. A Face ID prompt or a wallet pop-up is
asynchronous. So the app:

1. computes the digest with the contract's own pure circuit (`aliveDigest` / `willUpdateDigest`,
   with the vault address and current nonce);
2. asks the passkey or wallet to sign it;
3. stores `{digest, signature}` as an *approval* in the private state;
4. calls the circuit.

The witness hands the approval over only if its digest matches (`ApprovalMismatchError` otherwise),
so a stale approval fails fast and plainly instead of failing a proof. Tests run the witnesses in a
lax mode to prove the circuit also rejects such approvals by itself.

## D11: The wallet path verifies the CIP-30 message format (2026-11-24)

`checkInEd25519` / `updateWillEd25519` verify a CIP-30 `Sig_structure` (119 bytes, digest at
offset 87; gate V7), not a raw signature over the digest. A Cardano wallet (Lace, Nightly, Eternl)
can then approve directly. An app-held Ed25519 key signs the same 119 bytes. The circuit pins the
COSE context and header bytes, so a signature the key made for some other purpose cannot be
replayed as an approval.

## D12: Passkey origin lengths are module parameters; total payouts are capped (2026-11-24)

- The WebAuthn verifier is a generic module, `WebAuthn<#CD, #CDX>`, because the signed
  clientDataJSON length depends on the site origin (gate V6). The vault imports it with the
  lengths for its deployment origin (`<134, 243>` for `http://localhost:5173`). The SDK holds the
  origin in `sdk/src/config.ts`, and a test fails if the two disagree. **Deploying under a new
  domain means changing one line and recompiling.** (Since 29 Nov 2026
  [`tools/set-origin.mjs`](../tools/set-origin.mjs) does it: the contract's lengths and the SDK's
  origin, relying party and lengths together. The hosted app at `https://use-codicil.vercel.app`
  is built that way, with `<143, 252>`.)
- `estatePaid` tracks the sum of all claims, and `claim` asserts it never exceeds the snapshot
  (`estate exhausted`). The SDK refuses to build a will over 100%, but the contract does not rely on
  the client for that.

## D13: Guardians and attestations are voided by any proof of life (2026-11-24)

- **Hidden guardians.** Each guardian creates a secret on their own device and gives the owner
  only `guardianLeaf(secret)`. Only the Merkle root and threshold `k` are on-chain. A vote proves
  membership and publishes `H(domain, vault, secret, round)`. That nullifier stops double votes
  but differs per round and per vault, so votes cannot be linked to a guardian or across vaults.
- **Votes are voided by every check-in, not only by a veto.** The brief resets the round only when
  the owner cancels a countdown. That would let votes pile up slowly: one guardian's mistaken
  vote in March plus another's in October could trigger a living owner's vault. Every owner
  check-in now bumps `guardianRound` and resets the count, so only `k` votes cast since the
  owner's last sign of life count.
- **Attestations are bound to the round** (`attestationDigest(vault, guardianRound)`). An
  attestation signed in advance, or one the owner already vetoed, stops working at the next
  check-in.
- **Fresh timestamps.** Both triggers take `asOf` and require `asOf ≤ now < asOf + 15 min`.
  Otherwise a trigger could backdate `asOf` and shorten the owner's challenge window.
- **Not yet supported:** changing guardians or the attestor after deployment. That needs an
  owner-signed settings update like `updateWill`; it is on the roadmap.

## D14: The will-change notice is an event with no payload (2026-11-25)

Every will update emits `codicil:will-changed:v1`, next to the existing `codicil:released:v1`.
A letter holds a Merkle path to the will root, so *every* letter issued before an update stops
working, including those of heirs whose share did not change. The event lets an heir's app notice
without polling, re-run `checkHeirLetter` against the new root, and tell the heir to ask the owner
for a new letter.

- **No payload.** The new root and version are already on the ledger, and the will update was
  already visible there (`willRoot`, `willVersion`). The event adds a signal, not information.
- **Not per heir.** A notice addressed to particular heirs would say who is in the will. Everyone
  following the vault gets the same event.
- **What it does not do.** It does not deliver the new letter; the owner still sends that
  privately. The demo app collects the events each call emits and, on this one, tells an heir who
  holds a letter that it is out of date and what to do.

## D15: The grace period delays only the timeout, and never shortens the veto (2026-11-25)

`gracePeriod` (seconds, set at deployment, 0 = none) sits between a missed deadline and the moment
anyone can start the countdown by timeout. The reason is practical: without it, an owner who is one
day late has to let the vault go into a public countdown and then cancel it, which alarms heirs and
tells every observer that the owner slipped.

- **The owner can check in during the grace period.** `checkIn` is allowed while armed until
  `deadline + gracePeriod` (before: until `deadline`). After that the old rule applies: start the
  countdown, then veto.
- **`triggerTimeout` is refused until `deadline + gracePeriod`** with its own message
  (`grace period open`), so apps can tell "on time" from "late but in grace".
- **The challenge window starts at the end of the grace period**, not at the deadline. Otherwise a
  grace period as long as the challenge window would leave no time to veto. The owner's total
  allowance after a missed deadline is `gracePeriod + challengeWindow`, whenever the trigger arrives.
- **Guardians and the attestor are not delayed.** They assert that the owner has died; the grace
  period is about a late check-in. Both still only start a challenge window.
- **The will stays locked from the deadline itself.** A late owner checks in first, then changes the
  will. This keeps "nothing but a check-in happens after the deadline" true.
- **Capped at `maxPeriod`** (`grace period too long`). A grace period longer than the check-in
  period would make the deadline meaningless, and the cap catches unit mistakes (milliseconds for
  seconds) before they lock the timers.
- **Zero is the old behaviour.** `deadline + 0` is the deadline in every check; the existing tests
  run with grace off and are unchanged.
- **Cost.** No new circuits. The check-in circuits gain one ledger read and one addition, 28 rows.
  The wallet check-in has 57 rows to spare ([VALIDATION.md](VALIDATION.md), "Circuit headroom"),
  so it stays in its size class with 29 left. Without the read-once change recorded there it
  would not fit, and its prover key would double.

**Trade-off:** grace also delays the heirs by the same amount, and a check-in made during grace is
visibly late on-chain, because block time is public.

## D16: The release fee is taken once, in `finalizeRelease`, before the snapshot (2026-11-25)

A vault can be deployed with `feeBps` (basis points of the estate) and `feeRecipient` (a user
address). `finalizeRelease` sends `floor(estateTotal × feeBps / 10000)` to that address and sets
`estateSnapshot = estateTotal − fee`.

- **Why at release and not per claim.** One transfer instead of one per heir, and the payout maths
  does not change at all: shares are still `floor(snapshot × bps / 10000)` and `estatePaid` is still
  capped at the snapshot. So `fee + all claims ≤ fee + snapshot = estateTotal`, with no path that
  pays a unit twice. A per-claim fee would need a second division in every claim and would leave
  fee dust behind for every heir.
- **Rounding.** The fee rounds down, so its dust stays in the snapshot for the heirs. Heirs' shares
  round down as before; a fully allocated will leaves less than one unit per heir in the vault.
  Both are property-tested.
- **The same checked division as payouts** (D2): the `payoutDivision` witness supplies `(q, r)` and
  the circuit asserts `q × 10000 + r = estateTotal × feeBps` with `r < 10000` (`bad fee math`). The
  releaser is anyone, so the circuit cannot trust the number.
- **Zero means off.** With `feeBps = 0` the circuit does not call the witness and makes no transfer;
  a client with no payout witness can still release. A fee that rounds to zero is not sent either.
- **A 10% cap in the constructor** (`fee too high`), and a non-zero address when a fee is set
  (`fee needs an address`). The cap is a seat belt against a hostile or buggy client: no deployment
  can route more than a tenth of the estate away from the heirs.
- **Fixed at deployment.** There is no circuit that changes the fee, so the operator cannot raise it
  and the owner agreed to it by deploying.
- **No extra ledger field for the amount.** Deposits close when the countdown starts, so the fee
  taken is always `estateTotal − estateSnapshot`.

**What it makes public:** the rate and the fee address, from deployment, and the fee transfer at
release. That is unavoidable for a fee. The cost is a link: every vault that pays the same operator
shows the same address ([PRIVACY.md](PRIVACY.md), known leaks). **Limits:** the fee address is a
user address, not a contract; and the fee binds only owners who deploy through an app that sets it.

## D17: One signed settings update replaces guardians and attestor together (2026-11-25)

D13 left guardians and the attestor fixed at deployment. `updateSettingsPasskey` and
`updateSettingsEd25519` now let the owner replace `guardianRoot`, `guardianThreshold` and
`attestorKeyCommit`, authenticated exactly like a check-in.

- **One circuit per auth method, not one per setting.** A passkey circuit costs about 450 MB of
  prover key and a wallet circuit about 280 MB. Separate circuits for "guardians" and "attestor"
  would add four heavy circuits; one settings update adds two. The circuit count goes from 12 to 14.
- **The owner signs the complete new settings**, not a change. The digest is one SHA-256 over a
  fixed-layout message: tag `"codicil:settings:v1"`, vault, the three settings, nonce (137 bytes).
  One approval cannot be read as a different change, and there is no action tag to get wrong. To
  change one value the app starts from the current ledger values.
- **One hash, not two.** Hashing the settings first and then the usual four-part digest was the
  first version. It cost two extra SHA-256 blocks, about 4,000 rows, which pushed the wallet
  circuit past 2^17 rows and doubled its prover key to 552 MB. The single message fits the same
  three blocks as the check-in and will digests, so `updateSettingsEd25519` is the size of
  `updateWillEd25519` ([VALIDATION.md](VALIDATION.md), "Circuit headroom"). Folding this into the will update was
  rejected: it would change two tested circuits and make every will change re-sign the guardians.
- **Replay.** Same rules as D5: the vault address stops use on another vault, the nonce stops reuse
  on this one, and the domain tag stops a check-in or will approval being used here or the reverse.
  All are tested for both auth methods.
- **A vote round in progress is always voided.** Every settings update bumps `guardianRound` and
  resets `guardianVotes`, whether or not the guardian values changed. Otherwise one vote out of two
  could become "one out of one" by lowering the threshold, or votes from removed guardians could
  count towards the new set. Because attestations are bound to the round (D13), any attestation
  signed before the update is void too, even from an attestor who was kept; they sign again. This
  is the simplest rule that is safe, and only the owner can cause it.
- **Only while armed and before the deadline** (`settings locked`, `switch already expired`), like
  a will update. During a countdown the owner must veto first. This stops settings being changed
  under a countdown that guardians or an attestor started, and keeps "a check-in is the only owner
  action during a countdown" true.
- **No validation of the values.** The contract cannot know how many guardians are behind a root, so
  a threshold above the set size makes the guardian trigger unusable until the next update; the SDK
  (`buildGuardianSet`) refuses to build one. Threshold 0 and a zero attestor commitment switch each
  trigger off.
- **No event.** A guardian's app can compare its path with `guardianRoot` on the ledger
  (`isCurrentGuardian`).

**What it makes public:** the new root, threshold and attestor commitment (all already public
fields), and therefore that a change happened and which of the three values changed. Not who the
guardians or attestor are. **Cost:** two more heavy circuits, in the same size class as the two
will-update circuits.

## D18: Recovery key: new owner keys after a public delay, cancelled by any owner signature (2026-11-25)

**Problem.** An owner who loses both the passkey and the wallet cannot check in. Nothing is stolen,
but the vault releases to the heirs while the owner is alive, and the owner can never change the
will again.

**Options considered.**

- *Let guardians rotate the owner keys.* Rejected. Today k colluding guardians can only start a
  countdown that one check-in cancels. Giving them the keys would let them take the estate.
- *A spare owner key that works immediately.* Rejected. It is one more key with full power and no
  warning; stealing it is as good as stealing the passkey.
- *A separate recovery key that works only after a public delay, which the owner can cancel.*
  Chosen. It is strictly weaker than an owner key.

**Design.**

- **The recovery key is a secret, not a signing key.** 32 random bytes, kept offline (printed, in a
  safe). The ledger holds `H("codicil:recovery:v1", secret)`. `startRecovery` proves knowledge of the
  secret inside the circuit, the same way guardians and heirs prove theirs. The proof is bound to the
  transaction's public values, so nobody can copy it and substitute other keys. This costs a small
  circuit instead of another 200 to 450 MB signature circuit, and a recovery key is typed in from
  paper once, not used daily.
- **`startRecovery(newPasskeyCommit, newEdCommit, nextRecoveryKeyCommit, asOf)`** records the
  proposal and sets `recoveryReadyAt = asOf + recoveryDelay`. `asOf` must be fresh (15 minutes, as
  for the triggers), so the delay cannot be backdated. It emits `codicil:recovery-started:v1`.
- **`finishRecovery()`** can be sent by anyone once `recoveryReadyAt` has passed. It installs exactly
  what the start proposed, and replaces the recovery commitment with the one named at the start, so
  the secret that was typed into a device is retired.
- **Anything a current owner key signs cancels a recovery, and retires the recovery key**: a
  check-in, a will update or a settings update (D17). Either the recovery key was stolen, and the
  thief must not get a second attempt, or the owner has their keys after all. Without this a thief
  could start again every time, and the owner would have to win every round. The price: after a
  cancelled recovery the vault has no usable recovery key, and this version has no way to set a
  new one (see "What is left").
- **Cancellation works through the owner nonce.** A recovery records the owner `nonce` when it
  starts (`recoveryNonce`). Every owner action already moves that nonce, so `finishRecovery`
  requires the two to be equal (`recovery cancelled`), and `startRecovery` refuses a key whose
  earlier recovery was cancelled (`recovery key retired`). The first version cleared the recovery
  fields inside the check-in and will-update circuits. That cost about 100 rows in each, and the
  wallet check-in has 29 to spare ([VALIDATION.md](VALIDATION.md), "Circuit headroom"); it would
  have doubled that circuit's prover key. With the nonce the owner circuits are not touched at
  all, and any owner action added later cancels a recovery without being told to. The cancelled
  proposal and the dead commitment stay on the ledger; `recoveryStatus()` reads them as `retired`.
- **Starting again is allowed** and replaces the proposal. The new date must be later than the
  pending one (`stale timestamp`), which also makes a copied earlier transaction useless. If a thief
  and a key-less owner both hold the secret, each can restart the other's delay, neither can finish,
  and the estate goes to the heirs under the will at the deadline. Without restarts the first to
  start would win.
- **The recovery key never touches the switch.** Both circuits require the vault to be armed and
  before the deadline. A recovery cannot delay a timeout, cannot veto a countdown, and stops working
  the moment guardians or an attestor start one (so k guardians can stop a recovery they do not
  believe). A start that could not finish before the deadline is refused (`too late to recover`),
  because it would only announce that the owner has lost their keys.
- **Limits in the constructor.** `recoveryDelay` must be at least one day
  (`recovery delay too short`): the delay is the whole protection, and one second would make the
  recovery key a spare owner key. It must be shorter than `maxPeriod` (`recovery delay too long`),
  or no recovery could ever finish before a deadline. Zero commitment means no recovery key, and the
  vault behaves exactly as before.
- **Cost.** Two light circuits (16 in total after D17). No new signature circuit, and no change to
  the owner circuits.

**Why this does not weaken the vault.**

1. A recovery key can never do more than an owner key already can, and only after a public wait in
   which any owner signature stops it for good.
2. It cannot delay, stop or veto a release, or act after the deadline. The heirs' position is
   unchanged except through the new owner's own later actions.
3. A vault with no recovery key is unchanged.

**What it does add, stated plainly.** A second secret whose theft matters. If the recovery secret is
stolen and no owner key signs anything for `recoveryDelay`, the thief becomes the owner. That happens
if the owner is not watching, or if the owner has died with more than `recoveryDelay` left before the
deadline, when nobody can cancel. A stolen owner key is still worse (it works at once and cannot be
evicted), but an owner who would rather not carry this risk should not set a recovery key. Having
one is visible on the ledger.

**Choosing the delay.** It should be longer than the time in which the owner is sure to notice an
alert, and short enough to fit between noticing a loss and the deadline. With a 30-day check-in
period, 3 to 7 days is a reasonable range. The app should warn when the deadline is closer than the
delay, because from then on a lost key cannot be recovered.

**What is left (this is the smallest safe version).**

1. *A loss discovered late.* A recovery must start at least `recoveryDelay` before the deadline.
   Owners often find out they have lost a key when they try to check in, close to the deadline, and
   then it is too late: the vault releases to the heirs. The fix is to let a recovery in progress
   hold the timeout for a bounded time and let finishing it count as a check-in. That gives the
   recovery key the power to delay a release, and makes "owner dead, secret stolen" worse (the thief
   could always finish), so it needs its own analysis: a bound on the hold, and probably a guardian
   override. Not done in this pass.
2. *A delay longer than the check-in period.* With (1), the delay could be required to exceed
   `maxPeriod`. Then a routine check-in would always cancel a thief's recovery, even if the owner
   never saw the alert. Under the current rule the delay must be shorter than the period, so the
   protection relies on the owner noticing.
3. *Owner-signed key rotation.* An owner who lost one of two keys can use the recovery key to
   replace it, but must not sign anything during the delay. A direct rotation signed by the
   remaining key would be simpler; it also lets a thief with one key evict the owner at once, which
   is why it is not here.
4. *Setting a new recovery key.* The recovery key is set at deployment and replaced only by a
   completed recovery. After a cancelled one the vault has none, for good. Letting an owner key set
   it (through the settings update, D17) is the obvious fix and was left out on purpose: it would
   give a thief holding one of the owner's two keys a way to lock the owner out (set a recovery key,
   start a recovery, wait for one unanswered delay), where today that thief and the owner can only
   overwrite each other. It would equally let the owner evict the thief. Which of those matters
   more is a product decision, not a detail.
5. *An alert the owner will see.* The demo app shows a warning on the owner's dashboard while a
   recovery is in progress, with the one action that cancels it. That only helps an owner who opens
   the app: an owner who is not using it needs another channel (a notification, an email from a
   watcher), which does not exist yet.
6. *A hardware-held recovery key* (a signature instead of a secret), if paper secrets prove too
   easy to copy. It would cost one more signature circuit.

## D19: The vault deploys in stages, because it does not fit one block (2026-11-26)

**Problem.** The first deployments to a real network were refused: a block may write 50,000 bytes of
state, and the sixteen-circuit vault writes 48,637 before fees ([VALIDATION.md](VALIDATION.md) V14).
The simulator has no block limits, so no test could have shown this.

**Decision.** Deploy the contract with the circuits a vault needs first, and add the rest
afterwards, one maintenance transaction each. The deploy transaction carries the complete initial
state (every ledger field, the will root, the owner commitments) and nine circuits; the verifier
keys of the other seven are inserted with `VerifierKeyInsert`, signed by the contract's maintenance
key. The order puts the least urgent first to be deferred: settings updates, recovery, will updates,
the attestation trigger. Nothing about the contract's code or state changes, and a circuit that is
not in yet simply cannot be called.

**Why not shrink the contract.** Merging circuits (one `claim` with a flag, one owner circuit that
dispatches on an action) would make each circuit larger and the wallet check-in is already 29 rows
from doubling its prover key ([VALIDATION.md](VALIDATION.md), "Circuit headroom"). Dropping features
to fit a deployment limit is the wrong trade when the ledger offers a way to add them.

**What this costs.** Eight transactions instead of one, about two and a half minutes, and about
30 DUST in all. A crash part-way leaves a vault missing features until the inserts are finished;
the script records the pending circuits and resumes.

**What it exposes: the maintenance key.** Every contract deployed through Midnight.js has a
maintenance authority, a key that can insert and remove verifier keys. Staged deployment needs it
for a few minutes. After that it is a standing risk: whoever holds it can replace a circuit's
verifier key, which means changing the vault's rules. Today the deployer's device keeps it. The
intended end state is to give it up after the last insert, by replacing the authority with one that
nobody can satisfy, so the vault is immutable. That step is not built or tested yet
([THREAT_MODEL.md](THREAT_MODEL.md)); until it is, the maintenance key deserves the same care as the
owner's own keys.

## D20: Sealed messages are kept off the chain; the vault is only their signal (2026-11-26)

**Problem.** A dead man's switch is wanted for more than money: a letter, the recovery phrase of a
wallet kept outside the vault, documents a journalist wants published if they cannot publish them.
A contract can pay out because the chain holds the tokens. It cannot hold a secret: everything a
contract stores is public, so someone outside the chain has to keep a decryption key until release.
A time-lock service does not fit, because a time lock cannot be cancelled by a check-in.

**Decision.** A message is encrypted on the owner's device (AES-256-GCM) under a key derived from
two halves. The recipient holds one half and the sealed text. The other half is split among the
vault's guardians with Shamir's scheme over GF(256): one piece each, and as many needed as the
vault needs guardian votes. Guardians hand their pieces over when the vault's public state says
released. The code is [`sdk/src/sealed.ts`](../sdk/src/sealed.ts); the demo's Messages tab runs it.

- Guardians alone cannot read a message: they never hold the recipient's half.
- The recipient alone cannot read it early: they never hold the guardians' half.
- Every piece has a fingerprint in what the recipient holds, so a wrong or damaged piece is caught
  on arrival and named.
- The key is bound to the vault's address, so sealed text moved to another vault does not open.

**Nothing goes on the chain.** Sealing, handing over a piece and opening are not transactions. The
ledger has no field for messages, so it does not show that one exists, who wrote it or who it is
for. The contract is unchanged.

**What it does not enforce.** The vault enforces the timing of money. For a message it only gives
the signal, and keeping a piece until then is a promise: the needed number of guardians, together
with the recipient, could open a message early. Taking a message back relies on guardians' apps
replacing their pieces, so a kept copy of an old piece and the old sealed text would still open the
old message after a release. Both are in [THREAT_MODEL.md](THREAT_MODEL.md).

**Why reuse the guardians.** They are already the people the owner trusts to say the owner has
died, they are already hidden on the chain, and the owner already chose how many must agree. A
second set of key holders would be a second thing to set up and explain.

**Not built yet.** Live mode has no messages. There, pieces and sealed text have to travel inside
the guardian and heir invitations, and a guardian needs a way to deliver a piece without learning
who the recipient is. Files, not only text, need storage outside the app.

## D21: The seal register: key pieces can travel through a contract that asks the vault first (2026-11-27)

**Problem.** D20 leaves two gaps. A guardian who hands a piece over by hand has to know who the
recipient is, so the owner must tell every guardian who the message is for. And a message for
everyone, such as a reporter's documents, has no single recipient to hand pieces to: it needs a
public place where pieces appear only after the release, and a way for a reader to know the text
was not written afterwards.

**Decision.** A second contract, the seal register
([`codicil_seals.compact`](../contracts/src/codicil_seals.compact)), sits beside a vault. When a
message is sealed, the owner's device records a fingerprint of the sealed text and a commitment to
every piece of its key. A commitment is a hash that fixes a value without showing it. After the
release, a guardian sends a piece to the register's `handOver` circuit. The register asks the vault
with `vault.isReleasedForContract()`, checks the piece against its commitment, and writes it to the
public ledger. The reader collects the pieces from the ledger. The SDK side is
[`sdk/src/seals.ts`](../sdk/src/seals.ts).

This amends D20 and does not replace it. A message delivered by hand still leaves nothing on the
chain, and stays the default for a message to one person. The owner chooses the route for each
message. A public disclosure always goes through the register.

**Why.**

- A guardian no longer has to know who a message is for. They hand the piece to the contract from
  any wallet. A private message still needs the half of the key only its recipient holds, so
  publishing the guardians' pieces opens it for nobody else.
- A wrong piece cannot be planted. The register accepts a piece only if it matches a commitment made
  when the message was sealed.
- The fingerprint shows the sealed text existed before the owner went silent, and that the copy a
  reader holds was not changed.
- A disclosure for everyone needs a channel everyone can read. The ledger is one, and the contract
  keeps it shut until the release.

**What goes on the chain.** Per sealed text: its fingerprint, how many pieces exist and how many are
needed, a commitment to each piece, and a time the seal was recorded before. After the release: the
pieces that guardians handed over. Separately, the fingerprint of a public statement the owner
stands behind (the `state` circuit, used for a canary). The register also stores the vault's
address and a commitment to the keeper's secret. The keeper is the owner's device, the only one
that may seal or take a seal back.

**What does not.** The message, the sealed text, the key, the recipient's half, who the recipient
is, and who the guardians are.

**Why one register per vault.** The register stores the vault it asks as a contract reference fixed
in its constructor, the same pattern as the example escrow, which the tests already prove end to
end. It keeps a vault's seals apart from everyone else's, and it lets the keeper be one secret.

**Why piece commitments use the contract's `persistentHash`.** The register has to recompute a
commitment inside the `handOver` circuit. `persistentHash` is the hash a Compact circuit can
compute and whose result is stable across compiler versions. The SDK computes the same value with
the contract's own generated `pieceCommitment` function, so the two cannot drift apart. The checks
a recipient keeps off the chain (D20) are separate and unchanged.

**Why "sealed before" and not "sealed at".** A Compact circuit cannot read the block time. It can
only compare it. The owner's device proposes a time a few minutes ahead, and `seal` asserts
`blockTimeLt(sealedBefore)`. The ledger therefore holds an upper bound: the block that accepted the
seal was earlier than that time. `seal` also asserts that the time is less than an hour ahead of the
block, so a keeper cannot record a date far in the future.

**Why nothing is sealed after the release.** `seal` asks the vault too, and refuses once it has
released. Without that, whoever held the keeper's secret after a release could seal a new text and
hand its pieces over at once, and it would look like something the owner left behind. With it,
every seal on a register was made while the owner could still check in. An independent review of
the contract found this gap; a test now covers it.

**What it costs.**

- A trace. The chain shows that a vault has a register, how many sealed texts it holds, and how
  many pieces each needs. A message delivered by hand shows none of this.
- One more contract to deploy for each vault that uses it.
- It rules the public route and not the people. Guardians can still share pieces somewhere else.
- A public disclosure has no recipient holding a half of the key. The needed number of guardians,
  acting together, can open it early without anyone else.
- Taking a seal back removes it from the register, so the register accepts no piece for it. Copies
  of the old sealed text and old pieces that people kept still fit together.

**How a register proves whose it is.** The vault does not know its register. Anyone can deploy a
register that points at any vault and seal a text of their own in it, and that vault's release
would open it. An independent review found this. The fix needs no change to the vault. The vault's
ledger already holds a commitment to its owner's key: a hash of the key and a secret salt, which
hides both. The register has two circuits, `provePasskeyOwner` and `proveWalletOwner`, that take
the owner's key and salt as private inputs, compute the same commitment, and record it. A
zero-knowledge proof shows the keeper knew a key and salt that produce it, and reveals neither.
A reader compares the two public ledgers: if the register holds the vault's own owner commitment,
the vault's owner made it. Someone else's register cannot hold it, because producing it takes the
salt, which never leaves the owner's device. The commitment functions are repeated in the register
byte for byte, and a test fails if they differ from the vault's.

Two limits. When the owner's key changes (a recovery), the vault's commitment changes and the old
proof no longer matches, so the owner proves it again; until then readers are told the register
is unproven. And the proof shows who made the register, not that every seal in it is wise to
trust: the keeper's secret still guards `seal`.

**Where it runs.** In the contract tests, in the guided demo, and on Preview through the network
script, where it refused a piece before the release and accepted two after it, with two proofs in
each transaction ([results](../preprod/results/v14-preview.md)). The reader page reads that
register with no wallet and opens its sealed text. Live mode does not create a register yet.

The owner proof is newer than that run. Its two circuits have real proofs made locally with the
full keys (`npm run preprod:dryrun -- --seals --prove`), and the network script runs
`provePasskeyOwner` as its own step. A second run on Preview on 27 November 2026 stopped during
deployment, when the network's wallet sync returned server errors, so the proof has not yet been
recorded on a network. The register from the first run predates it, and the reader page says so:
it reports that register as not proven.

## D22: No single device, domain or company holds a secret alone (2026-11-28)

**Problem.** Until now, each secret lived in one place. An owner's will, salts and guardians'
secrets sat in one browser's local storage, guarded by a passphrase backup, which is a seed phrase
by another name. A sealed message's recipient kept the sealed text and their half of the key on
their own device, so losing that device lost the message. Heirs' keys were made on the owner's
device, so the owner knew them. And a passkey only works on the website it was made on: if the
domain lapses or changes hands, every passkey made there stops working, and whoever holds the
domain can ask those passkeys for signatures. Files (a PDF, a scan) could not be sealed at all.

**Decision.** Five parts.

1. **One identity root per person, behind several key slots**
   ([`sdk/src/slots.ts`](../sdk/src/slots.ts)). A root is 32 random bytes. Everything a person
   holds for a vault (an heir's key, a guardian's secret, an encryption key, the key to their
   records) is derived from it with HKDF and a label, so the root is the one thing to protect. The
   root is stored encrypted in a keyring with one or more slots, any one of which opens it:
   - **passkey**: the WebAuthn PRF extension returns the same 32 bytes from the same passkey on
     every device it syncs to. Convenient, and tied to the website.
   - **recovery code**: 128 random bits written as 26 characters with a check character, to print
     or write down. Tied to nothing. It is random, not a passphrase a person chooses, so it needs no
     slow key stretching.
   - **wallet**: a hash of the wallet's signature over a fixed message. Ed25519 signatures are
     deterministic, so the same wallet gives the same secret; the slot is only added after two
     signatures agree. Tied to the wallet, not to a website. Lace's Midnight `signData` (DApp
     connector 4.1.0) signs with BIP-340 Schnorr, which normally adds fresh randomness, so Lace is
     expected to fail that check; the app then says so and offers the other slots. A Cardano wallet
     signing with Ed25519 (CIP-30) passes it.
   Losing the domain closes the passkey slot and leaves the others. A copy of the app hosted
   anywhere else opens the same keyring through them.

2. **People make their own keys.** An heir or a guardian creates their root on their own device and
   sends the owner a **reply**: commitments and a public encryption key only. The owner never
   learns an heir's key or a guardian's secret. The older flow, where the owner's device makes the
   keys and sends them in an invitation, stays for the guided demo and as a fallback.

3. **Encrypting to a person** ([`sdk/src/box.ts`](../sdk/src/box.ts)). Every person has an X25519
   key derived from their root. Anything meant for them (a recipient's half of a sealed key, a
   guardian's piece, a fresh heir letter) is encrypted to that key with an ephemeral X25519 key,
   HKDF-SHA-256 and AES-256-GCM, and can then be stored in public. Nobody has to keep it safe,
   because only its recipient can open it.

4. **Sealed files** ([`sdk/src/sealed-file.ts`](../sdk/src/sealed-file.ts)). A file is sealed as
   a D20 message whose body is the file's name, type and bytes, padded to a Padmé size so the
   stored size says little about the real one. The body is too large to carry in a letter, so it
   goes to a blob store, and what people hold is a **pointer**: everything in the sealed text
   except the body, plus where the body is stored, its length and its SHA-256. At release the app
   does every step itself: it reads the pieces the guardians handed over from the seal register,
   fetches the body, checks its hash, rebuilds the key, opens the file and offers it for download.
   The fingerprint the register records is the fingerprint of the whole sealed text, so the
   register's contract is unchanged. Files are capped at 25 MiB for now.

5. **Where bodies are stored** ([`sdk/src/blobs.ts`](../sdk/src/blobs.ts)). A small interface,
   `put(bytes) → id` and `get(id) → bytes`, with three implementations: in memory (tests and the
   guided demo), the ar.io sandbox (live mode), and Arweave mainnet later, behind the same code.
   **Arweave mainnet is deferred.** The sandbox never posts to real Arweave and purges uploads after
   about three days, and the app says so beside every upload. Its free tier takes items up to 5 MiB
   (measured on 28 November 2026), so live mode seals files up to 5 MiB until paid storage is set
   up; the guided demo keeps the 25 MiB limit.

**Where pointers travel.** A private file's pointer is encrypted to its recipient and handed over
with the invitation, so the chain does not show that a file exists. A public disclosure's pointer is
meant to be found and can be published next to the register.

**Guardians hand over by themselves.** A guardian's app that is opened after the release sends
every piece it holds to the register without being asked. Services that watch a vault and hand
over automatically ("keepers") are on the roadmap, not in this change.

**The domain, and the contract.** No contract change is in this decision. Live mode now requires a
recovery key when a vault is created, so no vault depends on a passkey alone. The recovery key can
already replace the owner's keys, for example with a wallet key and no passkey, which switches the
passkey off after the recovery delay. A direct "switch off the passkey" circuit waits for the next contract
change, so the vault is recompiled and redeployed once ([ROADMAP.md](ROADMAP.md)).

**Why not a social login or an embedded wallet provider.** As of 28 November 2026, none of the
providers that offer email, social or passkey sign-in for Midnight (Turnkey, Dynamic, Midnight
Passport, Kuira) has a usable Midnight web SDK. Even once they do, they tie an email address to
"has a Codicil vault", which is the link the rest of Codicil hides, and they ask an inheritance that
may wait twenty years to depend on one company. One can be added later as another key slot.

**What this does not fix.** The passkey slot still depends on the passkey provider (Apple, Google,
a password manager), which syncs it end to end encrypted. PRF is not available on every browser and
provider, so the recovery code is always offered. A sealed file still opens early if enough
guardians and its recipient agree to, as in D20.
