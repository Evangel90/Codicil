#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Builds the proving keys and lays them out as a static site: what a host that
# builds from git (Render, see ../../render.yaml) runs, because the keys are
# 2.7 GB and are not kept in the repository.
#
#   CODICIL_ORIGIN=https://use-codicil.vercel.app ./deploy/keys/build.sh
#
# CODICIL_ORIGIN is the address the app is served from. The vault is compiled
# for it (tools/set-origin.mjs), so it must be the same one the app was built
# for. Leave it unset to keep http://localhost:5173. Setting it rewrites two
# tracked files, so run this in a checkout made for the purpose.
#
# Result: deploy/keys/public/zk/{codicil_vault,codicil_seals}/{keys,zkir,compiler}
set -euo pipefail
cd "$(dirname "$0")/../.."

COMPACT_VERSION="${COMPACT_VERSION:-0.36.1}"
COMPACT_CLI_VERSION="${COMPACT_CLI_VERSION:-0.5.3}"

export PATH="$HOME/.local/bin:$PATH"
if ! command -v compact >/dev/null; then
  curl --proto '=https' --tlsv1.2 -LsSf \
    "https://github.com/midnightntwrk/compact/releases/download/compact-v${COMPACT_CLI_VERSION}/compact-installer.sh" | sh
fi
# `compact update` asks the GitHub API which compilers exist. On a shared build
# machine that can be rate-limited: set GITHUB_TOKEN (any token, no scopes) if it is.
compact update "$COMPACT_VERSION"
compact compile --version

if [ -n "${CODICIL_ORIGIN:-}" ]; then
  node tools/set-origin.mjs "$CODICIL_ORIGIN"
fi

out="$PWD/deploy/keys/public"
rm -rf "$out"
for contract in codicil_vault codicil_seals; do
  # A full compile: with the proving keys. The vault takes about four minutes.
  (cd contracts && compact compile "src/$contract.compact" "managed/$contract")
  mkdir -p "$out/zk/$contract/compiler"
  mv "contracts/managed/$contract/keys" "contracts/managed/$contract/zkir" "$out/zk/$contract/"
  cp "contracts/managed/$contract/compiler/contract-info.json" "$out/zk/$contract/compiler/"
done

cat > "$out/index.html" <<HTML
<!doctype html>
<meta charset="utf-8">
<title>Codicil proving keys</title>
<p>The public proving keys for the Codicil vault and seal register, compiled for
<code>${CODICIL_ORIGIN:-http://localhost:5173}</code>. The app fetches them from <code>/zk/</code>.
Source: <a href="https://github.com/Evangel90/Codicil">github.com/Evangel90/Codicil</a>.</p>
HTML

du -sh "$out"
