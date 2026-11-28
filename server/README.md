# Recall native computation API

The static teaching site stays usable without this backend. Native computation requires the existing website account; it is not an anonymous or shared computation endpoint. This directory contains application source only. Installing these files does not start a service or change Nginx.

## Runtime and identity

Use a dedicated Python environment under `~/.chatarch/int-fac/venv` with `server/requirements.txt`. The service runs as the normal application user, listening only on loopback, with one API worker:

```sh
python -m uvicorn server.app:create_app --factory --host 127.0.0.1 --port <allocated-port> --workers 1 --no-proxy-headers --no-access-log
```

Importing the module and building an injected test app do not read a production credential. At application startup, the default backend reads only `CHATSITE_WEB_ADMIN_EMAIL` and `CHATSITE_WEB_ADMIN_PASSWORD_FILE` from the original `~/.chatarch/envs/ChatSite/main.env`. The original password file remains authoritative; the application holds an in-memory password verifier and never copies a plaintext password, original profile, or other profile keys into its runtime. No new account directory or bootstrap identity is created.

The fixed canonical origin is `https://int-fac.lookeng.cn`. ChatLogin 0.2.2 provides same-origin `/auth/session`, `/auth/login`, and `/auth/logout` JSON routes, with an independent `__Host-int-fac_session` Secure/HttpOnly cookie, 8-hour sessions, and CSRF for authenticated writes. There is no cross-site SSO or native-client login exception. Sessions live in `~/.chatarch/tokens/IntFac/sessions.sqlite3`; the directory is private and the store is bounded to 128 active sessions. Tests inject their own fake identity and temporary session directory.

`INT_FAC_HOME` selects the private runtime, defaulting to `~/.chatarch/int-fac`. Its SQLite database, controlled job specifications, event logs, stderr, original input, exact factors, and results remain there. No secrets, sessions, job state, or working database are written into the source repository or static release. The controller holds an exclusive runtime lock. A deployment supervisor should use `KillMode=control-group` so abrupt service restarts also reclaim native descendants.

## Proxy boundary

Proxy `/api/native/*` with that prefix stripped to this loopback API. Browser authentication therefore uses `/api/native/auth/session`, `/api/native/auth/login`, and `/api/native/auth/logout`, mapping to backend `/auth/*`. No separate root authentication page is required. Set the upstream Host to the fixed canonical `int-fac.lookeng.cn`, keep the real browser Origin, and do not derive trusted origin from arbitrary forwarded headers. The existing Edge rewrites the static Host to the local route; blindly forwarding that local Host would fail ChatLogin's Host check. Move the existing server-level GET/HEAD-only guard into the static location so authenticated API POST requests can reach the backend. Keep static dotfile denial and read-only static behavior.

The local/public aliases may keep serving teaching content, but native login is canonical-only. A future multi-origin configuration needs an explicit exact-origin design; it must not weaken Host, Origin, or CSRF checks.

## HTTP contract

All native routes require a valid session. Every job read, event poll, download, cancellation, and resume also checks its owner. Unknown and foreign-owned job IDs both return 404.

| Route after `/api/native` stripping | Result |
| --- | --- |
| `GET /status` | Version, available CPUs, default workers, engine availability and actual parallelism |
| `GET /jobs` | `{jobs: [...]}` for the current owner |
| `POST /jobs` | 201 `{job: ...}`; requires Origin and `X-CSRF-Token` |
| `GET /jobs/{id}` | `{job: ...}` including exact input, result and runtime status |
| `POST /jobs/{id}/cancel` | Stop and reap the controlled process group, retaining verified partial work |
| `POST /jobs/{id}/resume` | Continue the same original input with retained factors and optional new algorithm/settings |
| `GET /jobs/{id}/events?after=cursor` | Up to 200 lightweight JSON events and `next_cursor` |
| `GET /jobs/{id}/download?format=json` | Owner-only job/result JSON attachment |
| `GET /jobs/{id}/download?format=ndjson` | Owner-only event-log attachment |

