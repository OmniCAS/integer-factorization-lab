#!/usr/bin/env bash
# Fetch and build the tools needed to run `comparator` on this project:
#   * leanprover/comparator   (the judge)
#   * leanprover/lean4export  (kernel-term exporter used by comparator)
# The project uses Lean v4.36.0. On 2026-11-30 neither repository had a v4.36.0 tag, so this
# script checks out comparator at v4.35.0 and lean4export at v4.36.0-rc1, sets both toolchains
# to v4.36.0, pins comparator's lean4export dependency to that lean4export commit, and builds.
# Output: $COMPARATOR_TOOLS_DIR (default: <repo>/.tools, git-ignored).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TOOLS="${COMPARATOR_TOOLS_DIR:-$ROOT/.tools}"
TOOLCHAIN="$(cat "$ROOT/lean-toolchain")"
LEAN4EXPORT_REV=df81913eee5519d5a88ae5b0fd701b5298cc29ab   # lean4export v4.36.0-rc1

command -v lake >/dev/null || { echo "error: lake not found on PATH (install elan)" >&2; exit 1; }

mkdir -p "$TOOLS"
[ -d "$TOOLS/comparator/.git" ] || git clone --depth 1 --branch v4.35.0 https://github.com/leanprover/comparator "$TOOLS/comparator"
[ -d "$TOOLS/lean4export/.git" ] || git clone --depth 1 --branch v4.36.0-rc1 https://github.com/leanprover/lean4export "$TOOLS/lean4export"
echo "$TOOLCHAIN" > "$TOOLS/comparator/lean-toolchain"
echo "$TOOLCHAIN" > "$TOOLS/lean4export/lean-toolchain"
sed -i.bak "s/\"rev\": \"[0-9a-f]*\"/\"rev\": \"$LEAN4EXPORT_REV\"/" "$TOOLS/comparator/lake-manifest.json"
(cd "$TOOLS/lean4export" && lake build)
(cd "$TOOLS/comparator" && lake build)
echo "comparator tools ready in $TOOLS"
