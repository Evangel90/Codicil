# Roadmap

Each phase has a definition of done. A phase is closed only when its tests pass in CI and its
results are written down ([VALIDATION.md](VALIDATION.md), [DECISIONS.md](DECISIONS.md)).

## Milestones

| Phase | Deliverable | Done when | Status |
|---|---|---|---|
| 0 | Validation gates V1–V15: every Midnight primitive Codicil relies on | Each gate passes or has a recorded fallback | ✅ 15 of 15. V14 (end-to-end on Preprod) passed on 26 Nov 2026 |
| 1 | Vault core: check-ins by passkey and wallet, timeout, release, claim, events | Full compile with proving keys; tests; CI green | ✅ |
| 2 | Multi-heir will: shares, tranches, backup heirs, will updates, payout maths | Simulator and property tests | ✅ Property tests found and fixed a design flaw (D9) |
| 3 | Hidden k-of-n guardians, veto, attestation trigger | Tests; threat model | ✅ 12 circuits full-compiled; [THREAT_MODEL.md](THREAT_MODEL.md) |
| 4 | Web app with an end-to-end demo | Full lifecycle in the UI; browser tests | ✅ In-browser demo of the real contract. 🟡 Live mode (`#/app`): built, run end to end on Preview from a script and, at the hosted address, from a browser with a stand-in for the wallet extension; with Lace itself, by hand, it connects and Face ID works; a transaction approved in Lace is not on record |
| 5 | Cross-contract `isReleased` hook and the inheritable escrow | Multi-contract test; a Preprod transaction | ✅ Simulator, and a Preprod transaction with two proofs ([VALIDATION.md](VALIDATION.md) V14) |
| 6 | Docs, pitch, blog post | README and docs complete; deck and video | 🟡 Docs, [deck](https://docs.google.com/presentation/d/1VR4xK4RZh-iUJ0ZJxwkAUZDbdZQVyDT6Rm4A4cc3_ig/edit?usp=sharing) and [video](https://youtu.be/MmpgylKrXhs) done; blog in progress |
| 7 | Stretch (below) | Each with tests and docs | ⚪ |

## Next

1. **Done: Preprod (V14).** The vault ran end to end on Preprod and Preview on 26 November 2026,
   with software keys in the passkey and wallet formats. It deploys in stages, because it does not
   fit one block ([D19](DECISIONS.md)).
2. **Give up the maintenance key after deployment**, so nobody can change a deployed vault's
   circuits ([D19](DECISIONS.md), [THREAT_MODEL.md](THREAT_MODEL.md)).
3. **Built: live mode in the app** (`#/app`). A person creates and uses their own vault on Preview or
   Preprod through Lace; heirs and guardians act from their own browsers with an invitation. Its
   store and chain code ran end to end on Preview with a wallet built from a seed. What it does not
   do yet is listed [below](#live-mode-what-it-does-not-do-yet).
4. **Mostly done: proving live mode.** A vault's whole life ran from a browser at the hosted
   address on Preview, check-in included, with the app's own proof client
   ([results](../preprod/results/live-browser-preview.md)), and from a script on Preprod. Left: a transaction
   approved in the Lace extension itself on record (by hand it connects and Face ID works), and
   the browser run on Preprod.
5. **Partly done: hosting.** The app is at [use-codicil.vercel.app](https://use-codicil.vercel.app),
   built from a copy of the vault compiled for that address ([D12](DECISIONS.md),
   [deploy/README.md](../deploy/README.md)), so the guided demo checks in with a real passkey there.
   The proving keys are served from a second free site, and live mode there ran a vault's whole
   life on Preview from a browser. What is left: see [the hosted app](#the-hosted-app-what-is-next).
6. ~~**Heirs create their own keys** on their own devices, and send the owner only a commitment.~~
   Done in live mode ([D22](DECISIONS.md)): heirs and guardians answer an invitation with a reply,
   and the owner seals their letter to them. The guided demo still makes them on the owner's device.
   Next: **keepers**, services that watch a vault and hand over guardians' pieces without being
   asked, and a direct **switch off the passkey** circuit, which waits for the next contract change
   so the vault is recompiled and redeployed once (today a recovery can replace the passkey with a
   wallet key, after the delay).
7. **Built: sealed messages and files in live mode, for one heir.** The owner adds a seal register
   beside a live vault (deployed in stages and resumable, kept by a secret derived from the owner's
   root, proved to be the owner's), and seals words or a file for an heir who made their own key.
   A file's encrypted body goes to the ar.io test sandbox. The heir's sealed text or pointer and
   each guardian's pieces travel as follow-ups sealed to their keys, like letters. After the
   release a guardian's app hands its pieces over through the register by itself, and the heir's
   app collects them, fetches and checks the body, and opens it. Tested on the in-memory chain,
   and run on Preview from a script on 28 November 2026
   ([results](../preprod/results/live-app-preview-sealed.md)).
   Still to do: public disclosures and the canary in live mode; taking a
   sealed message back; paid, lasting storage instead of the sandbox; owner proof by wallet key.

## Live mode: what it does not do yet

Stated plainly, so nobody relies on it for more than it is.

- **A transaction approved in the Lace extension is not on record.** The whole flow ran on Preview
  from a browser at the hosted address, with a stand-in for the extension that has the DApp
  connector 4.1.0 shape and hands every request to a real wallet. With the extension itself, by
  hand, Lace connects and Face ID works. The adapter
  ([`app/src/live/lace.ts`](../app/src/live/lace.ts)) is written from the connector's types. How
  Lace answers `connect` when it is on a different network than the one asked for is an assumption.
- **A first check-in needs its 448 MB key before its own deadline.** A check-in names its next
  deadline when the passkey signs, and must land before it. The key is fetched after the
  signature. On a fast line that is a minute or two. On the line the hosted run was made from
  (about 1 MB/s that evening) the key did not arrive inside a 5-minute or a 30-minute testing
  period, so the run put it in the browser's cache first; after that a check-in took 41 seconds.
  With a real rhythm, in days, a slow first download is only slow. With testing timers on a slow
  line the first check-in fails. The fix is to fetch the key before asking for the signature, or
  as soon as the vault exists.
- **Downloads inside the app were slower than the line.** In the hosted run the app's own downloads
  of keys ran at about 0.2 MB/s while plain downloads of the same files, from the same browser on
  the same line, ran at 0.6 to 1 MB/s. The cause is not established.
- **From the hosted address, Chrome asks before the app may call a proof server on your computer.**
  Until the person chooses Allow, the request is refused and the app can only tell that nothing
  answered. The message for that case says so.
- **A private window will not keep the 448 MB key.** Chromium refuses to cache a file that large
  there. The app then holds it in memory for that visit and fetches it again on the next.
- **In a browser it has run on Preview only.** From a script it also ran on Preprod. Nothing in it
  is specific to a network.
- **Test networks only**, and they can be reset. Tokens have no value.
- **One address for each build.** A vault's passkey circuits are compiled for one web address
  ([D12](DECISIONS.md)): `http://localhost:5173` in this repository, `https://use-codicil.vercel.app`
  in the hosted copy. At any other address the app offers a key stored in the browser, which is
  weaker than a passkey. A vault made at one address cannot be checked in to from another, and
  moving the hosted app to a new address would strand the passkeys of vaults made at the old one.
- **A sealed will cannot be changed.** The contract supports changing the will, the guardians and
  the attestor; the demo shows them. Live mode does not offer them yet, and deploys with no release
  fee. Its records hold the will as key fingerprints, so a later will change works the same for
  heirs who made their own keys.
- ~~**No recovery key.**~~ Every live vault now has one, derived from the owner's root, so the
  printed recovery code replaces a lost passkey after a public delay (a quarter of the check-in
  period, one to seven days). With testing timers the delay (at least a day, the contract's floor)
  is longer than the time to the deadline, so a recovery there cannot finish, and the app says so.
- ~~**The owner's device makes the heirs' keys.**~~ By default each heir and guardian makes their
  own and the owner holds only fingerprints. "Make their keys for them" remains for trying the app
  alone; then whoever holds an heir's invitation can claim that share.
- ~~**Secrets live in the browser's local storage, unencrypted.**~~ Records are encrypted under the
  person's root; Face ID (where WebAuthn PRF is supported) or the printed recovery code opens them,
  and the backup file needs no passphrase.
- **Face ID unlock has not been tried with a real passkey provider.** It is tested with Chrome's
  virtual authenticator. Browsers and providers without PRF fall back to the code, which then has to
  be typed at each visit.
- **Unlocking with Lace is likely unavailable.** The connector's `signData` signs with BIP-340
  Schnorr by default, which normally adds fresh randomness, so the app refuses the wallet unless two
  signatures agree. It has not been tried with Lace.
- **The maintenance key is kept**, in the owner's record and backup. Whoever holds it could change
  the vault's rules ([D19](DECISIONS.md)). Giving it up after deployment is item 2 above.
- **Deposits cannot be taken back out**, and a claim pays the wallet the heir is connected with, so
  the payment is visibly from the vault to that address.
- **The activity list is local.** It shows what was done from this browser, not what others did.
  Events from the network (a will change, a recovery) are not followed yet.
- **A proof server must be running on the person's own machine**, and the first check-in downloads
  a 448 MB key.
- **Sealed messages have not run on a network.** Adding the register, sealing, handing over and
  opening are tested on the in-memory chain, and the register's own circuits ran on Preview through
  the network script. Files are kept in the ar.io sandbox, which deletes them after about three days
  and takes at most 5 MiB. Only an heir who made their own key can receive one, and every guardian
  must have made their own keys.
- **Only the owner's passkey can check in.** The wallet-key check-in the contract supports is not
  offered in live mode.

## The hosted app: what is next

What is hosted today costs nothing: the app on Vercel's free plan and the proving keys on Render's.
In order:

1. ~~**Serve the proving keys.**~~ Done, with a limit. Live mode fetches each circuit's keys when
   it needs them: 2.7 GB, the largest file 470 MB. Vercel's free plan refuses files over 100 MB, so
   [`render.yaml`](../render.yaml) builds them on Render's free static hosting and serves them at
   [codicil-keys.onrender.com](https://codicil-keys.onrender.com). Render accepted every file. The
   470 MB key downloads whole, a browser on the hosted app reads it across origins, and the files
   we compared are byte for byte those of a compile on a laptop.
   **The limit is traffic.** Render's free plan [includes 5 GB a month](https://render.com/docs/outbound-bandwidth).
   A browser keeps a key after its first download, but a first passkey check-in costs 470 MB, so
   the free plan covers about ten of them a month. Past that, Render stops the site until the next
   month, or bills each further GB if the account has a payment method. That is enough to show
   live mode, not to run it for the public. Before then the keys need a host that does not meter
   traffic this tightly (object storage with free egress is the first thing to look into), or the
   server in item 3.
2. ~~**Prove live mode at the hosted address.**~~ Done on 29 November 2026 on Preview: a vault
   created, funded, checked in with a passkey, released and claimed from a browser, 13 transactions
   ([results](../preprod/results/live-browser-preview.md), [how it was run](VALIDATION.md#live-mode-at-the-hosted-address-2026-11-29)).
   The wallet extension was a stand-in answered by a real wallet; with Lace itself, by hand, the app
   connects and Face ID works. Still to put on record: a transaction approved in Lace.
3. **A hosted proof server**, so a person needs only Lace and their face. This is the step that
   costs money: a proof needs a machine with gigabytes of memory, for as long as the service runs.
   [`deploy/proof-server`](../deploy/proof-server/README.md) is ready and ran a vault's whole life on
   Preprod from a script. The same machine can serve the keys.
4. **Make a check-in lighter.** Today the browser downloads a 470 MB key once and sends it to the
   proof server with every passkey check-in. Two ways to look into: a proof server that keeps the
   keys itself, so the browser sends only the inputs, and a smaller passkey circuit.
5. **An address of our own.** Passkeys are tied to the site's address for good, and
   `vercel.app` belongs to Vercel. A domain Codicil owns should be chosen before real vaults exist.
6. **Stop trusting the prover.** Whoever runs a hosted proof server can read each proof's private
   inputs. Proving in the browser, or in an enclave the person can check, would remove that. Until
   then it stays an opt-in with the warning shown.

## What funding would pay for

Codicil has been built with no budget, on free plans and test networks. These are the things that
free plans cannot cover, largest effect first. The amounts are our estimates, not quotes.

| Need | What it unlocks | Size |
|---|---|---|
| A proving server (16 GB of memory, two proofs at a time) that also serves the keys | Live mode with only Lace and Face ID: nothing to install | Tens of dollars a month for one machine. More machines as use grows: a passkey check-in holds a worker for about 25 seconds |
| A domain | An address that passkeys can depend on for years | Tens of dollars a year |
| A security audit of the vault, the seal register and the in-circuit passkey check | Mainnet with real value. Nothing should hold real funds before this | The largest single cost. Circuit audits are usually priced in the tens of thousands of dollars |
| Lasting storage for sealed files (Arweave, paid per upload) | Sealed files that outlive their owner. The test sandbox in use today deletes them after about three days | Paid per megabyte stored, once |
| Fees for new users (DUST sponsorship) | A first vault without visiting a faucet or holding tokens | Grows with the number of vaults |
| Time | Keepers that act for guardians, notices to heirs from the network, unlinkable check-ins, hidden payout amounts, the work in the list above | The rest of this roadmap |
| Legal review in each market | A statement of how a Codicil release sits beside a will and probate | By country |

How Codicil could pay for itself after that is in [BUSINESS.md](BUSINESS.md#revenue).

## After that

- **Contract improvements.** They change the circuits, so a vault must be redeployed to get them;
  each is merged only once it is built, tested and reviewed. ✅ marks the ones that are built:
  - ✅ notice to heirs' apps when the will changes (an event, [D14](DECISIONS.md));
  - ✅ an optional grace period between the deadline and the switch ([D15](DECISIONS.md));
  - ✅ an optional release fee ([BUSINESS.md](BUSINESS.md), [D16](DECISIONS.md));
  - ✅ owner-signed updates to guardians and the attestor ([D17](DECISIONS.md));
  - ✅ a recovery key, in its smallest safe form ([D18](DECISIONS.md)). Still open: a recovery that
    can outlast the deadline (for a loss discovered late), and owner-signed rotation of a single
    lost key.
- **Hiding payout amounts** with pre-split shielded coins or batched claims ([D8](DECISIONS.md)).

## Stretch (Phase 7)

- **Unlinkable check-ins:** a liveness registry so observers cannot tell which vault checked in.
- **Sealed files:** the demo seals short texts with the key split among guardians (D20, D21).
  Larger files need the sealed bytes stored on IPFS or Arweave, with only the fingerprint on the
  register.
- **Executor disclosure:** prove single facts about the will to a court or tax authority without
  revealing the rest ([PRIVACY.md](PRIVACY.md)).

## How the work is divided

The work splits into four tracks, each with its own tests:

| Track | Scope |
|---|---|
| Contracts | `contracts/`: circuits, modules, simulator and property tests, full compiles |
| SDK | `sdk/`: keys, witnesses, signing formats, will builder, letters, errors |
| App | `app/`: design, wizard, views, demo chain, browser tests; live mode after V14 |
| Docs and pitch | `docs/`, README, deck, video, blog, community posts |
