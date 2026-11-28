#!/usr/bin/env bash
# Prepare a fresh Ubuntu 24.04 machine and start the proof server.
#   ssh root@<machine>  then:
#   git clone <this repo> && cd Codicil/deploy/proof-server && ./setup.sh prover.example.com https://codicil.example
set -euo pipefail
DOMAIN="${1:?usage: ./setup.sh <domain> <app origin> [more origins]}"
shift
ORIGINS="${*:?give the origin of the app, e.g. https://codicil.example}"

if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi

# Only SSH and the web ports in from outside.
if command -v ufw >/dev/null; then
  ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable
fi

mem_gb=$(awk '/MemTotal/ { printf "%d", $2 / 1024 / 1024 }' /proc/meminfo)
workers=$(( mem_gb >= 15 ? 2 : 1 ))
[ "$mem_gb" -lt 7 ] && echo "warning: ${mem_gb} GB of memory; Codicil's largest proof needs about 5 GB" >&2

cat > .env <<ENV
DOMAIN=$DOMAIN
ALLOWED_ORIGINS="$ORIGINS"
NUM_WORKERS=$workers
JOB_CAPACITY=6
ENV

./origins.sh
docker compose up -d
echo "waiting for https://$DOMAIN/version (the first start downloads the public parameters) ..."
for _ in $(seq 1 60); do
  if v=$(curl -fsS "https://$DOMAIN/version" 2>/dev/null); then
    echo "proof server $v is up at https://$DOMAIN"
    # It downloads public parameters up to k=15 when it starts, and larger ones
    # only when a proof first needs them. Codicil's passkey check-in is k=18:
    # left to the first check-in, the download (about 100 MB) delays that proof
    # by minutes, long enough for the network to refuse the transaction.
    for k in 16 17 18; do
      echo "fetching the public parameters for k=$k ..."
      curl -fsS --max-time 600 "https://$DOMAIN/fetch-params/$k" >/dev/null
    done
    echo "ready"
    exit 0
  fi
  sleep 5
done
echo "not answering yet: see 'docker compose logs'" >&2
exit 1
