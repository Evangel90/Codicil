# A hosted proof server

Every Codicil transaction carries a zero-knowledge proof, and a Midnight proof
server makes it. By default each person runs one on their own computer in
Docker. This folder runs one on a server, so people can use Codicil without
installing anything.

## Read this first: what the operator can see

A proof server is given each proof's **private inputs**: passkey signatures,
salts, and the heirs' and guardians' secrets. It cannot move anyone's funds or
make a false proof, but **whoever runs this machine could read those inputs**.
So:

- the app keeps **this computer** as the default, and offers the hosted server
  as an opt-in with that warning shown at the point of choice;
- this setup never logs request bodies, and the server keeps nothing after a
  proof is made, but people still have to trust the operator on that;
- people and organisations who would rather not trust you can run this same
  folder themselves and enter its address under **Proofs** in the app.

## What it needs

| | |
|---|---|
| Machine | Linux, x86-64 or ARM, **16 GB of memory** (2 proofs at a time) or 8 GB (1 at a time). Codicil's largest proof, the passkey check-in, uses about 5 GB. |
| Disk | 10 GB |
| Network | Ports 80 and 443 open. Each passkey check-in uploads about 450 MB, so expect a lot of inbound traffic. |
| A domain | An `A` record (for example `prover.example.com`) pointing at the machine |

Machines that fit: Hetzner CX42 / CAX31 (16 GB), DigitalOcean or Vultr 16 GB,
an AWS `t4g.xlarge`. **Serverless platforms do not fit** (Vercel, Netlify,
Lambda, Cloud Run with default limits): a proof takes minutes, uploads hundreds
of MB and needs gigabytes of memory.

**Do not put it behind Cloudflare's proxy** (the orange cloud). Its free and Pro
plans refuse uploads over 100 MB, which is less than one check-in. Use a
DNS-only (grey cloud) record.

## Setup

On a fresh Ubuntu 24.04 machine, as root:

```sh
git clone https://github.com/<owner>/Codicil.git
cd Codicil/deploy/proof-server
./setup.sh prover.example.com https://codicil.example
```

The second argument is the app's own address (its origin). Give several,
separated by spaces, if the app is served from more than one. `setup.sh`
installs Docker, opens only SSH, 80 and 443, sizes the workers to the
machine's memory, writes `.env` and `origins.caddy`, starts everything, and
waits until `https://prover.example.com/version` answers. Then it has the
server download the public parameters Codicil's largest circuits need (k=16
to 18, about 100 MB, a few minutes). The proof server itself fetches only up
to k=15 when it starts. Without this step the first passkey check-in waits for
that download, and in testing the delay was long enough for the node to refuse
the transaction. If you set the server up by hand, run the same step:

```sh
for k in 16 17 18; do curl -fsS "https://prover.example.com/fetch-params/$k"; done
```

To set it up by hand instead: copy `.env.example` to `.env`, edit it, run
`./origins.sh`, then `docker compose up -d`.

## Pointing the app at it

Build the app with the server's address:

```sh
VITE_HOSTED_PROOF_SERVER=https://prover.example.com npm run build -w app
```

People then see **Codicil's hosted proof server** as a choice under **Proofs**
in the wallet bar, and as a button when no proof server is running on their
computer. Without the variable, the app offers only this computer or an
address the person types in.

## What is in the folder

| File | |
|---|---|
| `docker-compose.yml` | `midnightntwrk/proof-server:9.0.2` (not published to the internet) and Caddy in front of it |
| `Caddyfile` | HTTPS with a certificate from Let's Encrypt, uploads up to 1 GB, 15-minute timeouts, no body logging, and browser calls refused from any site not in `ALLOWED_ORIGINS` |
| `origins.sh` | Writes `origins.caddy` from `ALLOWED_ORIGINS` |
| `setup.sh` | The steps above, on a fresh machine |

The origin check stops other websites from using your machine through their
visitors' browsers. It is not authentication: a script that sends no `Origin`
header can still use the server. If that becomes a problem, put it on a
private network or add a rate limit in front.

## Running it

```sh
docker compose ps                    # both should be "running"
docker compose logs -f proof-server  # one line per proof
curl https://prover.example.com/version
docker compose pull && docker compose up -d   # after changing the image tag
```

The proof server version has to match the Midnight network's ledger. Codicil
targets Preview and Preprod on ledger v9, which uses `9.0.2`. When the network
upgrades, change the tag in `docker-compose.yml` and in the app's
`PROOF_SERVER_COMMAND` (`app/src/live/problems.ts`) together.

## Checked

On 28 Nov 2026, run locally with `DOMAIN=localhost` (Caddy's own certificate
authority standing in for Let's Encrypt):

- `/version` answers over HTTPS. A browser preflight from an allowed origin
  gets `access-control-allow-origin`, and a request from any other origin gets 403.
- A 460 MB request reaches the proof server whole.
- `npm run live:e2e` ran a vault's whole life on Preprod with every proof made
  through this stack: deployment, deposit, guardians, a passkey check-in (a
  470 MB request, proved in 22.6 s), the switch, the release, and the heir's
  claim. Results: [`preprod/results/live-app-preprod.md`](../../preprod/results/live-app-preprod.md).
- The first attempt, on a server that had just started, is why `setup.sh`
  fetches the parameters. The check-in's proof waited about 4 minutes for the
  k=18 parameters, and the node then refused the transaction (`Custom error: 104`).
  After the parameters were cached, the same check-in went through.
