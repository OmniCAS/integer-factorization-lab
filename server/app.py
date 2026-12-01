"""Same-origin ChatLogin and private job API. Importing this module reads no credentials."""
from __future__ import annotations

from contextlib import asynccontextmanager
import os
from pathlib import Path
import shlex

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from chatlogin import PasswordBackend, Principal, Role, SessionManager, SQLiteSessionStore, hash_password
from chatlogin.fastapi import CookieSettings, FastAPIAuth

from . import __version__
from .jobs import ALGORITHMS, GUEST_OWNER_PREFIX, JobConflict, JobManager, JobNotFound, available_cpus, private_directory

ORIGIN = "https://int-fac.lookeng.cn"


def load_existing_backend(profile=None, *, chatarch_home=None):
    """Read only the original site's two references; never export its other keys."""
    home = Path(chatarch_home or os.environ.get("CHATARCH_HOME", "~/.chatarch")).expanduser()
    profile = Path(profile or home / "envs/ChatSite/main.env")
    wanted = {"CHATSITE_WEB_ADMIN_EMAIL", "CHATSITE_WEB_ADMIN_PASSWORD_FILE"}
    try:
        values = {}
        for line in profile.read_text().splitlines():
            key, separator, raw = line.strip().removeprefix("export ").partition("=")
            if separator and key.strip() in wanted:
                pieces = shlex.split(raw, comments=True, posix=True)
                if len(pieces) != 1:
                    raise ValueError("Invalid configured reference")
                values[key.strip()] = pieces[0]
        if set(values) != wanted:
            raise ValueError("Missing website identity references")
        reference = values["CHATSITE_WEB_ADMIN_PASSWORD_FILE"]
        for key, value in (("CHATARCH_HOME", str(home)), ("HOME", str(Path.home()))):
            reference = reference.replace("${" + key + "}", value).replace("$" + key, value)
        password_file = Path(reference).expanduser()
        if not password_file.is_absolute():
            password_file = profile.parent / password_file
        if not password_file.resolve().is_relative_to(home.resolve()):
            raise ValueError("Existing password reference must remain inside ChatArch home")
        password = password_file.read_bytes()
        if password.endswith(b"\r\n"):
            password = password[:-2]
        elif password.endswith(b"\n"):
            password = password[:-1]
        if not password or any(value in password for value in (b"\0", b"\r", b"\n")):
            raise ValueError("Invalid website credential formatting")
        username = values["CHATSITE_WEB_ADMIN_EMAIL"]
        if not username or len(username.encode()) > 256:
            raise ValueError("Invalid configured website identity")
        return PasswordBackend({username: (Principal("int-fac-operator", username, Role.USER), hash_password(password.decode()))})
    except Exception:
        raise RuntimeError("Existing website authentication references are unavailable") from None


