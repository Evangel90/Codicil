# Live mode end to end on preview

Run by `npm run live:e2e` (app/scripts/live-e2e.ts), finished 2026-11-28T20:25:36.775Z.
The app's own live store and live chain, with the test wallet from a seed in place of Lace and a software key in place of Face ID.

- Vault: `d8ae97e3b9ccad72ff4a45155977a3661e907a56c3f826d445d1a8024e1dc4f4`
- Wallet: `mn_addr_preview1ucfa5n7sadm7xtfhdukmqt30fd2a375q8lmtmhyl8dp7wv4eep5s22l0fp`
- Timers: check in every 5 min, 2 min challenge window
- Deployment: 6 transactions (deploy, then 5 circuits added)
- Heir paid: 10 tNIGHT of a 10 tNIGHT estate
- Sealed: a message and `deed.pdf` (631 bytes) for the heir, body on the ar.io sandbox; after the release the guardian's app handed over 2 pieces by itself and the heir's app opened the same bytes (SHA-256 `b7c201d0ecb222a1b0bd16d8e749205973e2f19a534d04f2b04dcd8fceda35ad`)
- Seal register: `4365ae69ad5d5476978f40e6a9e3b5b07cab5f945cdc71e3be885b672fbb0479`
- DUST: 4,445.9 at the start of this invocation, 4,445.41 at the end

| Step | Transaction | Block | Fee (DUST) | Time |
|---|---|---|---|---|
| owner: deploy (9 circuits) | `fb282528a5f88a20120292e228473805ff6c503e00c37c2e33f7e5fd0a9d219f` | | | |
| owner: add `updateSettingsEd25519` | `fa3ea019ebb204585b6b74a2a499fdd622bcdaf5f32f6c8431cab8dac8ef959b` | | | |
| owner: add `updateSettingsPasskey` | `3b98ca6ead04b5da4af66d5270c55ec8e42ea6bd9232d53459974b31adbad07c` | | | |
| owner: add `finishRecovery` | `c2de7283387fa35a3efcf2b2b798608ea10d77d53f61619676a49a68a71c9550` | | | |
| owner: add `updateWillEd25519` | `320fefb87aa09046c6b518a455eab46c412cc3701d486c6275dee49cebe2f3b8` | | | |
| owner: add `triggerAttestation` | `17e4a75a93022776b53ab0241f0c0d4c8b0a7d9ddb0046a5fc4484ce60fa7a40` | | | |
| owner: deposit | `ba822f7dcad94ea99272b52d0ed2026af2a05dc66f873fa874ee2da4934c6a65` | 313371 | 0.51 | 23 s |
| guardian: guardianAttest | `08867d822c9d0410d3dbc965975c6be92701494e5bec84b46a3be197244c4bc4` | 313376 | 0.505 | 26 s |
| owner: checkInPasskey | `65575e43bba3f574281e0d2876700630188dac6aa346120771465cc2d66e0649` | 313384 | 0.258 | 47 s |
| owner: register provePasskeyOwner | `8bd08bdf5714a2d7afb6dd5765a391bc4b14c8af3c3f3f3e1bb0ba2c818e9bad` | 313392 | 0.257 | 23 s |
| owner: register seal | `55cec10174e0388bb0eb06c8a880401ae0104a59e47ee5da8cd46d010b437a37` | 313397 | 0.452 | 27 s |
| owner: register seal | `9fb49467816b3458100139fc7b23976de3bcbfc0734ab3ac78d54c21247cea34` | 313401 | 0.604 | 24 s |
| heir: triggerTimeout | `17761ab467f38ecf09d578de52fa791000f0cdb29c57fd1544aeb85b663afcc7` | 313436 | 0.241 | 24 s |
| heir: finalizeRelease | `b87b15e6f91e1586678253c708db6140a3703582bd8d7d399a743129bc59266c` | 313456 | 0.26 | 24 s |
| heir: claim | `2ad5f29bfbe5b88daeb3ea4a9297266f7151962e47b0500af7d4c0736e38662a` | 313461 | 0.224 | 29 s |
| guardian: register handOver | `03a6d21509806cfd2e0e158f2deb165768a5582830511156af61553c0c8c8118` | 313464 | 0.452 | 36 s |
| guardian: register handOver | `9d24d6089db1591e6417c7558eac926476bd36a04c9eadede7cfcd382605f37d` | 313468 | 0.11 | 23 s |
