# Live mode in a browser, end to end on preview

Run by `app/e2e/live-network.spec.ts` in headless Chromium, finished 2026-11-29T22:50:44.492Z, 25 minutes.
The app at https://use-codicil.vercel.app/#/app, clicked through. The wallet extension is replaced by a stand-in with the DApp connector's shape, answered by the test wallet from its seed; the passkey is a Chrome virtual authenticator.

- Vault: `786216188dfc65a7944df4912b3af0857da864b0fc41fae9fc3223c197fcb800`
- Wallet: `mn_addr_preview1ucfa5n7sadm7xtfhdukmqt30fd2a375q8lmtmhyl8dp7wv4eep5s22l0fp`
- Transactions the wallet submitted: 13 (create the vault, deposit, check in, start the switch, release the will, claim)
- Heir paid: 6 tNIGHT
- The check-in key was fetched into the browser's cache before the vault was created (E2E_FETCH_KEY_FIRST).
- Proving keys and circuit files fetched from https://codicil-keys.onrender.com: 42 files, 114 MB
- DUST: 3,518.67 at the start, 3,406.74 at the end

| Step | Transaction |
|---|---|
| owner: deploy (9 circuits) | `9c63ca94b2f4940a935f0c7df17220fbf7a24c436ed6b94156331f0bbc4f4e5f` |
| owner: add `updateSettingsEd25519` | `cd818b43b30c8284a1f150a8f5ba6ce0a11ddb31e51778375b04719c8e2852a2` |
| owner: add `updateSettingsPasskey` | `cbb820d7a0981076f5571368aac224d8c5c0726d87682cd06978c165c4b1069a` |
| owner: add `startRecovery` | `982fa1226ecf198bfe7f43b9fab71d5b4df438d6848f302aa2b529a639c39fdb` |
| owner: add `finishRecovery` | `d5605966c6b5ed66b752874c241f761aa10be74a1757a8197aaeea1b8d7da46b` |
| owner: add `updateWillEd25519` | `a19a8888248137097ea4c9e3ffa7a6c2d4d615a81d5b8226e08123e4bf993d98` |
| owner: add `updateWillPasskey` | `1abd98fb9df13c60461c7a93b02e5cf6f335c9cb61dda0e3a93f09afe399ecaf` |
| owner: add `triggerAttestation` | `bd2252a2025ffeaab804a8981ff5e34e8e41fce8cb2727e78962384562706e12` |
| owner: Deposit of 10 tNIGHT | `b226582de055b354bf7f149ac4f645010c1be63e14c56f712c2691158f45bcf7` |
| owner: Check-in | `68697be555430ef04a6a6cbf0d0c4551003c5882b82ae3cba7d26906bb0221eb` |
| heir: Deadline passed and the switch was started | `a3ac696d0995b7996d68ac3ecb30946c57b9ee793b36d28b9ef606b5d2a1d7f9` |
| heir: Challenge window ended and the will was released | `0e5a8187970fe25f83c0e7390fadde5b72b20096baa3f5a6a7843f83fcb09b33` |
| heir: Share claimed: 6 tNIGHT | `d690c15ac4b42de4d34c60c1cbbcf3e7c0541b9b4382ab6787d9e0884a760e05` |
