# Progress by Wave

## Wave 3 (November 2026): first submission

Everything in this repository was built during Wave 3. It is a new project, not a fork.

**Validation first (23–24 Nov).** Before building, we tested every Midnight primitive the design
depends on in a throwaway spike ([`codicil-spike/`](../codicil-spike), [VALIDATION.md](VALIDATION.md)):

- Real Face ID / Touch ID passkey signatures verify inside a circuit. We found that Chrome
  randomly lengthens the signed browser data and made the verifier accept both forms.
- Real Cardano wallet (CIP-30) signatures verify inside a circuit.
- Merkle membership, payouts without integer division, shielded payouts, cross-contract calls,
  events and Curve25519 key conversion all work. All 15 gates pass, the last one (end to end on
  Preprod) on 26 November 2026.
- We found a Compact compiler crash and worked around it.

**Contracts (24 Nov).** The vault: passkey and wallet check-ins, will updates, timeout, hidden k-of-n
guardians, an attestation trigger, owner veto, release, multi-heir claims with tranches and backup
heirs, a payout cap and the cross-contract hook. Plus `inheritable_escrow` as an integration example.
204 simulator tests, each successful call checked against the ZK circuit; property tests found a
design flaw that is now fixed ([D9](DECISIONS.md)).

**SDK (24 Nov).** Witnesses, will builder, passkey and wallet format conversion, heir letters, and
an error catalogue with plain-language messages for every contract error.

**App (24 Nov).** A web app that runs the real contract in the browser:

- a landing page whose 3D point field changes shape as you scroll through how it works;
- a seven-step setup wizard with presets and a plain-words review that flags risky choices;
- owner, heir, guardian and public views, a Privacy Lens, and a guide to who acts next;
- check-ins with real Face ID / Touch ID, will changes, printable heir letters with QR codes that
  heirs check on their own device, calendar reminders, and a ⌘K command palette;
- works on phones;
- browser tests that use Chrome's real WebAuthn API.

**Docs.** README, [ARCHITECTURE](ARCHITECTURE.md), [PRIVACY](PRIVACY.md),
[THREAT_MODEL](THREAT_MODEL.md), [TESTING](TESTING.md), [DECISIONS](DECISIONS.md) (D1–D13),
[ERRORS](ERRORS.md), [ROADMAP](ROADMAP.md), [BUSINESS](BUSINESS.md),
[JUDGES_QUICKSTART](JUDGES_QUICKSTART.md).

**Live mode.** The app at `#/app` runs the vault on Midnight Preview or Preprod through the Lace
wallet, for real people: the owner's own heirs and guardians, real timers, a staged deployment that
resumes, invitations for heirs and guardians, backups ([ARCHITECTURE](ARCHITECTURE.md#two-chains-and-the-wallet-boundary)).
It ran end to end on Preview and Preprod from a script, with a wallet built from a seed, and on
Preview from a browser at the hosted address, check-in included
([results](../preprod/results/live-browser-preview.md)).

**Hosted.** The app is at [use-codicil.vercel.app](https://use-codicil.vercel.app) on free plans,
compiled for that address so Face ID works there, with the proving keys on a second free site
([deploy/README.md](../deploy/README.md)).

**More than a will.** In the guided demo a vault also releases words and a signal: sealed messages
for one person, delivered by hand or through a new contract, the seal register
([`codicil_seals.compact`](../contracts/src/codicil_seals.compact), [D21](DECISIONS.md)); a public
disclosure anyone can open once the vault has released; and the vault's public status read as a
canary. The register accepts a piece of a key only after the vault says it has released, with the
same cross-contract call the savings example uses. It ran on Preview beside a vault
([results](../preprod/results/v14-preview.md)). For developers: [BUILD_ON_CODICIL.md](BUILD_ON_CODICIL.md).

**Pitch.** A [demo video](https://youtu.be/qpK3J0i2vMg) and a
[six-slide deck](https://docs.google.com/presentation/d/1VR4xK4RZh-iUJ0ZJxwkAUZDbdZQVyDT6Rm4A4cc3_ig/edit?usp=sharing).

**Not done yet, stated plainly:** public disclosures and the canary in live mode, a transaction
approved in the Lace extension itself on record (by hand it connects and Face ID works; our tooling
cannot click an extension), a browser run of live mode on Preprod, changing a sealed will in live
mode, a hosted proof server, and the blog post. Payout amounts are not hidden yet
([PRIVACY.md](PRIVACY.md)).

**What changed since the last Wave:** Codicil started in Wave 3 (first commit 23 Nov 2026), so there is no earlier version to compare against.
