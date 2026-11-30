# Business

## What Codicil is

Codicil is a privacy protocol on Midnight for **private conditional release**. You set what should
be released, to whom, and on what condition. The network enforces the rule without seeing the plan.
The first condition is silence: you check in with one touch of Face ID, and if you ever stop, the
vault releases what you chose.

One vault can release four things:

| Release | To whom | Example |
|---|---|---|
| Value | People you name, each with a share | Savings reach a family |
| A sealed message | One person | A letter, a file, a recovery phrase |
| A public disclosure | Everyone | Documents a reporter could not publish |
| A signal | Anyone watching, and other contracts | A canary; a contract that pays out only after the release |

Passing on savings is one use, not the product. The product is the switch, and the fact that it
stays private.

## The problem

There is no safe way to say "if I go silent, release this". Each way of doing it today gives
something up:

- **Give it to a custodian.** A company or a lawyer holds the keys and decides when the condition
  is met. You give up control.
- **Put it on a public chain.** A dead man's switch on a public blockchain works, but it publishes
  the plan in advance: who receives what, and how recently you were active. You give up privacy, and
  the people named become targets for scams and coercion.
- **Write it down.** A seed phrase or a document in a drawer works for whoever finds it first. You
  give up security.

A family with savings in self-custody, a reporter holding documents, an organisation that wants to
publish a canary, and a contract that must wait for an event all meet the same problem.

## How big the problem is

These figures are about the problem itself: value and secrets that only their owner can unlock,
with no plan for when the owner cannot act.

