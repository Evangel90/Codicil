# Live mode end to end on preview

Run by `npm run live:e2e` (app/scripts/live-e2e.ts), finished 2026-11-28T19:09:39.611Z.
The app's own live store and live chain, with the test wallet from a seed in place of Lace and a software key in place of Face ID.

- Vault: `6a9d51c1415693f0403f2d16dc6fdb96a98e633bb8ece626a9603bd44fa9ff1e`
- Wallet: `mn_addr_preview1ucfa5n7sadm7xtfhdukmqt30fd2a375q8lmtmhyl8dp7wv4eep5s22l0fp`
- Timers: check in every 5 min, 2 min challenge window
- Deployment: 8 transactions (deploy, then 7 circuits added)
- Heir paid: 6 tNIGHT of a 10 tNIGHT estate
- DUST: 4,555.52 at the start of this invocation, 4,551.64 at the end

| Step | Transaction | Block | Fee (DUST) | Time |
|---|---|---|---|---|
| owner: deploy (9 circuits) | `37649f588288f617bf98c069961a0a0c24160e30bf1e7fba58ec8bb74014703c` | | | |
| owner: add `updateSettingsEd25519` | `21aef3f47f52e928c459e73e8f6cba1b76b35c30bcc2b0cd42f224ac950954fc` | | | |
| owner: add `updateSettingsPasskey` | `1fdc45181f742aa358f5914691faed6f091b28a77ae2a8becf285fdd7aabc0cc` | | | |
| owner: add `startRecovery` | `418b909840063a5af98f222c1f47a09740405effdaf9a3fca8b7084be1d454a5` | | | |
| owner: add `finishRecovery` | `5efb61854f51ca0bc519773978a83122c8282f8f5a45922dec20073dc420cd7b` | | | |
| owner: add `updateWillEd25519` | `4bb7761024f361e9b3fd23e505b85b33057bcfd8d1f5ae9565009680ca623071` | | | |
| owner: add `updateWillPasskey` | `642eaaaab5632e0b6e5f4c2d3fc680c1f6073bdac38de6a07d1769aec71cda20` | | | |
| owner: add `triggerAttestation` | `188c0d25297187325acfb2f93e8a78d5ef0f1b294fd8f22f7276af2a6750f20f` | | | |
| owner: deposit | `cdb512ea16e4117eac5272233371f0df690f209bd17f5141ea8310cacd7570f8` | 312628 | 0.51 | 18 s |
| guardian: guardianAttest | `ee603b1e9c2dcc217d536e7718713aeacdb094c9c5fd14ce2822f81721fa01d0` | 312632 | 0.421 | 25 s |
| owner: checkInPasskey | `ab82e0888c4902f565e9e6dd08076a752257fd6e6ee8990d42c7d1b3715d10b8` | 312640 | 0.258 | 48 s |
| heir: triggerTimeout | `defbe533f83b7debd2d8d79dfa35b6c8ebf68976dd401a29a5a5b6d413883e98` | 312692 | 0.246 | 23 s |
| heir: finalizeRelease | `89af6e2a3ced948bfcad6fe4c8a2434e8e5ff77657d1e84dbf4a4f869d2bfafe` | 312712 | 0.26 | 23 s |
| heir: claim | `77f2fdafdc635f6fc672ad5c5fbd0aae88f0756d6919eac3e6d5ef98f1d5f70e` | 312717 | 0.224 | 29 s |