def create_app(*, home=None, sessions_home=None, backend=None, session_store=None, job_manager=None, autostart=True):
    """Dependencies are injectable for tests; real account access begins at startup."""
    runtime = Path(home or os.environ.get("INT_FAC_HOME", "~/.chatarch/int-fac")).expanduser()
    sessions_path = Path(sessions_home or Path(os.environ.get("CHATARCH_HOME", "~/.chatarch")).expanduser() / "tokens/IntFac")

    @asynccontextmanager
    async def lifespan(app):
        actual_backend = backend if backend is not None else load_existing_backend()
        if session_store is None:
            session_dir = private_directory(sessions_path)
            store = SQLiteSessionStore(session_dir / "sessions.sqlite3", max_sessions=128)
        else:
            store = session_store
        manager = SessionManager(store, instance="int-fac", ttl=8 * 3600)
        auth = FastAPIAuth(actual_backend, manager, origin=ORIGIN, prefix="/auth", ui=None, allow_native=False,
                           cookie=CookieSettings(name="__Host-int-fac_session", path="/", max_age=8 * 3600,
                                                 secure=True, http_only=True, same_site="lax"))
        app.state.auth = auth
        app.include_router(auth.router)
        app.state.jobs = job_manager or JobManager(runtime, autostart=autostart)
        try:
            yield
        finally:
            app.state.jobs.close()

    app = FastAPI(title="Integer Factorization Native API", version=__version__, docs_url=None,
                  redoc_url=None, openapi_url=None, lifespan=lifespan)

    @app.middleware("http")
    async def canonical_host(request, call_next):
        # The reverse proxy must set this fixed Host; forwarded headers do not establish trust.
        if request.headers.getlist("host") not in (["int-fac.lookeng.cn"], ["int-fac.lookeng.cn:443"]):
            return JSONResponse({"detail": "Invalid Host header"}, status_code=400, headers={"Cache-Control": "no-store"})
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    async def current(request: Request):
        return await request.app.state.auth.current_user(request)

    async def writing(request: Request):
        return await request.app.state.auth.csrf_user(request)

    @app.exception_handler(JobNotFound)
    async def missing(request, exc):
        return JSONResponse({"detail": "Job not found"}, status_code=404)

    @app.exception_handler(JobConflict)
    async def conflict(request, exc):
        return JSONResponse({"detail": str(exc)}, status_code=409)

    @app.get("/status")
    def status(user=Depends(current)):
        from .engines import engine_registry
        registry = engine_registry()
        entries = [{"id": key, "name": value.get("label", key), "available": value.get("available", False),
                    "parallelism": value.get("parallelism", "Engine dependent; no speedup assumed"),
                    "guarantee": value.get("guarantee", "See the returned per-factor evidence and mathematical status"),
                    "operationBudgetSupported": value.get("operationBudgetSupported", False),
                    "parameters": value.get("parameters", {})} for key, value in registry.items()]
        return {"authenticated": True, "version": __version__, "cpu_count": available_cpus(),
                "default_workers": available_cpus(), "supported_engines": entries,
                "threads_policy": "One active job; selected workers use available hardware. Default budgets are zero (unlimited); only user-selected wall/operation limits apply, with operation support declared per engine."}

    @app.get("/jobs")
    def jobs(request: Request, user=Depends(current)):
        return {"jobs": request.app.state.jobs.list(user.user_id)}

    @app.post("/jobs", status_code=201)
    async def submit(request: Request, user=Depends(writing)):
        try:
            payload = await request.json()
            return {"job": request.app.state.jobs.create(user.user_id, payload)}
        except ValueError as error:
            raise HTTPException(422, str(error)) from None

    @app.get("/jobs/{job_id}")
    def job(job_id: str, request: Request, user=Depends(current)):
        return {"job": request.app.state.jobs.get(user.user_id, job_id)}

    @app.post("/jobs/{job_id}/cancel")
    def cancel(job_id: str, request: Request, user=Depends(writing)):
        return {"job": request.app.state.jobs.cancel(user.user_id, job_id)}

    @app.post("/jobs/{job_id}/resume")
    async def resume(job_id: str, request: Request, user=Depends(writing)):
        try:
            body = await request.body()
            overrides = await request.json() if body else {}
            return {"job": request.app.state.jobs.resume(user.user_id, job_id, overrides)}
        except JobConflict:
            raise
        except ValueError as error:
            raise HTTPException(422, str(error)) from None

    @app.get("/jobs/{job_id}/events")
    def events(job_id: str, request: Request, after: int = Query(0, ge=0), user=Depends(current)):
        return request.app.state.jobs.events(user.user_id, job_id, after)

    @app.get("/jobs/{job_id}/download")
    def download(job_id: str, request: Request, format: str = Query("json", pattern="^(json|ndjson)$"), user=Depends(current)):
        manager = request.app.state.jobs
        data = manager.get(user.user_id, job_id)
        if format == "ndjson":
            return FileResponse(manager.job_root / job_id / "events.jsonl", media_type="application/x-ndjson",
                                filename=f"int-fac-{job_id}.ndjson")
        import json
        return Response(json.dumps({"job": data}, indent=2) + "\n", media_type="application/json",
                        headers={"Content-Disposition": f'attachment; filename="int-fac-{job_id}.json"'})


    # --- Bounded guest trial endpoints (no login required, strict resource caps) ---
    import secrets
    import time

    GUEST_MAX_SECONDS = 5.0
    GUEST_MAX_OPERATIONS = 500_000
    GUEST_MAX_DIGITS = 500
    GUEST_COOLDOWN_SECONDS = 5.0
    guest_last_request: dict[str, float] = {}
    guest_owners: dict[str, tuple[str, str]] = {}

    def _guest_client_ip(request: Request) -> str:
        return request.client.host if request.client else "unknown"

    def _require_guest_owner(job_id: str, request: Request) -> str:
        token = request.headers.get("x-guest-token", "")
        record = guest_owners.get(job_id)
        if not record or not token or not secrets.compare_digest(record[1], token):
            raise HTTPException(401, "Invalid or missing guest token")
        return record[0]

    @app.post("/guest/jobs", status_code=201)
    async def guest_submit(request: Request):
        now = time.monotonic()
        ip = _guest_client_ip(request)
        last = guest_last_request.get(ip, 0.0)
        if now - last < GUEST_COOLDOWN_SECONDS:
            raise HTTPException(429, f"访客小预算体验冷却中，请 {GUEST_COOLDOWN_SECONDS - (now - last):.1f} 秒后重试，或登录解锁。")
        try:
            payload = await request.json()
            n_str = str(payload.get("n", "")).strip()
            if not n_str.isdigit() or len(n_str) > GUEST_MAX_DIGITS:
                raise ValueError(f"访客模式仅支持不超过 {GUEST_MAX_DIGITS} 位十进制正整数。")
            limits = dict(payload.get("limits") or {})
            req_sec = float(limits.get("seconds") or GUEST_MAX_SECONDS)
            limits["seconds"] = min(max(req_sec, 0.5), GUEST_MAX_SECONDS)
            if limits.get("operations"):
                limits["operations"] = min(int(limits["operations"]), GUEST_MAX_OPERATIONS)
            algo_params = dict(payload.get("algorithm_params") or {})
            if payload.get("algorithm") == "ecm":
                algo_params["b1"] = min(int(algo_params.get("b1") or 50000), 50000)
                algo_params["curves"] = min(int(algo_params.get("curves") or 20) or 20, 20)
            clamped = {
                "n": n_str,
                "algorithm": payload.get("algorithm", "flint"),
                "workers": 1,
                "seed": str(payload.get("seed", "0")),
                "algorithm_params": algo_params,
                "limits": limits,
            }
            guest_token = secrets.token_urlsafe(24)
            guest_uid = f"{GUEST_OWNER_PREFIX}{secrets.token_hex(8)}"
            job_data = request.app.state.jobs.create(guest_uid, clamped)
            guest_last_request[ip] = now
            guest_owners[job_data["id"]] = (guest_uid, guest_token)
            if len(guest_owners) > 256:
                guest_owners.pop(next(iter(guest_owners)))
            return {"job": job_data, "guest_token": guest_token, "guest_limits": {"seconds": GUEST_MAX_SECONDS, "workers": 1, "max_digits": GUEST_MAX_DIGITS}}
        except ValueError as error:
            raise HTTPException(422, str(error)) from None

    @app.get("/guest/jobs/{job_id}")
    def guest_job(job_id: str, request: Request):
        guest_uid = _require_guest_owner(job_id, request)
        return {"job": request.app.state.jobs.get(guest_uid, job_id)}

    @app.get("/guest/jobs/{job_id}/events")
    def guest_events(job_id: str, request: Request, after: int = Query(0, ge=0)):
        guest_uid = _require_guest_owner(job_id, request)
        return request.app.state.jobs.events(guest_uid, job_id, after)

    @app.post("/guest/jobs/{job_id}/cancel")
    def guest_cancel(job_id: str, request: Request):
        guest_uid = _require_guest_owner(job_id, request)
        return {"job": request.app.state.jobs.cancel(guest_uid, job_id)}

    return app
