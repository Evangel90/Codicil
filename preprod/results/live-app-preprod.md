# Live mode end to end on preprod

Run by `npm run live:e2e` (app/scripts/live-e2e.ts), finished 2026-11-28T22:59:34.925Z.
The app's own live store and live chain, with the test wallet from a seed in place of Lace and a software key in place of Face ID.

- Vault: `95aebcc4b86d235f8f2512578bf24e8afe2a875b7826ae38fb7063c730b7ae86`
- Wallet: `mn_addr_preprod1ucfa5n7sadm7xtfhdukmqt30fd2a375q8lmtmhyl8dp7wv4eep5s2tpl6u`
- Timers: check in every 5 min, 2 min challenge window
- Deployment: 8 transactions (deploy, then 7 circuits added)
- Heir paid: 6 tNIGHT of a 10 tNIGHT estate
- DUST: 10,350.1 at the start of this invocation, 10,347.66 at the end

| Step | Transaction | Block | Fee (DUST) | Time |
|---|---|---|---|---|
| owner: deploy (9 circuits) | `4a651135f70aad2ecadda1514fced20c55444f34ea8b36eab5a84722dd90eaa2` | | | |
| owner: add `updateSettingsEd25519` | `87e9ddb9bb010b1193ad358dcfc9da0acca5d5efb23e6a7ffb859b22a2efb6b0` | | | |
| owner: add `updateSettingsPasskey` | `a0436a979e247ace0f703ec3a95293522eb8fc28bb85035ebdd37d892be2d8ad` | | | |
| owner: add `startRecovery` | `1c3072b91bdb25a6a8c58ad25d08df6677f4c24b301700262a60aab50a41d65b` | | | |
| owner: add `finishRecovery` | `4685a765ab58657d0f71bd65c5cb3003aaf863c93ad493fff7bcf37223eb52d7` | | | |
| owner: add `updateWillEd25519` | `013331d128b2772cd7e8e549b3a5e8f377434c246fb2ea7115806b70cd03e703` | | | |
| owner: add `updateWillPasskey` | `d39354706925a3a9220c1016963eef75c2e83940affc29df38828aa6c5409a94` | | | |
| owner: add `triggerAttestation` | `34fb53601862916d920fe29349f592e057e6b0d8c914f0a9efaa0d8660b65dc5` | | | |
| owner: deposit | `2ce9fd02a37a1acaee5cf7cf63fa64ce3a6a8ad36a6f5869c6fde2e93de6ff39` | 3621904 | 0.594 | 28 s |
| guardian: guardianAttest | `089630747bbe86b72433ed16141e34481caf8d420a871fb749d3e2ed41c89d93` | 3621910 | 0.421 | 31 s |
| owner: checkInPasskey | `b770ceaa8c81622dc5a88dda7a27bcaca16c1f8986ecb2f1b7a309da394c58ef` | 3621999 | 0.257 | 50 s |
| heir: triggerTimeout | `cb2d717c6ebb68c26e8c9ad070fa12c37ff616c9f27d1fef570efdfc05e3013d` | 3622050 | 0.246 | 21 s |
| heir: finalizeRelease | `2550f5a242d6e0145073c9a2309aba531bb97ddf85d808bd37db061896b8101f` | 3622071 | 0.26 | 25 s |
| heir: claim | `e6977d088d1ba164082f4f67a165979de2b9b1849fb8f7446db551c9d52e087e` | 3622077 | 0.224 | 37 s |