- **Most holders have no plan.** In a 2025 survey of 1,250 crypto investors worldwide by Traders
  Union, only 18% had formally included crypto in their estate planning, and only 24% believed the
  person they intend it for could get to most of it without help
  ([report](https://tradersunion.com/interesting-articles/crypto-inheritance-tu-research/)). A
  CoinCover survey of 2,000 UK self-custody holders with over $10,000 found 52% had made no
  provision, and 72% had experienced or seen an access close call
  ([report](https://www.coincover.com/hubfs/The%20Crypto%20Inheritance%20Black%20Hole%20Report%20-%20CoinCover.pdf)).
  An older survey by the Cremation Institute (1,150 investors, 2020) found 23% had a documented plan
  ([report via Yahoo Finance](https://uk.finance.yahoo.com/news/only-23-hodlers-crypto-estate-155050564.html)).
- **Value is already being lost.** Chainalysis estimated in 2018 that between 2.3 and 3.7 million
  bitcoin may be permanently lost, a share of it to owners who never passed on their keys
  ([Cointelegraph](https://cointelegraph.com/news/lost-bitcoin-may-be-a-donation-but-is-it-hindering-adoption)).
  Other studies put the number between about 1.5 million and over 6 million. These are estimates
  based on inactivity.
- **The launch audience exists.** Nearly 34 million addresses across eight chains were eligible for
  Midnight's token distribution
  ([Midnight](https://midnight.network/blog/glacier-drop-claim-portal-now-open)). These are the
  people with a reason to arrive on Midnight, and the first we can reach.

These surveys are small online samples and the lost-coin figures are estimates. We have not sized
the market for disclosures and canaries; the same switch serves it, and it is upside, not the base
case.

**What a release is worth to us.** The release fee is a share of what a vault releases. As a
scenario, not a forecast: 10,000 vaults that each release $25,000 at a 1% fee is $2.5 million in
fees. The rate and the sizes are assumptions to be tested with the first users.

## Who it is for

| Segment | Need | Why Codicil |
|---|---|---|
| Self-custody holders and families | Value reaches the right people if the owner cannot act, and nobody learns who they are before then | The plan is private; proof of life is one Face ID touch; nobody else holds the keys |
| People holding one secret for one person | A letter, a file or a recovery phrase that must reach exactly one person | Encrypted on the device; the recipient holds half the key and guardians hold the rest in pieces |
| Reporters, researchers and organisations | Documents that must come out if they are stopped; a canary that shows they are still free to speak | Only a fingerprint is public until the release; the contract refuses every piece of the key before it |
| Wallets and custodians | Offer conditional release to their users without becoming the custodian | The SDK plus the `isReleased` hook: any contract or wallet can integrate |
| Protocols on Midnight | Positions that release on a condition, not just tokens | One cross-contract call makes a position wait for a release (`inheritable_escrow`) |
| Lawyers and notaries | Handle digital assets and sealed instructions for clients | Act as the attestor; prove facts to a court with selective disclosure |

## Why now, and why Midnight

Ledger 9 (Midnight mainnet, November 2026) added the primitives this needs: P-256 for passkeys,
Ed25519 for Cardano wallets, Curve25519, cross-contract calls and events. Passkeys mean proof of life
works with the Face ID people already use every day, with no seed phrase. On a public chain the same
product would publish the plan. Midnight's private state is what makes a private release possible.

## Go-to-market

1. **Wallets and developers first.** Publish the SDK and the `isReleased` hook with the escrow
   example. One integration in a Midnight wallet reaches all of its users. Pitch Midnight ecosystem
   wallets directly.
2. **Self-custody users.** The hosted app with passkey check-ins, launched with a demo video, a
   tutorial post and community posts. The public inspector and the Privacy Lens show what stays
   private without asking anyone to trust us.
3. **Organisations and newsrooms.** Sealed disclosures and canaries for teams that hold sensitive
   documents. This starts after public disclosures run in live mode ([ROADMAP.md](ROADMAP.md)).
4. **Professionals.** A referral channel with lawyers who handle digital assets, who can serve as
   attestors and recommend Codicil to clients.
5. **Cardano holders.** CIP-30 wallet check-ins already work, so Cardano users can protect their
   Midnight assets with the wallet they have.

## Revenue

Nothing is charged while the owner is checking in. Proposed, and to be tested with users:

| Stream | How |
|---|---|
| Release fee | A small percentage of the value released, taken only at release |
| Vault creation | A flat fee at deployment, waived for small vaults |
| B2B licensing | White-label vaults and SDK support for wallets and custodians |
| Organisation plans | Sealed disclosures and canaries for teams and newsrooms |
| Professional tools | Attestor and executor tools for lawyers and notaries: issuing attestations, disclosure proofs for courts |

The release fee is built into the contract as an option ([D16](DECISIONS.md)): a vault can be deployed
with a rate of up to 10% and a fee address, and `finalizeRelease` sends that share there before the
recipients' shares are worked out. A vault deployed without it pays nothing. The rate and the
address are public and cannot be changed after deployment. The other streams are not in the contract.

## Competition

| | Custodian or lawyer | Paper, or a shared password | Public-chain switch (e.g. Safe modules) | **Codicil** |
|---|---|---|---|---|
| Recipients stay private | Trust the company | No, everyone who handles it sees it | No, on-chain | **Yes, one fingerprint** |
| Owner keeps custody | No | Yes | Yes | **Yes** |
| Proof of life | Email or app | None | Wallet transaction, public | **Face ID, private** |
| False alarms | Company decides | Whoever holds it decides | Varies | **Challenge window; one touch cancels** |
| Rules enforced | By the company | By a court, or nobody | Partly, by the contract | **By the contract** |
| Can release a secret, not just funds | Sometimes | Yes, unprotected | No, the chain is public | **Yes, sealed until release** |

## Scale

Any asset on Midnight today, and assets on other chains later through bridges. The `isReleased`
hook means Codicil does not need to hold every asset: other contracts ask the vault and release
their own positions. Costs to run are low: the app is static and the proving happens on the user's
proof server.

## Risks

| Risk | Response |
|---|---|
| Rules on inheritance, probate and disclosure differ by country | Codicil executes the owner's instructions for things they control; executors can prove facts with selective disclosure. Legal partners per market |
| Users fear a false release | Every trigger only starts a challenge window that one touch cancels; reminders by calendar; the owner chooses the timers |
| Key loss | Passkeys sync across devices; owners can register both a passkey and a wallet; an optional recovery key installs new keys after a public delay ([D18](DECISIONS.md)) |
| Adoption of a new chain | Cardano wallet support; integrations via wallets rather than a standalone app only |
| Not yet audited, test networks only | Stated in the app and the README; an audit comes before mainnet and needs its own funding |
