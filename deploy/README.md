# Deploying Codicil

There is no shared contract to deploy. Each vault is its own contract, deployed by its owner from
the app. What gets hosted is the app and the things it calls:

| Piece | What it is | Where | Cost |
|---|---|---|---|
| The app | Static files, 25 MB | Vercel: [use-codicil.vercel.app](https://use-codicil.vercel.app) | Free |
| The proving keys | Static files, 2.7 GB, the largest 470 MB. Live mode fetches them | Render static site, from [`render.yaml`](../render.yaml). Not deployed yet | Free, if Render accepts files this large (untested) |
| A proof server | A service that makes each proof. Needs 8 GB of memory or more | Each person's own computer (the default), or [`proof-server/`](proof-server/README.md) on a rented machine | Paid. No free plan we found has the memory |

The landing page, the guided demo and the reader page need only the app. Live mode needs all three.

## The address comes first

A passkey signs the address of the page it is used on, and the vault checks that inside a circuit
compiled for that address ([D12](../docs/DECISIONS.md)). So:

- the app and the keys must both be built for the address the app is served from;
- this repository stays on `http://localhost:5173`, and a hosted build is made in a separate copy;
- changing the hosted address later strands the passkeys of every vault made at the old one.

## The app, on Vercel

Vercel cannot build from the repository: the build needs the Compact compiler's output. Build on
your machine, in a copy, and upload the result.

```sh
git clone https://github.com/Evangel90/Codicil.git codicil-hosted && cd codicil-hosted
npm ci
node tools/set-origin.mjs https://use-codicil.vercel.app
npm run compile
VITE_ZK_ARTIFACTS=https://codicil-keys.onrender.com/zk npm run build
cd app/dist
vercel link --yes --project usecodicil
vercel deploy --prod
```

- `VITE_ZK_ARTIFACTS` is where that build fetches the proving keys. Leave it out and the app looks
  beside itself, at `/zk`.
- `VITE_HOSTED_PROOF_SERVER=https://prover.example.com` offers a hosted proof server as a choice
  ([proof-server/](proof-server/README.md)).
- The Vercel project is named `usecodicil`; its public address is `use-codicil.vercel.app`
  (`usecodicil.vercel.app` belongs to someone else).
- To check a deployment, run the demo's browser tests against it: a Playwright config with
  `baseURL` set to the hosted address and no `webServer`, then `e2e/demo.spec.ts`.

## The proving keys, on Render

1. In Render: **New → Blueprint**, choose this repository. It reads [`render.yaml`](../render.yaml)
   and creates a static site named `codicil-keys`.
2. Its build runs [`keys/build.sh`](keys/build.sh): it installs the Compact compiler, sets the
   vault to `CODICIL_ORIGIN`, compiles the vault and the seal register with their keys (about four
   minutes on a laptop) and publishes them under `/zk/`.
3. If Render gave the site a different address than `codicil-keys.onrender.com`, rebuild the app
   with that address in `VITE_ZK_ARTIFACTS`.
4. Check it: `curl -I https://codicil-keys.onrender.com/zk/codicil_vault/keys/checkInPasskey.prover`
   should answer 200 with `access-control-allow-origin: *` and a length near 470 MB.

The site redeploys only when asked (`autoDeployTrigger: off`): the keys change only when the
contracts or the address do. If the build is refused for being rate-limited by GitHub, add a
`GITHUB_TOKEN` environment variable (any token, no scopes).

## A hosted proof server

[`proof-server/`](proof-server/README.md). Read what its operator can see before running one. Give
`setup.sh` the app's address, `https://use-codicil.vercel.app`, and rebuild the app with
`VITE_HOSTED_PROOF_SERVER`. The same machine can serve the keys in place of Render.
