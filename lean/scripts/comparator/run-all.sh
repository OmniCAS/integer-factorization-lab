#!/usr/bin/env bash
# Run `comparator` on every challenge/solution pair of this repository:
#   comparator/deterministic.json  Lemma 3.1(1)–(3), Lemma 11.1, Theorem 1.1 from 1.2(a) and 1.3,
#                                  the output check of Theorem 1.2(b)
#   comparator/classical-inputs.json  C12 and C17 of jhparkerb/integer_factorization; its Theorem 1.1 from the other 15
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
for config in comparator/deterministic.json comparator/classical-inputs.json; do
  echo "=== $config"
  "$ROOT/scripts/comparator/run.sh" "$config"
done