Creation accepts only `n` (full decimal string, at least 2), `algorithm` (`flint`, `rho`, `ecm`, `aks`, `primality`, `pocklington`), `workers` (`auto` or 1 through available logical CPUs), `seed` (decimal string), optional ECM-only `algorithm_params` (`b1`: integer at least 2; `curves`: nonnegative integer, where zero requests continued curves), and `limits: {seconds, operations}`. Seconds must be finite and nonnegative; operations must be a nonnegative integer. Both default to zero (unlimited). A positive operation limit is rejected when the engine does not expose meaningful operation counting; `/status` advertises `operationBudgetSupported` per engine. A wall deadline is enforced by the controller, which stops the whole process group even while a native C function is blocked. Such a stop is `partial` with `termination_reason="time-budget"`, retaining the last valid split rather than claiming a completed conclusion. Numeric floats for the input, arbitrary commands, executable paths, job directories and unknown parameters are rejected. The original input is never silently truncated or converted to floating point.

Runtime status is `queued`, `running`, `interrupted`, `complete`, `partial`, `cancelled`, or `error`. Mathematical guarantee is separate: factors retain `prime`, `probable`, `composite`, or `unknown` labels and unresolved integers remain explicit. Only a complete multiplication into strictly proven prime terminals is a complete factorization. A complete primality decision may prove compositeness without factorization.

## Engines, progress and resumption

The controlled worker executes only `server.engines.run_engine(spec, emit)`. It runs in a fresh process group at niceness 10; child native processes inherit the cancellation group. The scheduler runs one job at a time; other jobs wait in the private queue. Worker count selects real hardware capacity and does not promise that an intrinsically sequential native call will use all cores.

Every factor/remaining checkpoint and final result undergoes independent exact multiplication verification. An unknown factor discovery is emitted immediately after that arithmetic check, before any independent primality proof, including a split first returned with a final primality decision. The worker rechecks explicit proven-prime claims and completed whole-input primality decisions, caches verified retained primes, and never promotes probable factors automatically. Factor discovery/primality timing and history fields are retained verbatim. The internal `trusted_resume` marker comes only from the controlled persisted job specification; public payloads cannot set it. Invalid engine output becomes an error, with the last verified snapshot retained. The JSONL journal is persistent, and polling cursors are assigned by SQLite.

The initial attempt is zero. After cancellation has fully stopped the process group, resume may override `algorithm`, `workers`, `seed`, `algorithm_params`, and `limits`; it cannot change `n`. The same job and original input are retained. Resuming increments `attempt`, preserves the exact split, proven factors, unproved factor labels and their timing metadata, and lets the selected engine continue classification/search. Changing away from ECM clears its old parameters unless explicitly provided. Old whole-input decisions, certificates, stop reasons and aggregate metrics remain in the previous attempt's `result` and journal; the new attempt starts with only reusable arithmetic and factor history. Each attempt has durable configuration, start/end timestamps, last phase/timing, status, result and termination reason, exposed in `attempt_history`. Old databases are migrated additively; pre-upgrade history is explicitly a current-state snapshot, not invented earlier timing.

When a nontrivial split already exists, continue that partition with rho, ECM or FLINT. AKS, Miller–Rabin and Pocklington currently test the whole original input and cannot resume an existing split; that transition returns 422 rather than discarding factors. Create a separate primality job for the integer to test. Switching primality methods remains supported when the job has no nontrivial split.

This is not restoration of a C function's internal search stack: a native call that emitted no intermediate factor has no such checkpoint. Service recovery marks old running records `interrupted` and does not fabricate completed work. It verifies each live process-group member's UID and inherited per-attempt identity against the private controlled specification before reclaiming that group, including after its original leader has died. Unverifiable groups fail closed instead of signalling unrelated recycled PIDs. Launch, final updates and events are guarded by attempt identity to prevent stale work from overwriting a resumed job.

Memory failures and operating-system termination are reported clearly. Cancellation verifies that no live process-group member remains and waits for the direct child. The server does not change other sites, identity profiles, or the separate research proof runner.

## Tests

Tests use fake accounts, temporary runtime homes, fake engine outputs, and short controlled process helpers. They never read the real site password or run a heavy computation:

```sh
python -m pytest -q server/tests/test_jobs.py --basetemp=<project>/playground/api-tests-tmp
```

Test dependencies belong only to the task's `playground/api-test-venv`. A real-owner login and production deployment are separate acceptance steps.
